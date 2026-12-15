import { describe, expect, it } from "bun:test";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const send = (method: string, body: unknown, headers: Record<string, string>) => ({
  method,
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function setup() {
  const env = await createTestEnvironment();
  const alice = await createUserWithSession(env.db, "Alice");
  await env.app.request("/api/cards", send("POST", minedWord(), authAs(alice)));
  const [deck] = (await (await env.app.request("/api/decks", { headers: authAs(alice) })).json()).decks as { id: string }[];
  const options = (user = alice) => env.app.request(`/api/decks/${deck!.id}/options`, { headers: authAs(user) });
  const save = (body: unknown, user = alice) =>
    env.app.request(`/api/decks/${deck!.id}/options`, send("PUT", body, authAs(user)));
  return { ...env, alice, deckId: deck!.id, options, save };
}

describe("GET /decks/:id/options", () => {
  it("rejects a request without a session", async () => {
    const { app, deckId } = await setup();
    expect((await app.request(`/api/decks/${deckId}/options`)).status).toBe(401);
  });

  it("starts every deck at 20 new cards a day with the timer hidden", async () => {
    const { options } = await setup();
    const res = await options();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ options: { newPerDay: 20, showTimer: false } });
  });

  it("answers 404 for a deck the user does not have", async () => {
    const { app, db, alice, options } = await setup();
    const bob = await createUserWithSession(db, "Bob");

    expect((await options(bob)).status).toBe(404);
    expect((await app.request("/api/decks/nope/options", { headers: authAs(alice) })).status).toBe(404);
  });
});

describe("PUT /decks/:id/options", () => {
  it("keeps the options for the next visit", async () => {
    const { options, save } = await setup();

    const res = await save({ newPerDay: 5, showTimer: true });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ options: { newPerDay: 5, showTimer: true } });
    expect(await (await options()).json()).toEqual({ options: { newPerDay: 5, showTimer: true } });
  });

  it("replaces options saved before", async () => {
    const { options, save } = await setup();
    await save({ newPerDay: 5, showTimer: true });
    await save({ newPerDay: 0, showTimer: false });

    expect(await (await options()).json()).toEqual({ options: { newPerDay: 0, showTimer: false } });
  });

  it.each([
    ["more than 50 new cards", { newPerDay: 51, showTimer: false }],
    ["a negative limit", { newPerDay: -1, showTimer: false }],
    ["a fractional limit", { newPerDay: 2.5, showTimer: false }],
    ["a missing timer flag", { newPerDay: 10 }],
    ["a timer flag that is not a boolean", { newPerDay: 10, showTimer: "yes" }],
  ])("rejects %s", async (_, body) => {
    const { save } = await setup();
    expect((await save(body)).status).toBe(400);
  });

  it("never touches another user's deck", async () => {
    const { db, options, save } = await setup();
    const bob = await createUserWithSession(db, "Bob");

    expect((await save({ newPerDay: 1, showTimer: true }, bob)).status).toBe(404);
    expect(await (await options()).json()).toEqual({ options: { newPerDay: 20, showTimer: false } });
  });
});
