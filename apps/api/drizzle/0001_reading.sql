CREATE TABLE "chapter_audio" (
	"chapter_id" text NOT NULL,
	"part" integer NOT NULL,
	"mp3" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_audio_chapter_id_part_pk" PRIMARY KEY("chapter_id","part")
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"chapter_id" text PRIMARY KEY NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "readings" (
	"user_id" uuid NOT NULL,
	"chapter_id" text NOT NULL,
	"day" text NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	CONSTRAINT "readings_user_id_chapter_id_day_pk" PRIMARY KEY("user_id","chapter_id","day")
);
--> statement-breakpoint
ALTER TABLE "readings" ADD CONSTRAINT "readings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;