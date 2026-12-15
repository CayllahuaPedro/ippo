export type DownloadProgress = { loaded: number; total: number | null };

/** A compressed body's Content-Length counts the bytes on the wire, not the
 *  decoded bytes the stream yields, so it cannot measure progress. */
function declaredLength(response: Response): number | null {
  const encoding = response.headers.get("content-encoding");
  if (encoding && encoding !== "identity") return null;
  const length = Number(response.headers.get("content-length"));
  return Number.isFinite(length) && length > 0 ? length : null;
}

export async function readWithProgress(
  response: Response,
  onProgress: (loaded: number, total: number | null) => void,
): Promise<string> {
  const total = declaredLength(response);
  if (!response.body) {
    const text = await response.text();
    onProgress(total ?? text.length, total);
    return text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    loaded += value.byteLength;
    parts.push(decoder.decode(value, { stream: true }));
    onProgress(loaded, total);
  }
  parts.push(decoder.decode());
  return parts.join("");
}

export function combineDownloads(parts: DownloadProgress[]): DownloadProgress {
  const loaded = parts.reduce((sum, part) => sum + part.loaded, 0);
  const known = parts.every((part) => part.total !== null);
  return { loaded, total: known ? parts.reduce((sum, part) => sum + (part.total ?? 0), 0) : null };
}
