ALTER TABLE "spaces" ADD COLUMN "spot_seconds" integer;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN "spots_per_hour" integer;--> statement-breakpoint
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_spot_positive_check" CHECK (("spaces"."spot_seconds" IS NULL OR "spaces"."spot_seconds" > 0) AND ("spaces"."spots_per_hour" IS NULL OR "spaces"."spots_per_hour" > 0));