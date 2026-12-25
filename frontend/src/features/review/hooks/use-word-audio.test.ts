import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Speaker } from "../model/speech";
import { useWordAudio } from "./use-word-audio";

const neko = { id: "c1", word: "猫", reading: "ねこ", sentence: "猫だ" };
const inu = { id: "c2", word: "犬", reading: "いぬ", sentence: "犬だ" };

function fakeSpeaker(available = true) {
  let report: (available: boolean) => void = () => {};
  return {
    watch: vi.fn((onChange: (available: boolean) => void) => {
      report = onChange;
      onChange(available);
      return () => {};
    }),
    speak: vi.fn(),
    stop: vi.fn(),
    change: (next: boolean) => report(next),
  } satisfies Speaker & { change: (next: boolean) => void };
}

type Props = { card: typeof neko | null; revealed: boolean };
const setup = (speaker: Speaker, initialProps: Props) =>
  renderHook(({ card, revealed }: Props) => useWordAudio(card, revealed, speaker), { initialProps });

describe("useWordAudio", () => {
  it("speaks once on reveal, not before", () => {
    const speaker = fakeSpeaker();
    const { result, rerender } = setup(speaker, { card: neko, revealed: false });
    expect(speaker.speak).not.toHaveBeenCalled();
    expect(result.current).toBeNull();

    rerender({ card: neko, revealed: true });
    rerender({ card: { ...neko, reading: "ネコ" }, revealed: true });

    expect(speaker.speak.mock.calls).toEqual([["ねこ"]]);
  });

  it("replays the word or the sentence on request", () => {
    const speaker = fakeSpeaker();
    const { result } = setup(speaker, { card: neko, revealed: true });
    act(() => result.current!.word());
    act(() => result.current!.sentence());
    expect(speaker.speak.mock.calls).toEqual([["ねこ"], ["ねこ"], ["猫だ"]]);
  });

  it("goes quiet when the session moves to the next card", () => {
    const speaker = fakeSpeaker();
    const { rerender } = setup(speaker, { card: neko, revealed: true });
    rerender({ card: inu, revealed: false });
    expect(speaker.stop).toHaveBeenCalledTimes(1);
    expect(speaker.speak).toHaveBeenCalledTimes(1);
  });

  it("offers no replay until a Japanese voice turns up", () => {
    const speaker = fakeSpeaker(false);
    const { result } = setup(speaker, { card: neko, revealed: true });
    expect(result.current).toBeNull();
    act(() => speaker.change(true));
    expect(result.current).not.toBeNull();
  });
});
