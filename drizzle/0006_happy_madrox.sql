CREATE TABLE "shopping"."session_revocations" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"revoked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shopping"."session_revocations" ADD CONSTRAINT "session_revocations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "shopping"."users"("id") ON DELETE cascade ON UPDATE no action;