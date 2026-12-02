CREATE TYPE "public"."brief_application_status" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "brief_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brief_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"price_kurus" integer NOT NULL,
	"message" text NOT NULL,
	"status" "brief_application_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brief_applications_price_check" CHECK ("brief_applications"."price_kurus" > 0)
);
--> statement-breakpoint
CREATE TABLE "briefs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"advertiser_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"city" text NOT NULL,
	"channels" text[] NOT NULL,
	"budget_min_kurus" integer NOT NULL,
	"budget_max_kurus" integer NOT NULL,
	"deadline" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "briefs_budget_check" CHECK ("briefs"."budget_min_kurus" > 0 AND "briefs"."budget_max_kurus" >= "briefs"."budget_min_kurus")
);
--> statement-breakpoint
ALTER TABLE "brief_applications" ADD CONSTRAINT "brief_applications_brief_id_briefs_id_fk" FOREIGN KEY ("brief_id") REFERENCES "public"."briefs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brief_applications" ADD CONSTRAINT "brief_applications_seller_id_users_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "briefs" ADD CONSTRAINT "briefs_advertiser_id_users_id_fk" FOREIGN KEY ("advertiser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "brief_applications_brief_seller_idx" ON "brief_applications" USING btree ("brief_id","seller_id");