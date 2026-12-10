import { HttpResponse } from 'msw';

const TIMESTAMP = '2026-12-07T10:00:00Z';

/** An `ApiErrorBody` response with that status. */
export function errorResponse(status: number, message = 'Service unavailable') {
  return HttpResponse.json({ message, status, timestamp: TIMESTAMP }, { status });
}

/** One failed rule of a `Validation failed` body. */
export interface ValidationError {
  path: string;
  message: string;
}

/** The backend's 400 for a body that breaks its validation rules. */
export function validationErrorResponse(errors: ValidationError[]) {
  return HttpResponse.json(
    { message: 'Validation failed', errors, timestamp: TIMESTAMP, status: 400 },
    { status: 400 },
  );
}
