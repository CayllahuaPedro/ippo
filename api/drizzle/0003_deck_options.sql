CREATE TABLE "deck_options" (
	"user_id" text NOT NULL,
	"deck_id" text NOT NULL,
	"new_per_day" integer DEFAULT 20 NOT NULL,
	"show_timer" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "deck_options_user_id_deck_id_pk" PRIMARY KEY("user_id","deck_id"),
	CONSTRAINT "deck_options_new_per_day_range" CHECK ("deck_options"."new_per_day" between 0 and 50)
);
--> statement-breakpoint
ALTER TABLE "deck_options" ADD CONSTRAINT "deck_options_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;