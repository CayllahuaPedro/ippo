export {};
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import type { RubySegment } from "../ruby";
import type { StoredSchedule } from "../srs";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Better Auth's rate-limit counters, apart from the app's own `rate_limit` table. */
export const authRateLimit = pgTable("auth_rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const sourceKind = pgEnum("source_kind", ["youtube", "netflix", "web", "epub"]);

export const card = pgTable(
  "card",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull(),
    itemAmbiguous: boolean("item_ambiguous").notNull().default(false),
    word: text("word").notNull(),
    reading: text("reading").notNull(),
    gloss: text("gloss").notNull(),
    sentence: text("sentence").notNull(),
    /** Mora after which the pitch drops, 0 for heiban; null when unknown. */
    pitchAccent: smallint("pitch_accent"),
    /** The sentence cut into runs with their furigana; null when it was never analysed. */
    sentenceRuby: jsonb("sentence_ruby").$type<RubySegment[]>(),
    translation: text("translation").notNull().default(""),
    notes: text("notes").notNull().default(""),
    sourceKind: sourceKind("source_kind").notNull(),
    sourceTitle: text("source_title").notNull(),
    sourceUrl: text("source_url").notNull(),
    sourcePosition: text("source_position"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    deletedAt: timestamp("deleted_at"),
    flag: smallint("flag").notNull().default(0),
  },
  (t) => [
    unique("card_user_item_unique").on(t.userId, t.itemId),
    check("card_flag_range", sql`${t.flag} between 0 and 7`),
  ],
);

export const cardSchedule = pgTable(
  "card_schedule",
  {
    cardId: text("card_id")
      .primaryKey()
      .references(() => card.id, { onDelete: "cascade" }),
    due: timestamp("due").notNull(),
    stability: doublePrecision("stability").notNull(),
    stabilityFast: doublePrecision("stability_fast").notNull(),
    difficulty: doublePrecision("difficulty").notNull(),
    reps: integer("reps").notNull(),
    lapses: integer("lapses").notNull(),
    state: smallint("state").notNull(),
    scheduleStatus: text("schedule_status").notNull(),
    scheduledDays: doublePrecision("scheduled_days").notNull(),
    learningStep: integer("learning_step").notNull(),
    lastReview: timestamp("last_review"),
  },
  (t) => [index("card_schedule_due_idx").on(t.due)],
);

export const reviewLog = pgTable(
  "review_log",
  {
    id: text("id").primaryKey(),
    cardId: text("card_id")
      .notNull()
      .references(() => card.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: smallint("rating").notNull(),
    reviewedAt: timestamp("reviewed_at").notNull(),
    elapsedDays: doublePrecision("elapsed_days").notNull(),
    scheduledDays: doublePrecision("scheduled_days").notNull(),
    previousSchedule: jsonb("previous_schedule").$type<StoredSchedule>(),
  },
  (t) => [index("review_log_card_idx").on(t.cardId)],
);

export const deckOptions = pgTable(
  "deck_options",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    deckId: text("deck_id").notNull(),
    newPerDay: integer("new_per_day").notNull().default(20),
    showTimer: boolean("show_timer").notNull().default(false),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.deckId] }),
    check("deck_options_new_per_day_range", sql`${t.newPerDay} between 0 and 50`),
  ],
);

export const waitlist = pgTable(
  "waitlist",
  {
    email: text("email").primaryKey(),
    locale: text("locale").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [check("waitlist_locale", sql`${t.locale} in ('en', 'es')`)],
);

/** Fixed-window counters for public endpoints. Keys never hold a raw IP. */
export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").primaryKey(),
    windowStart: timestamp("window_start").notNull(),
    count: integer("count").notNull(),
  },
  (t) => [index("rate_limit_window_start_idx").on(t.windowStart)],
);
