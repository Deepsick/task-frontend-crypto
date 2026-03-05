import { create } from 'zustand';
import { WithdrawalState, WithdrawalResponse } from '@/types/withdrawal';

const STORAGE_KEY = 'withdrawal_state';
const STORAGE_TIMESTAMP_KEY = 'withdrawal_timestamp';
const FIVE_MINUTES = 5 * 60 * 1000;

const getInitialState = (): WithdrawalState => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const timestamp = localStorage.getItem(STORAGE_TIMESTAMP_KEY);

      if (stored && timestamp) {
        const parsedState = JSON.parse(stored) as Partial<WithdrawalState>;
        const storedTimestamp = parseInt(timestamp, 10);

        if (Date.now() - storedTimestamp < FIVE_MINUTES) {
          return {
            status: 'idle',
            error: null,
            errorCode: null,
            lastWithdrawal: parsedState.lastWithdrawal || null,
            lastWithdrawalTimestamp: parsedState.lastWithdrawalTimestamp || null,
          };
        }
      }
    } catch {
      // localStorage unavailable or corrupted
    }
  }

  return {
    status: 'idle',
    error: null,
    errorCode: null,
    lastWithdrawal: null,
    lastWithdrawalTimestamp: null,
  };
};

interface WithdrawalActions {
  setSubmitting: () => void;
  setSuccess: (withdrawal: WithdrawalResponse) => void;
  setError: (error: string, errorCode?: number) => void;
  resetState: () => void;
  resetStore: () => void;
}

export type WithdrawalStore = WithdrawalState & WithdrawalActions;

export const useWithdrawalStore = create<WithdrawalStore>((set) => ({
  ...getInitialState(),

  setSubmitting: () => {
    set({ status: 'loading', error: null, errorCode: null });
  },

  setSuccess: (withdrawal: WithdrawalResponse) => {
    const state = {
      status: 'success' as const,
      error: null,
      errorCode: null,
      lastWithdrawal: withdrawal,
      lastWithdrawalTimestamp: Date.now(),
    };
    set(state);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        localStorage.setItem(STORAGE_TIMESTAMP_KEY, Date.now().toString());
      } catch {
        // localStorage unavailable
      }
    }
  },

  setError: (error: string, errorCode: number | null = null) => {
    set({ status: 'error', error, errorCode });
  },

  resetState: () => {
    set({
      status: 'idle',
      error: null,
      errorCode: null,
    });
  },

  resetStore: () => {
    set(getInitialState());
  },
}));
