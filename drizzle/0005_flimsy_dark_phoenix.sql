ALTER TABLE "shopping"."products" ADD COLUMN "added_by_id" integer;--> statement-breakpoint
ALTER TABLE "shopping"."purchases" ADD COLUMN "completed_by_id" integer;--> statement-breakpoint
ALTER TABLE "shopping"."products" ADD CONSTRAINT "products_added_by_id_users_id_fk" FOREIGN KEY ("added_by_id") REFERENCES "shopping"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping"."purchases" ADD CONSTRAINT "purchases_completed_by_id_users_id_fk" FOREIGN KEY ("completed_by_id") REFERENCES "shopping"."users"("id") ON DELETE set null ON UPDATE no action;