import type { SessionEndReason } from './session';

// No Axios here (no authApi import): data/retry.ts imports this at startup.

export class SessionEndedError extends Error {
  readonly reason: SessionEndReason;

  constructor(reason: SessionEndReason, options?: ErrorOptions) {
    super(`Session ended: ${reason}`, options);
    this.name = 'SessionEndedError';
    this.reason = reason;
  }
}
