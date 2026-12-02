CREATE TYPE "public"."influencer_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD COLUMN "status" "influencer_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD CONSTRAINT "influencer_profiles_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Onay kuyruğundan önce açılmış profiller vitrinde kalır (#124).
UPDATE "influencer_profiles" SET "status" = 'approved';
