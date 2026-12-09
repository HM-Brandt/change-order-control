// No Axios here: data/retry.ts imports this at startup, and Axios belongs in the lazy page chunks.

export class ApiError extends Error {
  readonly status: number | null;
  readonly data: unknown;

  constructor(message: string, options: { status: number | null; data: unknown; cause: unknown }) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.status = options.status;
    this.data = options.data;
  }
}
