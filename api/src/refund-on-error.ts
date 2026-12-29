const EVENT = /^event: (\w+)\r?$/;

/**
 * Passes a tutor answer through and calls `onError` once, before the stream
 * closes, if the answer failed: an `error` event, a broken connection, or an
 * end without `done`. A reader who leaves early is not a failure.
 */
export function onStreamError(body: ReadableStream<Uint8Array>, onError: () => Promise<void>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let line = "";
  let finished = false;
  let failed = false;
  let left = false;

  const scan = (chunk: Uint8Array) => {
    const lines = (line + decoder.decode(chunk, { stream: true })).split("\n");
    line = lines.pop() ?? "";
    for (const complete of lines) {
      const event = EVENT.exec(complete)?.[1];
      if (event === "done") finished = true;
      if (event === "error") failed = true;
    }
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      let next: Awaited<ReturnType<typeof reader.read>>;
      try {
        next = await reader.read();
      } catch (error) {
        if (!left) await onError();
        controller.error(error);
        return;
      }
      if (left) return;
      if (next.done) {
        if (failed || !finished) await onError();
        controller.close();
        return;
      }
      scan(next.value);
      controller.enqueue(next.value);
    },
    cancel(reason) {
      left = true;
      return reader.cancel(reason);
    },
  });
}
