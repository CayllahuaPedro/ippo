ALTER TABLE "card" ADD COLUMN "flag" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "review_log" ADD COLUMN "previous_schedule" jsonb;--> statement-breakpoint
ALTER TABLE "card" ADD CONSTRAINT "card_flag_range" CHECK ("card"."flag" between 0 and 7);