import { createApiClient } from './api';
import { clearSessionToken, getSessionToken } from './session';

export type AccountState =
  | { state: 'signed-out' }
  | { state: 'offline' }
  | { state: 'signed-in'; name: string; email: string };

export async function loadAccount(apiUrl: string, fetch?: typeof globalThis.fetch): Promise<AccountState> {
  const token = await getSessionToken();
  if (!token) return { state: 'signed-out' };

  const client = createApiClient(apiUrl, fetch ? { fetch } : undefined, async () => token);
  try {
    const response = await client.me.$get();
    if (response.status === 401) {
      await clearSessionToken();
      return { state: 'signed-out' };
    }
    if (!response.ok) return { state: 'offline' };
    const { name, email } = await response.json();
    return { state: 'signed-in', name, email };
  } catch {
    return { state: 'offline' };
  }
}
