import { expect, it, vi } from "vitest";

vi.mock("@/components/root-document", () => ({ rootViewport: {}, RootDocument: () => null }));
vi.mock("@/components/fonts/rounded-headings", () => ({ roundedHeadings: {} }));

it("keeps the app's pages out of search engines", async () => {
  const { metadata } = await import("./layout");
  expect(metadata.robots).toEqual({ index: false });
});
