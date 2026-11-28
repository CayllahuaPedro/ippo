const STORAGE_KEY = 'sessionToken';

export type HandoffMessage = { type: 'ippo:session'; token: string } | { type: 'ippo:signed-out' };

export type HandoffResult = { ok: true } | { ok: false; reason: 'untrusted-origin' | 'malformed' };

export async function getSessionToken(): Promise<string | null> {
  const stored = await browser.storage.local.get(STORAGE_KEY);
  const token = stored[STORAGE_KEY];
  return typeof token === 'string' && token ? token : null;
}

export async function saveSessionToken(token: string): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: token });
}

export async function clearSessionToken(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEY);
}

function parseHandoff(message: unknown): HandoffMessage | null {
  if (typeof message !== 'object' || message === null) return null;
  const { type, token } = message as { type?: unknown; token?: unknown };
  if (type === 'ippo:signed-out') return { type };
  if (type === 'ippo:session' && typeof token === 'string' && token) return { type, token };
  return null;
}

export async function handleExternalMessage(
  message: unknown,
  senderOrigin: string | undefined,
  webOrigin: string,
): Promise<HandoffResult> {
  if (senderOrigin !== webOrigin) return { ok: false, reason: 'untrusted-origin' };
  const handoff = parseHandoff(message);
  if (!handoff) return { ok: false, reason: 'malformed' };
  if (handoff.type === 'ippo:session') await saveSessionToken(handoff.token);
  else await clearSessionToken();
  return { ok: true };
}
