import { Hono } from "hono";
import type { Auth } from "./auth";
import { cors } from "hono/cors";

type AppDeps = {
  auth: Auth;
  checkDatabase: () => Promise<boolean>;
  allowedOrigins: string[];
};

const createApp = ({ checkDatabase, auth, allowedOrigins }: AppDeps) => {
  const app = new Hono()
    .use(
      "*",
      cors({
        origin: allowedOrigins,
        credentials: true,
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      }),
    )
    .on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw))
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
    });
  return app;
};

export type AppType = ReturnType<typeof createApp>;
export { createApp };
