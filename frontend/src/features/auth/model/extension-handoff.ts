export type HandoffMessage = { type: "ippo:session"; token: string } | { type: "ippo:signed-out" };

export type ExtensionRuntime = {
  sendMessage: (extensionId: string, message: HandoffMessage, callback: (response: unknown) => void) => void;
  lastError?: unknown;
};

export type Handoff = (message: HandoffMessage) => Promise<boolean>;

export const EXTENSION_ID = process.env.NEXT_PUBLIC_EXTENSION_ID ?? "ibeglecogkkpkmmgjmaoomcmajkoedgd";

function browserRuntime(): ExtensionRuntime | undefined {
  const chrome = (globalThis as { chrome?: { runtime?: Partial<ExtensionRuntime> } }).chrome;
  return typeof chrome?.runtime?.sendMessage === "function" ? (chrome.runtime as ExtensionRuntime) : undefined;
}

export function handOffToExtension(
  extensionId: string,
  message: HandoffMessage,
  runtime: ExtensionRuntime | undefined = browserRuntime(),
): Promise<boolean> {
  if (!runtime) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      runtime.sendMessage(extensionId, message, (response) => {
        const delivered =
          !runtime.lastError && typeof response === "object" && response !== null && (response as { ok?: unknown }).ok === true;
        resolve(delivered);
      });
    } catch {
      resolve(false);
    }
  });
}

export const handOffToIppoExtension: Handoff = (message) => handOffToExtension(EXTENSION_ID, message);
