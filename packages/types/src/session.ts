export interface Session {
  id: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
  lastActivityAt: string | null;
  isCurrent: boolean;
}