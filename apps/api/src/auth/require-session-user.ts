import { BusinessError } from "../lib/errors";
import { getSessionFromCookieHeader, type AuthSessionUser } from "./adapter";

export async function requireSessionUser(
  cookieHeader: string | undefined
): Promise<AuthSessionUser> {
  const session = await getSessionFromCookieHeader(cookieHeader);
  if (session === null) {
    throw new BusinessError("UNAUTHORIZED", "Authentication required", 401);
  }
  return session.user;
}
