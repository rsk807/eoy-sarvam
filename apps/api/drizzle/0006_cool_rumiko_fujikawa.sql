CREATE TABLE "friend_challenges" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"from_user_id" uuid NOT NULL,
	"unlock_id" uuid NOT NULL,
	"title" text NOT NULL,
	"proof" text NOT NULL,
	"currency" "currency" NOT NULL,
	"day" text NOT NULL,
	"done_at" timestamp with time zone,
	"skipped_at" timestamp with time zone,
	"earned" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friend_challenges_unlock_id_unique" UNIQUE("unlock_id")
);
--> statement-breakpoint
ALTER TABLE "friends" ADD COLUMN "muted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "sharing" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "friend_challenges" ADD CONSTRAINT "friend_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_challenges" ADD CONSTRAINT "friend_challenges_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_challenges" ADD CONSTRAINT "friend_challenges_unlock_id_unlocks_id_fk" FOREIGN KEY ("unlock_id") REFERENCES "public"."unlocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "friend_challenges_from_user_id_day_index" ON "friend_challenges" USING btree ("from_user_id","day");