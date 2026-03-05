'use client';

import { useState, useCallback } from 'react';
import { useWithdrawalStore } from '@/store/withdrawal-store';
import { createWithdrawal, generateIdempotencyKey } from '@/lib/api';
import { WithdrawalFormValues } from '@/types/withdrawal';

function validateForm(values: WithdrawalFormValues): string | null {
  if (!values.amount || parseFloat(values.amount) <= 0) {
    return 'Amount must be greater than 0';
  }
  if (!values.destination || values.destination.trim().length === 0) {
    return 'Destination is required';
  }
  if (!values.confirm) {
    return 'You must confirm the withdrawal';
  }
  return null;
}

function isFormValid(values: WithdrawalFormValues): boolean {
  return validateForm(values) === null;
}

export function WithdrawForm() {
  const [formValues, setFormValues] = useState<WithdrawalFormValues>({
    amount: '',
    destination: '',
    confirm: false,
  });

  const {
    status,
    error,
    errorCode,
    lastWithdrawal,
    setSubmitting,
    setSuccess,
    setError,
    resetState,
  } = useWithdrawalStore();

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validateForm(formValues);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (status === 'loading') {
      return;
    }

    setSubmitting();

    const idempotencyKey = generateIdempotencyKey();

    try {
      const response = await createWithdrawal({
        amount: parseFloat(formValues.amount),
        destination: formValues.destination.trim(),
        idempotency_key: idempotencyKey,
      });

      setSuccess(response);
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };

      if (errorObj.status === 409) {
        setError('A withdrawal with these details was already created. Please check your previous request or use different details.', 409);
      } else if (errorObj.status === 404) {
        setError('Withdrawal request not found. Please try again.', 404);
      } else {
        setError(errorObj.message || 'Network error. Please try again.');
      }
    }
  }, [formValues, status, setSubmitting, setSuccess, setError]);

  const handleRetry = useCallback(() => {
    resetState();
  }, [resetState]);

  const handleReset = useCallback(() => {
    setFormValues({
      amount: '',
      destination: '',
      confirm: false,
    });
    resetState();
  }, [resetState]);

  const isSubmitDisabled = !isFormValid(formValues) || status === 'loading';

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6 text-gray-900">Withdraw Funds</h1>

      {status === 'success' && lastWithdrawal && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-semibold text-green-800 mb-2">
            Withdrawal Submitted Successfully
          </h2>
          <div className="text-sm text-green-700 space-y-1">
            <p>ID: {lastWithdrawal.id}</p>
            <p>Amount: {lastWithdrawal.amount} USDT</p>
            <p>Destination: {lastWithdrawal.destination}</p>
            <p>Status: <span className="font-medium">{lastWithdrawal.status}</span></p>
            <p>Created: {new Date(lastWithdrawal.created_at).toLocaleString()}</p>
          </div>
          <button
            onClick={handleReset}
            className="mt-4 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            Make Another Withdrawal
          </button>
        </div>
      )}

      {status === 'error' && (
        <div className={`rounded-lg p-4 mb-6 ${
          errorCode === 409
            ? 'bg-yellow-50 border border-yellow-200'
            : 'bg-red-50 border border-red-200'
        }`}>
          <p className={`font-medium ${
            errorCode === 409 ? 'text-yellow-800' : 'text-red-800'
          }`}>
            {error}
          </p>
          {errorCode === 409 ? (
            <p className="text-sm text-yellow-600 mt-1">
              This is a conflict error. Your funds may have already been withdrawn.
            </p>
          ) : (
            <button
              onClick={handleRetry}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-sm"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {status !== 'success' && (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">
              Amount (USDT)
            </label>
            <input
              type="number"
              id="amount"
              step="0.01"
              min="0.01"
              value={formValues.amount}
              onChange={(e) => setFormValues(prev => ({ ...prev, amount: e.target.value }))}
              disabled={status === 'loading'}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="0.00"
              aria-describedby={formValues.amount ? 'amount-error' : undefined}
            />
            {formValues.amount && parseFloat(formValues.amount) <= 0 && (
              <p id="amount-error" className="mt-1 text-sm text-red-600">
                Amount must be greater than 0
              </p>
            )}
          </div>

          <div>
            <label htmlFor="destination" className="block text-sm font-medium text-gray-700 mb-1">
              Destination Address
            </label>
            <input
              type="text"
              id="destination"
              value={formValues.destination}
              onChange={(e) => setFormValues(prev => ({ ...prev, destination: e.target.value }))}
              disabled={status === 'loading'}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="Enter wallet address"
            />
          </div>

          <div className="flex items-start">
            <input
              type="checkbox"
              id="confirm"
              checked={formValues.confirm}
              onChange={(e) => setFormValues(prev => ({ ...prev, confirm: e.target.checked }))}
              disabled={status === 'loading'}
              className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:cursor-not-allowed"
            />
            <label htmlFor="confirm" className="ml-2 text-sm text-gray-700">
              I confirm that I want to withdraw the specified amount to the provided address
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="w-full px-4 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            aria-busy={status === 'loading'}
          >
            {status === 'loading' ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              'Withdraw'
            )}
          </button>
        </form>
      )}
    </div>
  );
}
