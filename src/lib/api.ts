import { WithdrawalRequest, WithdrawalResponse } from '@/types/withdrawal';

export const generateIdempotencyKey = (): string => {
  return `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
};

const mockDelay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const mockWithdrawals = new Map<string, WithdrawalResponse>();

interface ApiError extends Error {
  status?: number;
}

export const createWithdrawal = async (
  request: WithdrawalRequest
): Promise<WithdrawalResponse> => {
  await mockDelay(800);

  const existingWithdrawal = mockWithdrawals.get(request.idempotency_key);
  if (existingWithdrawal) {
    return existingWithdrawal;
  }

  const hasConflict = Array.from(mockWithdrawals.values()).some(
    w => w.destination === request.destination &&
         w.amount === request.amount &&
         Date.now() - new Date(w.created_at).getTime() < 60000
  );

  if (hasConflict) {
    const error: ApiError = new Error('A withdrawal with the same details was recently created');
    error.status = 409;
    throw error;
  }

  const response: WithdrawalResponse = {
    id: `wdl_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    amount: request.amount,
    destination: request.destination,
    status: 'pending',
    created_at: new Date().toISOString(),
  };

  mockWithdrawals.set(request.idempotency_key, response);

  return response;
};

export const getWithdrawal = async (id: string): Promise<WithdrawalResponse> => {
  await mockDelay(500);

  const withdrawal = Array.from(mockWithdrawals.values()).find(w => w.id === id);

  if (!withdrawal) {
    const error: ApiError = new Error('Withdrawal not found');
    error.status = 404;
    throw error;
  }

  return withdrawal;
};
