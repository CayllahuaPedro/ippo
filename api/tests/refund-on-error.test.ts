import { describe, expect, it } from "bun:test";
import { onStreamError } from "../src/refund-on-error";

const DONE = "event: done\ndata: {}\n\n";
const encoder = new TextEncoder();

function streamOf(...chunks: string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function read(body: ReadableStream<Uint8Array>) {
  const calls: string[] = [];
  const text = await new Response(
    onStreamError(body, async () => {
      await Bun.sleep(5);
      calls.push("error");
    }),
  ).text();
  calls.push("closed");
  return { text, calls };
}

describe("onStreamError", () => {
  it("passes a finished answer through unchanged", async () => {
    const { text, calls } = await read(streamOf('event: delta\ndata: {"text":"しか"}\n\n', DONE));
    expect(text).toBe(`event: delta\ndata: {"text":"しか"}\n\n${DONE}`);
    expect(calls).toEqual(["closed"]);
  });

  it("reports an error event once, before the stream closes", async () => {
    const { calls } = await read(streamOf("event: error\ndata: {}\n\n", "event: error\ndata: {}\n\n"));
    expect(calls).toEqual(["error", "closed"]);
  });

  it("sees an error event split across chunks", async () => {
    const { calls } = await read(streamOf("event: del", "ta\ndata: {}\n\neve", "nt: err", "or\ndata: {}\n\n"));
    expect(calls).toEqual(["error", "closed"]);
  });

  it("ignores the same words inside an answer", async () => {
    const { calls } = await read(streamOf('data: {"text":"event: error"}\n\n', DONE));
    expect(calls).toEqual(["closed"]);
  });

  it("reports an answer that stops without finishing", async () => {
    const { calls } = await read(streamOf('event: delta\ndata: {"text":"a"}\n\n'));
    expect(calls).toEqual(["error", "closed"]);
  });

  it("reports a connection that breaks", async () => {
    let calls = 0;
    const broken = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error("connection reset"));
      },
    });
    const body = onStreamError(broken, async () => {
      calls += 1;
    });
    await expect(new Response(body).text()).rejects.toThrow();
    expect(calls).toBe(1);
  });

  it("does not report a reader who leaves", async () => {
    let calls = 0;
    const open = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("event: start\ndata: {}\n\n"));
      },
    });
    const reader = onStreamError(open, async () => {
      calls += 1;
    }).getReader();
    await reader.read();
    await reader.cancel();
    await Bun.sleep(5);
    expect(calls).toBe(0);
  });
});
