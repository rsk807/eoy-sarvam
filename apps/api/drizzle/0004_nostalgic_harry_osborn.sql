CREATE TABLE "maths_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"level" text NOT NULL,
	"problems" jsonb NOT NULL,
	"day" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"solved" integer,
	"time_ms" bigint,
	"earned" integer,
	"new_best" boolean,
	CONSTRAINT "maths_rounds_user_id_key_unique" UNIQUE("user_id","key")
);
--> statement-breakpoint
ALTER TABLE "maths_rounds" ADD CONSTRAINT "maths_rounds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "maths_rounds_user_id_day_index" ON "maths_rounds" USING btree ("user_id","day");