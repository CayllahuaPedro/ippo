import { createServerDb } from "../../../api/src/db/client";
import { DATABASE_URL } from "./env";

const name = new URL(DATABASE_URL).pathname.slice(1);
if (!/^\w+$/.test(name)) throw new Error(`"${name}" is not a plain database name`);

const server = new URL(DATABASE_URL);
server.pathname = "/postgres";
const db = createServerDb(server.href);

const { rowCount } = await db.execute(`select 1 from pg_database where datname = '${name}'`);
if (!rowCount) await db.execute(`create database ${name}`);
process.exit(0);
