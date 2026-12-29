# Review: richer card format (PED-62)

Date: 2026-12-23. Follows `2026-12-19-review-anki-parity-design.md`, which left this out.

## Which fields

| Field | Decision | Why |
|---|---|---|
| Furigana on the sentence | In | The page has just analysed the sentence. Stored at mining time, so reviewing doesn't need the 44 MB dictionary. |
| Pitch accent | In | The lookup already returns it (Kanjium). |
| Sentence translation | In | The second subtitle line, when there is one. Editable, so web and book cards can have one too. |
| Notes | In | Free text, written in the editor. |
| Sentence audio | In, as text-to-speech | Same port as the word's audio. |
| Screenshot | Out | Netflix's DRM turns captured frames black, and images need file storage the project doesn't have. |
| Recorded sentence audio | Out | Same DRM and storage limits. |

## Layout

- **Front:** the word and its sentence, with no furigana, translation or notes. Any of them gives the answer away.
- **Back:** the sentence gains its furigana. Below: the reading with its pitch, the meaning, the translation, the notes, the source.

## Rules

- Furigana must spell out the stored sentence. If it doesn't, the API keeps the card and drops the furigana.
- Editing the sentence drops its furigana, and editing the reading drops its pitch. They described the old text.
- All new fields are optional when mining, so an extension from before them keeps working.
- Cards from before this change keep their old look. Nothing is back-filled.
