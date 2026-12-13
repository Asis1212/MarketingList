CREATE SCHEMA "shopping";
--> statement-breakpoint
CREATE TYPE "shopping"."product_status" AS ENUM('pending', 'in_cart', 'unavailable');--> statement-breakpoint
CREATE TABLE "shopping"."categories" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shopping"."categories_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "shopping"."products" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shopping"."products_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"category_id" integer,
	"quantity" integer DEFAULT 1 NOT NULL,
	"status" "shopping"."product_status" DEFAULT 'pending' NOT NULL,
	"carried_over" boolean DEFAULT false NOT NULL,
	"added_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quantity_positive" CHECK ("shopping"."products"."quantity" >= 1)
);
--> statement-breakpoint
CREATE TABLE "shopping"."purchase_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shopping"."purchase_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"purchase_id" integer NOT NULL,
	"product_name" text NOT NULL,
	"category_name" text,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2)
);
--> statement-breakpoint
CREATE TABLE "shopping"."purchases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shopping"."purchases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"purchased_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_items" integer NOT NULL,
	"total_amount" numeric(10, 2),
	"store" text,
	"completed_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shopping"."products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "shopping"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping"."purchase_items" ADD CONSTRAINT "purchase_items_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "shopping"."purchases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchase_items_product_name_idx" ON "shopping"."purchase_items" USING btree ("product_name");