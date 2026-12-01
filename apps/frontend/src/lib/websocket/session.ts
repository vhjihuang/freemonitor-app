export const COOKIE_AUTH_TOKEN = 'cookie-auth';

export async function getValidCookieAuthToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  try {
    const userStr = sessionStorage.getItem('user');

    if (!userStr || userStr === 'undefined' || userStr === 'null') {
      console.log('WebSocket: 未找到用户信息，认为未认证');
      return null;
    }

    const user = JSON.parse(userStr);

    if (user && typeof user === 'object' && user.id && user.email) {
      console.log('WebSocket: 用户已认证，使用Cookie认证机制');
      return COOKIE_AUTH_TOKEN;
    }

    console.log('WebSocket: 用户信息无效，认为未认证');
    return null;
  } catch (error) {
    console.error('WebSocket: 解析用户信息失败:', error);
    sessionStorage.removeItem('user');
    return null;
  }
}
