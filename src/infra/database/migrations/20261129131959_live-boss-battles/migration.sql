CREATE TABLE "boss_battle_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"option" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "boss_battle_answers_session_id_question_id_enrollment_id_unique" UNIQUE("session_id","question_id","enrollment_id"),
	CONSTRAINT "boss_battle_answers_option_check" CHECK ("option" >= 0)
);
--> statement-breakpoint
CREATE TABLE "boss_battle_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"battle_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"question_ids" uuid[] NOT NULL,
	"question_index" integer DEFAULT 0 NOT NULL,
	"revealed_at" timestamp with time zone,
	"right_answers" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "boss_battle_sessions_question_index_check" CHECK ("question_index" >= 0 and "question_index" < cardinality("question_ids")),
	CONSTRAINT "boss_battle_sessions_right_answers_check" CHECK ("right_answers" >= 0)
);
--> statement-breakpoint
CREATE INDEX "boss_battle_answers_enrollment_id_index" ON "boss_battle_answers" ("enrollment_id");--> statement-breakpoint
CREATE INDEX "boss_battle_sessions_battle_id_index" ON "boss_battle_sessions" ("battle_id");--> statement-breakpoint
CREATE UNIQUE INDEX "boss_battle_sessions_class_id_index" ON "boss_battle_sessions" ("class_id") WHERE "status" = 'active';--> statement-breakpoint
ALTER TABLE "boss_battle_answers" ADD CONSTRAINT "boss_battle_answers_session_id_boss_battle_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "boss_battle_sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "boss_battle_answers" ADD CONSTRAINT "boss_battle_answers_question_id_boss_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "boss_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "boss_battle_answers" ADD CONSTRAINT "boss_battle_answers_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "boss_battle_sessions" ADD CONSTRAINT "boss_battle_sessions_battle_id_boss_battles_id_fkey" FOREIGN KEY ("battle_id") REFERENCES "boss_battles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "boss_battle_sessions" ADD CONSTRAINT "boss_battle_sessions_class_id_classes_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE;