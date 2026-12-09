/** JSON error body from job-management (for example, the 404). */
export interface ApiErrorBody {
  message: string;
  timestamp: string;
  status: number;
}
