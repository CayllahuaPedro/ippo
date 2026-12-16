CREATE TABLE "waitlist" (
	"email" text PRIMARY KEY NOT NULL,
	"locale" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_locale" CHECK ("waitlist"."locale" in ('en', 'es'))
);
