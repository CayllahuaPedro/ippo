import { describe, expect, it } from "vitest";
import { combineDownloads, readWithProgress } from "./download";

function streamed(chunks: string[], headers: Record<string, string> = {}) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { headers });
}

describe("readWithProgress", () => {
  it("reports bytes as they arrive against the declared length", async () => {
    const reports: [number, number | null][] = [];
    const text = await readWithProgress(
      streamed(['{"a":', "1}"], { "content-length": "7" }),
      (loaded, total) => reports.push([loaded, total]),
    );
    expect(text).toBe('{"a":1}');
    expect(reports).toEqual([
      [5, 7],
      [7, 7],
    ]);
  });

  it("has no total when the server does not say how long the file is", async () => {
    const reports: (number | null)[] = [];
    await readWithProgress(streamed(["abc"]), (_, total) => reports.push(total));
    expect(reports).toEqual([null]);
  });

  it("ignores the length of a compressed body, which counts different bytes", async () => {
    const reports: (number | null)[] = [];
    await readWithProgress(
      streamed(["abc"], { "content-length": "2", "content-encoding": "gzip" }),
      (_, total) => reports.push(total),
    );
    expect(reports).toEqual([null]);
  });

  it("decodes multi-byte text split across chunks", async () => {
    const bytes = new TextEncoder().encode("辞書");
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 2));
        controller.enqueue(bytes.slice(2));
        controller.close();
      },
    });
    expect(await readWithProgress(new Response(body), () => {})).toBe("辞書");
  });
});

describe("combineDownloads", () => {
  it("adds up files whose sizes are all known", () => {
    expect(
      combineDownloads([
        { loaded: 10, total: 100 },
        { loaded: 5, total: 20 },
      ]),
    ).toEqual({ loaded: 15, total: 120 });
  });

  it("has no total while any file's size is unknown", () => {
    expect(
      combineDownloads([
        { loaded: 10, total: 100 },
        { loaded: 5, total: null },
      ]),
    ).toEqual({ loaded: 15, total: null });
  });
});
