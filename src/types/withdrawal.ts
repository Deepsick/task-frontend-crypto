export interface WithdrawalRequest {
  amount: number;
  destination: string;
  idempotency_key: string;
}

export interface WithdrawalResponse {
  id: string;
  amount: number;
  destination: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
}

export interface WithdrawalState {
  status: 'idle' | 'loading' | 'success' | 'error';
  error: string | null;
  errorCode: number | null;
  lastWithdrawal: WithdrawalResponse | null;
  lastWithdrawalTimestamp: number | null;
}

export type WithdrawalFormValues = {
  amount: string;
  destination: string;
  confirm: boolean;
};
