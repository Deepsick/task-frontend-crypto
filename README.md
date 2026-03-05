# Withdrawal Page

Next.js withdrawal page with focus on resilience, security, and clean architecture.

## Quick Start

```bash
npm install
npm run dev        # http://localhost:3000/withdraw
npm test
npm run build
```

## Features

- Form validation (amount > 0, required destination, confirmation checkbox)
- Idempotency key for duplicate transaction protection
- 409 Conflict handling with user-friendly messaging
- Network error recovery with retry (preserves form data)
- Double-submit protection
- State restoration after reload (up to 5 minutes)

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Zustand (state management)
- Tailwind CSS
- Jest + React Testing Library

## Project Structure

```
src/
├── app/withdraw/       # Withdraw page
├── components/         # WithdrawForm component
├── lib/api.ts          # API client with mock implementation
├── store/              # Zustand store
└── types/              # TypeScript types
```

## Key Decisions

**Idempotency**: Generated client-side when form becomes valid. New key on retry to prevent duplicates.

**Error Handling**: 409 conflicts show a warning without retry option (funds may have been withdrawn). Other errors allow retry.

**State Management**: Zustand keeps UI and API logic separate. Optional localStorage persistence for state restoration.

**Security**: No tokens in localStorage. No unsafe HTML rendering. Input validation on client side.

## Tests

```bash
npm test           # Run all tests
npm run test:watch # Watch mode
```

Coverage:
- Happy path submission
- 409 conflict error handling  
- Double-submit prevention
- Form validation

## Production Notes

For real backend integration, update `src/lib/api.ts` with actual API endpoints. Authentication should use HTTP-only cookies or server-side sessions.
