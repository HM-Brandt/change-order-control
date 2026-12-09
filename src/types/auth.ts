/** Body returned by both `POST /api/auth/login` and `POST /api/auth/refresh`. */
export interface AuthResponse {
  token: string;
  refreshToken: string;
  userId: string;
}

export interface AuthTokens {
  token: string;
  refreshToken?: string;
}
