import { createAppFromEnv } from "@ippo/api/runtime";
import { handle } from "hono/vercel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let handler: ((request: Request) => Response | Promise<Response>) | undefined;

const serve = (request: Request) => {
  handler ??= handle(createAppFromEnv(process.env).app);
  return handler(request);
};

export { serve as DELETE, serve as GET, serve as OPTIONS, serve as PATCH, serve as POST, serve as PUT };
