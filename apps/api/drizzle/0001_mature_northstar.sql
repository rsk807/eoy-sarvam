CREATE TABLE "chapter_translations" (
	"chapter_id" text NOT NULL,
	"language" text NOT NULL,
	"chapter" text NOT NULL,
	"paragraphs" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_translations_chapter_id_language_pk" PRIMARY KEY("chapter_id","language")
);
--> statement-breakpoint
CREATE TABLE "daily_usage" (
	"user_id" uuid NOT NULL,
	"day" text NOT NULL,
	"kind" text NOT NULL,
	"used" integer NOT NULL,
	CONSTRAINT "daily_usage_user_id_day_kind_pk" PRIMARY KEY("user_id","day","kind")
);
--> statement-breakpoint
CREATE TABLE "quiz_translations" (
	"chapter_id" text NOT NULL,
	"language" text NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_translations_chapter_id_language_pk" PRIMARY KEY("chapter_id","language")
);
--> statement-breakpoint
ALTER TABLE "chapter_audio" DROP CONSTRAINT "chapter_audio_chapter_id_part_pk";--> statement-breakpoint
ALTER TABLE "chapter_audio" ADD COLUMN "language" text DEFAULT 'en-IN' NOT NULL;--> statement-breakpoint
ALTER TABLE "chapter_audio" ADD CONSTRAINT "chapter_audio_chapter_id_language_part_pk" PRIMARY KEY("chapter_id","language","part");--> statement-breakpoint
ALTER TABLE "daily_usage" ADD CONSTRAINT "daily_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;