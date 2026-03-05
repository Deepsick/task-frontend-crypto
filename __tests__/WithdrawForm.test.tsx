import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WithdrawForm } from '@/components/WithdrawForm';
import { useWithdrawalStore } from '@/store/withdrawal-store';

interface MockApiError extends Error {
  status?: number;
}

jest.mock('@/lib/api', () => {
  let mockWithdrawals: Map<string, unknown>;

  const resetMocks = () => {
    mockWithdrawals = new Map<string, unknown>();
  };

  resetMocks();

  return {
    generateIdempotencyKey: jest.fn(() => 'idemp_test_key_123'),
    createWithdrawal: jest.fn(async (request: { idempotency_key: string; amount: number; destination: string }) => {
      await new Promise(resolve => setTimeout(resolve, 100));

      const existing = mockWithdrawals.get(request.idempotency_key);
      if (existing) {
        return existing;
      }

      if (request.destination === 'duplicate-address') {
        const error: MockApiError = new Error('A withdrawal with the same details was recently created');
        error.status = 409;
        throw error;
      }

      const response = {
        id: 'wdl_test_123',
        amount: request.amount,
        destination: request.destination,
        status: 'pending' as const,
        created_at: new Date().toISOString(),
      };

      mockWithdrawals.set(request.idempotency_key, response);
      return response;
    }),
    getWithdrawal: jest.fn(),
    __resetMocks: resetMocks,
  };
});

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('WithdrawForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.clear();
    useWithdrawalStore.getState().resetStore();
    const api = require('@/lib/api');
    api.__resetMocks();
  });

  describe('Happy Path', () => {
    it('should successfully submit a withdrawal form', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/amount \(usdt\)/i), '100.50');
      await user.type(screen.getByLabelText(/destination address/i), '0x1234567890abcdef');
      await user.click(screen.getByLabelText(/i confirm that i want to withdraw/i));
      await user.click(screen.getByRole('button', { name: /withdraw/i }));

      await waitFor(() => {
        expect(screen.getByText(/withdrawal submitted successfully/i)).toBeInTheDocument();
      });

      expect(screen.getByText((content) => content.includes('100.5') && content.includes('USDT'))).toBeInTheDocument();
      expect(screen.getByText(/0x1234567890abcdef/i)).toBeInTheDocument();
    });
  });

  describe('API Error Handling', () => {
    it('should handle 409 conflict error gracefully', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/amount \(usdt\)/i), '100.50');
      await user.type(screen.getByLabelText(/destination address/i), 'duplicate-address');
      await user.click(screen.getByLabelText(/i confirm that i want to withdraw/i));
      await user.click(screen.getByRole('button', { name: /withdraw/i }));

      await waitFor(() => {
        expect(screen.getByText(/already created/i)).toBeInTheDocument();
      });

      expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
    });

    it('should prevent submission with invalid form', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/destination address/i), '0x1234567890abcdef');
      await user.click(screen.getByLabelText(/i confirm that i want to withdraw/i));
      await user.click(screen.getByRole('button', { name: /withdraw/i }));

      const { createWithdrawal } = await import('@/lib/api');
      expect(createWithdrawal).not.toHaveBeenCalled();
    });
  });

  describe('Double-Submit Protection', () => {
    it('should prevent double submission while loading', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/amount \(usdt\)/i), '50');
      await user.type(screen.getByLabelText(/destination address/i), '0xabcdef1234567890');
      await user.click(screen.getByLabelText(/i confirm that i want to withdraw/i));

      const submitButton = screen.getByRole('button', { name: /withdraw/i });
      await user.click(submitButton);

      expect(submitButton).toBeDisabled();
      expect(submitButton).toHaveAttribute('aria-busy', 'true');

      await user.click(submitButton);
      expect(submitButton).toBeDisabled();

      await waitFor(() => {
        expect(screen.getByText(/withdrawal submitted successfully/i)).toBeInTheDocument();
      });

      const { createWithdrawal } = await import('@/lib/api');
      expect(createWithdrawal).toHaveBeenCalledTimes(1);
    });

    it('should disable submit button when form is invalid', async () => {
      render(<WithdrawForm />);
      expect(screen.getByRole('button', { name: /withdraw/i })).toBeDisabled();
    });
  });

  describe('Form Validation', () => {
    it('should require amount > 0', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/amount \(usdt\)/i), '-5');
      await user.type(screen.getByLabelText(/destination address/i), '0x1234567890abcdef');
      await user.click(screen.getByLabelText(/i confirm that i want to withdraw/i));

      expect(screen.getByRole('button', { name: /withdraw/i })).toBeDisabled();
    });

    it('should require confirmation checkbox', async () => {
      const user = userEvent.setup();
      render(<WithdrawForm />);

      await user.type(screen.getByLabelText(/amount \(usdt\)/i), '100');
      await user.type(screen.getByLabelText(/destination address/i), '0x1234567890abcdef');

      expect(screen.getByRole('button', { name: /withdraw/i })).toBeDisabled();
    });
  });
});
