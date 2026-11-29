CREATE TABLE "ranking_season_standings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"season_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"xp" integer NOT NULL,
	CONSTRAINT "ranking_season_standings_season_id_enrollment_id_unique" UNIQUE("season_id","enrollment_id"),
	CONSTRAINT "ranking_season_standings_xp_check" CHECK ("xp" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ranking_seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"class_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ranking_seasons_class_id_number_unique" UNIQUE("class_id","number")
);
--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "season_started_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "ranking_season_standings_enrollment_id_index" ON "ranking_season_standings" ("enrollment_id");--> statement-breakpoint
ALTER TABLE "ranking_season_standings" ADD CONSTRAINT "ranking_season_standings_season_id_ranking_seasons_id_fkey" FOREIGN KEY ("season_id") REFERENCES "ranking_seasons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ranking_season_standings" ADD CONSTRAINT "ranking_season_standings_enrollment_id_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ranking_seasons" ADD CONSTRAINT "ranking_seasons_class_id_classes_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE;