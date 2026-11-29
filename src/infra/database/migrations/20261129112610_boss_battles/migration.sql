CREATE TABLE "boss_battles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"class_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"boss_hp" integer NOT NULL,
	"xp" integer NOT NULL,
	"coins" integer NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "boss_battles_boss_hp_check" CHECK ("boss_hp" > 0),
	CONSTRAINT "boss_battles_reward_check" CHECK ("xp" >= 0 and "coins" >= 0 and "xp" + "coins" > 0)
);
--> statement-breakpoint
CREATE TABLE "boss_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"battle_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"statement" text NOT NULL,
	"options" text[] NOT NULL,
	"correct_option" integer NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "boss_questions_options_check" CHECK (cardinality("options") between 2 and 4),
	CONSTRAINT "boss_questions_correct_option_check" CHECK ("correct_option" >= 0 and "correct_option" < cardinality("options"))
);
--> statement-breakpoint
CREATE INDEX "boss_battles_class_id_index" ON "boss_battles" ("class_id");--> statement-breakpoint
CREATE INDEX "boss_questions_battle_id_position_index" ON "boss_questions" ("battle_id","position");--> statement-breakpoint
ALTER TABLE "boss_battles" ADD CONSTRAINT "boss_battles_class_id_classes_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "boss_questions" ADD CONSTRAINT "boss_questions_battle_id_boss_battles_id_fkey" FOREIGN KEY ("battle_id") REFERENCES "boss_battles"("id") ON DELETE CASCADE;