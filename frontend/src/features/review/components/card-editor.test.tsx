import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CardEditor } from "./card-editor";

const card = { word: "猫", reading: "ねこ", gloss: "cat", sentence: "猫が好きです", translation: "", notes: "" };

describe("CardEditor", () => {
  it("starts from the card's reading, meaning and sentence", () => {
    render(<CardEditor card={card} onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Reading")).toHaveProperty("value", "ねこ");
    expect(screen.getByLabelText("Meaning")).toHaveProperty("value", "cat");
    expect(screen.getByLabelText("Sentence")).toHaveProperty("value", "猫が好きです");
  });

  it("saves only the fields that changed, trimmed", async () => {
    const onSave = vi.fn();
    render(<CardEditor card={card} onSave={onSave} onCancel={vi.fn()} />);

    await userEvent.clear(screen.getByLabelText("Meaning"));
    await userEvent.type(screen.getByLabelText("Meaning"), "  feline  ");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith({ gloss: "feline" });
  });

  it("adds a translation and notes", async () => {
    const onSave = vi.fn();
    render(<CardEditor card={card} onSave={onSave} onCancel={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Translation"), "I like cats");
    await userEvent.type(screen.getByLabelText("Notes"), "ep. 3");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ translation: "I like cats", notes: "ep. 3" });
  });

  it("cancels instead of saving when nothing changed", async () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<CardEditor card={card} onSave={onSave} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("keeps each field within the mining limits", () => {
    render(<CardEditor card={card} onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Reading").getAttribute("maxlength")).toBe("100");
    expect(screen.getByLabelText("Meaning").getAttribute("maxlength")).toBe("2000");
    expect(screen.getByLabelText("Sentence").getAttribute("maxlength")).toBe("1000");
  });
});
