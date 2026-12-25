import { describe, expect, it, vi } from "vitest";
import { createSpeechSpeaker, japaneseVoice, spokenForm } from "./speech";

const voice = (lang: string, extra: Partial<SpeechSynthesisVoice> = {}) =>
  ({ lang, name: lang, default: false, localService: false, voiceURI: lang, ...extra }) as SpeechSynthesisVoice;

function fakeSynthesis(voices: SpeechSynthesisVoice[]) {
  const events = new EventTarget();
  return Object.assign(events, {
    voices,
    getVoices() {
      return this.voices;
    },
    speak: vi.fn(),
    cancel: vi.fn(),
  });
}

const utter = (text: string) => ({ text }) as SpeechSynthesisUtterance;

describe("japaneseVoice", () => {
  it("takes only Japanese voices, however the platform writes the language", () => {
    expect(japaneseVoice([voice("en-US"), voice("ja_JP")])?.lang).toBe("ja_JP");
    expect(japaneseVoice([voice("en-US"), voice("jav-ID")])).toBeNull();
  });

  it("prefers the system default, then a voice that works offline", () => {
    const [cloud, local, chosen] = [
      voice("ja-JP", { name: "cloud" }),
      voice("ja-JP", { name: "local", localService: true }),
      voice("ja-JP", { name: "chosen", default: true }),
    ];
    expect(japaneseVoice([cloud, local, chosen])?.name).toBe("chosen");
    expect(japaneseVoice([cloud, local])?.name).toBe("local");
  });
});

describe("createSpeechSpeaker", () => {
  it("becomes available when the browser finishes loading its voices", () => {
    const synthesis = fakeSynthesis([]);
    const seen: boolean[] = [];
    const stop = createSpeechSpeaker(() => synthesis, utter).watch((available) => seen.push(available));

    synthesis.voices = [voice("ja-JP")];
    synthesis.dispatchEvent(new Event("voiceschanged"));
    stop();
    synthesis.dispatchEvent(new Event("voiceschanged"));

    expect(seen).toEqual([false, true]);
  });

  it("cuts off what it was saying and speaks with the Japanese voice", () => {
    const japanese = voice("ja-JP");
    const synthesis = fakeSynthesis([voice("en-US"), japanese]);
    createSpeechSpeaker(() => synthesis, utter).speak("ねこ");
    expect(synthesis.cancel).toHaveBeenCalled();
    expect(synthesis.speak).toHaveBeenCalledWith({ text: "ねこ", voice: japanese, lang: "ja-JP" });
  });

  it("stays silent without a Japanese voice, or without speech at all", () => {
    const synthesis = fakeSynthesis([voice("en-US")]);
    createSpeechSpeaker(() => synthesis, utter).speak("ねこ");
    expect(synthesis.speak).not.toHaveBeenCalled();

    const available = vi.fn();
    const none = createSpeechSpeaker(() => undefined, utter);
    none.watch(available)();
    none.speak("ねこ");
    none.stop();
    expect(available).toHaveBeenCalledWith(false);
  });
});

describe("spokenForm", () => {
  it("speaks the reading, or the word when the card has none", () => {
    expect(spokenForm({ word: "人気", reading: "ひとけ" })).toBe("ひとけ");
    expect(spokenForm({ word: "テレビ", reading: "" })).toBe("テレビ");
  });
});
