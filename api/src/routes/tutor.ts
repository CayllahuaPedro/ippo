import { Hono } from "hono";
import type { Auth } from "../auth";
import { requireUser, type UserEnv } from "../session";

/** The private tutor service. Only this API holds its secret, so only a
 *  signed-in learner's request ever reaches the model. */
export type TutorUpstream = {
  url: string;
  secret: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
};

const PASSED_HEADERS = ["content-type", "cache-control"];

export const tutorRoutes = ({ auth, tutor }: { auth: Auth; tutor?: TutorUpstream }) =>
  new Hono<UserEnv>().use(requireUser(auth)).post("/", async (c) => {
    if (!tutor) return c.json({ error: "the tutor is not configured" }, 503);
    const send = tutor.fetch ?? fetch;

    let answer: Response;
    try {
      answer = await send(`${tutor.url}/tutor`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-tutor-secret": tutor.secret },
        body: await c.req.text(),
        signal: c.req.raw.signal,
      });
    } catch {
      return c.json({ error: "the tutor could not be reached" }, 502);
    }

    const headers = new Headers();
    for (const name of PASSED_HEADERS) {
      const value = answer.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set("x-accel-buffering", "no");
    return new Response(answer.body, { status: answer.status, headers });
  });
