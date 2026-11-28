import { Hono } from "hono";

type AppDeps = {
  checkDatabase: () => Promise<boolean>;
};

const createApp = ({ checkDatabase }: AppDeps) => {
  const app = new Hono().get("/health", async (c) => {
    const databaseIsOkay = await checkDatabase();
    if (!databaseIsOkay) {
      return c.json({ status: "degraded", database: "unreachable" } as const, 503);
    }
    return c.json({ status: "ok", database: "ok" } as const, 200);
  });
  return app;
};

export type AppType = ReturnType<typeof createApp>;
export { createApp };
