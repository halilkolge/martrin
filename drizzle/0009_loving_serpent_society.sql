CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
CREATE TYPE "public"."space_block_kind" AS ENUM('blocked', 'option');--> statement-breakpoint
CREATE TABLE "space_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"kind" "space_block_kind" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"expires_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "space_blocks_dates_check" CHECK ("space_blocks"."end_date" >= "space_blocks"."start_date"),
	CONSTRAINT "space_blocks_expiry_check" CHECK (("space_blocks"."kind" = 'option') = ("space_blocks"."expires_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "space_blocks" ADD CONSTRAINT "space_blocks_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "space_blocks" ADD CONSTRAINT "space_blocks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Aynı alanda bloke/opsiyon aralıkları örtüşemez (#25); Drizzle EXCLUDE kısıtını tanımlayamıyor.
ALTER TABLE "space_blocks" ADD CONSTRAINT "space_blocks_no_overlap" EXCLUDE USING gist ("space_id" WITH =, daterange("start_date", "end_date", '[]') WITH &&);
