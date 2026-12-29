CREATE TABLE "todo_hints" (
	"todo_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"language" text NOT NULL,
	"step" text NOT NULL,
	"note" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "todo_hints_todo_id_reason_language_pk" PRIMARY KEY("todo_id","reason","language")
);
--> statement-breakpoint
ALTER TABLE "todo_hints" ADD CONSTRAINT "todo_hints_todo_id_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."todos"("id") ON DELETE cascade ON UPDATE no action;