import { renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReviewKeys } from "./use-review-keys";

function setup(revealed: boolean) {
  const actions = {
    reveal: vi.fn(),
    rate: vi.fn(),
    undo: vi.fn(),
    edit: vi.fn(),
    flag: vi.fn(),
    remove: vi.fn(),
    replay: vi.fn(),
    replaySentence: vi.fn(),
  };
  renderHook(() => useReviewKeys({ revealed, enabled: true, ...actions }));
  return actions;
}

describe("useReviewKeys", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("reveals the answer with the space bar", async () => {
    const { reveal, rate } = setup(false);
    await userEvent.keyboard(" ");
    await userEvent.keyboard("3");
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(rate).not.toHaveBeenCalled();
  });

  it("rates a revealed card with 1 to 4", async () => {
    const { rate } = setup(true);
    await userEvent.keyboard("1");
    await userEvent.keyboard("4");
    await userEvent.keyboard("5");
    expect(rate.mock.calls).toEqual([[1], [4]]);
  });

  it("does not rate with a modifier held", async () => {
    const { rate } = setup(true);
    await userEvent.keyboard("{Alt>}1{/Alt}");
    expect(rate).not.toHaveBeenCalled();
  });

  it("undoes with Ctrl+Z and with Cmd+Z", async () => {
    const { undo } = setup(true);
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Meta>}z{/Meta}");
    expect(undo).toHaveBeenCalledTimes(2);
  });

  it("opens the editor with E", async () => {
    const { edit } = setup(false);
    await userEvent.keyboard("e");
    await userEvent.keyboard("E");
    expect(edit).toHaveBeenCalledTimes(2);
  });

  it("replays the word with R and the sentence with S, only once the answer is out", async () => {
    const hidden = setup(false);
    await userEvent.keyboard("rs");
    expect(hidden.replay).not.toHaveBeenCalled();
    expect(hidden.replaySentence).not.toHaveBeenCalled();
    const { replay, replaySentence } = setup(true);
    await userEvent.keyboard("rs");
    expect(replay).toHaveBeenCalledTimes(1);
    expect(replaySentence).toHaveBeenCalledTimes(1);
  });

  it("flags with Ctrl+1 to Ctrl+7, never rating", async () => {
    const { flag, rate } = setup(true);
    await userEvent.keyboard("{Control>}3{/Control}");
    await userEvent.keyboard("{Control>}7{/Control}");
    await userEvent.keyboard("{Control>}8{/Control}");
    expect(flag.mock.calls).toEqual([[3], [7]]);
    expect(rate).not.toHaveBeenCalled();
  });

  it("deletes with Ctrl+Delete", async () => {
    const { remove } = setup(true);
    await userEvent.keyboard("{Delete}");
    await userEvent.keyboard("{Control>}{Delete}{/Control}");
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("ignores every shortcut typed inside a field", async () => {
    const actions = setup(true);
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    document.body.append(input, textarea);

    await userEvent.type(input, "3ers {Control>}z{/Control}");
    await userEvent.type(textarea, "1{Control>}3{/Control}{Control>}{Delete}{/Control}");

    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });
});
