ALTER TABLE "card" ADD COLUMN "pitch_accent" smallint;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "sentence_ruby" jsonb;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "translation" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "notes" text DEFAULT '' NOT NULL;