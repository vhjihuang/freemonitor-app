import { hc } from 'hono/client';
import type { AppType } from '@freemonitor/api';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002';

const includeCredentialsFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: 'include' });

export const rpc = hc<AppType>(API_BASE_URL, { fetch: includeCredentialsFetch });

type ApiSuccessBody<T> = {
  success: true;
  data: T;
};

type ApiErrorBody = {
  success: false;
  error: {
    code: string;
    message: string;
    traceId?: string;
  };
};

export async function unwrap<T>(responsePromise: Promise<Response>): Promise<T> {
  const response = await responsePromise;
  const body = (await response.json().catch(() => null)) as ApiSuccessBody<T> | ApiErrorBody | null;

  if (!response.ok || !body || body.success === false) {
    const errorMessage = body && body.success === false
      ? body.error.message
      : `请求失败（HTTP ${response.status}）`;
    throw new Error(errorMessage);
  }

  return body.data;
}
