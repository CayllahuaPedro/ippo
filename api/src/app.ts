import { Hono } from "hono";
import { cors } from "hono/cors";
import type { VerifyCaptcha } from "./captcha";
import { cardRoutes } from "./routes/cards";
import { deckRoutes } from "./routes/decks";
import { reviewRoutes } from "./routes/reviews";
import { statsRoutes } from "./routes/stats";
import { TUTOR_REMAINING_HEADER, type TutorUpstream, tutorRoutes } from "./routes/tutor";
import { translateRoutes } from "./routes/translate";
import { waitlistRoutes } from "./routes/waitlist";
import type { RouteDeps } from "./routes/deps";
import type { Translate } from "./translator";

type AppDeps = Omit<RouteDeps, "now"> & {
  checkDatabase: () => Promise<boolean>;
  allowedOrigins: string[];
  now?: () => Date;
  /** WAITLIST_OPEN: the waitlist only stores sign-ups when this is true. */
  waitlistOpen?: boolean;
  /** The landing's origin: the only one allowed to post to the waitlist. */
  webOrigin: string;
  /** Keys the hashed IPs the waitlist rate limit stores. */
  ipHashSecret: string;
  /** Checks the waitlist's Turnstile tokens; without it every sign-up fails the captcha. */
  verifyCaptcha?: VerifyCaptcha;
  /** The private tutor service; without it /tutor answers 503. */
  tutor?: TutorUpstream;
  /** Google Translate; without it /translate answers 503. */
  translate?: Translate;
};

const createApp = ({
  checkDatabase,
  auth,
  db,
  allowedOrigins,
  now = () => new Date(),
  waitlistOpen = false,
  webOrigin,
  ipHashSecret,
  verifyCaptcha = async () => false,
  tutor,
  translate,
}: AppDeps) => {
  const app = new Hono()
    .basePath("/api")
    .use(
      "*",
      cors({
        origin: allowedOrigins,
        credentials: true,
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        exposeHeaders: [TUTOR_REMAINING_HEADER],
      }),
    )
    .on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw))
    .get("/health", async (c) => {
      const databaseIsOkay = await checkDatabase();
      if (!databaseIsOkay) {
        return c.json(
          { status: "degraded", database: "unreachable" } as const,
          503,
        );
      }
      return c.json({ status: "ok", database: "ok" } as const, 200);
    })
    .get("/me", async (c) => {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (!session) {
        return c.json({ error: "unauthorized" }, 401);
      }
      return c.json(
        {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image ?? null,
        },
        200,
      );
    })
    .route("/cards", cardRoutes({ auth, db, now }))
    .route("/decks", deckRoutes({ auth, db, now }))
    .route("/reviews", reviewRoutes({ auth, db, now }))
    .route("/stats", statsRoutes({ auth, db, now }))
    .route("/tutor", tutorRoutes({ auth, db, now, tutor }))
    .route("/translate", translateRoutes({ auth, db, now, translate }))
    .route("/waitlist", waitlistRoutes({
        db,
        now,
        open: waitlistOpen,
        webOrigin,
        ipHashSecret,
        verifyCaptcha,
      }));
  return app;
};

export type AppType = ReturnType<typeof createApp>;
export { createApp };
