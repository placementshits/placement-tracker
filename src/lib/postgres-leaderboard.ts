import { currentUser } from "@clerk/nextjs/server";
import { rankingPageSize, type ApplicationLeaderboard, type StudentApplicationProfile } from "@/features/leaderboard/application-ranking";
import { postgresPool } from "./postgres-workspace";

export async function refreshPostgresLeaderboardName(accountId: string) {
  const database = postgresPool();
  const pending = await database.query(`
    SELECT 1 FROM public.placement_students
    WHERE account_id = $1 AND (
      leaderboard_name_checked_at IS NULL OR leaderboard_name_checked_at < now() - interval '1 day'
    )
  `, [accountId]);
  if (!pending.rowCount) return;

  const user = await currentUser();
  if (user?.id !== accountId) return;
  const name = user.fullName?.trim().slice(0, 80);
  await database.query(`
    UPDATE public.placement_students
    SET leaderboard_name = $2, leaderboard_name_checked_at = now()
    WHERE account_id = $1
  `, [accountId, name && !/[@\p{Cc}]/u.test(name) ? name : "Student"]);
}

export async function readPostgresLeaderboard(accountId: string, page: number) {
  const { rows } = await postgresPool().query<{ result: ApplicationLeaderboard }>(`
    WITH ranked AS (
      SELECT ranking.*, student.account_id = $1 AS own
      FROM public.placement_application_leaderboard AS ranking
      JOIN public.placement_students AS student ON student.leaderboard_id = ranking.id
    )
    SELECT jsonb_build_object(
      'students', COALESCE((
        SELECT jsonb_agg(to_jsonb(page_students) ORDER BY rank, lower(name), id)
        FROM (SELECT * FROM ranked ORDER BY rank, lower(name), id LIMIT $2 OFFSET $3) AS page_students
      ), '[]'::jsonb),
      'total', (SELECT count(*) FROM ranked),
      'me', (SELECT to_jsonb(ranked) FROM ranked WHERE own)
    ) AS result
  `, [accountId, rankingPageSize, (page - 1) * rankingPageSize]);
  return rows[0].result;
}

export async function readPostgresStudentApplications(profileId: string) {
  const { rows } = await postgresPool().query<{ result: StudentApplicationProfile }>(`
    WITH student AS (
      SELECT ranking.name, ranking.rank, ranking.applied, student.account_id
      FROM public.placement_application_leaderboard AS ranking
      JOIN public.placement_students AS student ON student.leaderboard_id = ranking.id
      WHERE ranking.id = $1::uuid
    ), calendar AS (
      SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS today
    ), submissions AS (
      SELECT company, submitted_on
      FROM public.placement_leaderboard_submissions
      JOIN student USING (account_id)
    ), daily AS (
      SELECT submitted_on AS day, count(*)::integer AS count
      FROM submissions CROSS JOIN calendar
      WHERE submitted_on <= today
      GROUP BY submitted_on
    ), streak_days AS (
      SELECT day, day + (row_number() OVER (ORDER BY day DESC))::integer AS streak_group
      FROM daily
    ), companies AS (
      SELECT min(trim(company)) AS name, count(*)::integer AS count,
             count(*) FILTER (WHERE submitted_on = today)::integer AS today,
             max(submitted_on) AS latest
      FROM submissions CROSS JOIN calendar
      GROUP BY lower(trim(company))
    )
    SELECT jsonb_build_object(
      'name', student.name,
      'rank', student.rank,
      'applied', student.applied,
      'appliedToday', COALESCE((SELECT count FROM daily WHERE day = calendar.today), 0),
      'currentStreak', (
        SELECT count(*) FROM streak_days
        WHERE streak_group = calendar.today + 1
           OR (streak_group = calendar.today AND NOT EXISTS (SELECT 1 FROM daily WHERE day = calendar.today))
      ),
      'undated', (SELECT count(*) FROM submissions WHERE submitted_on IS NULL),
      'companies', (SELECT jsonb_agg(to_jsonb(companies) ORDER BY latest DESC NULLS LAST, lower(name)) FROM companies),
      'activity', (
        SELECT jsonb_agg(jsonb_build_object('day', calendar.today - days.ago, 'count', COALESCE(daily.count, 0)) ORDER BY days.ago DESC)
        FROM generate_series(0, 83) AS days(ago)
        LEFT JOIN daily ON daily.day = calendar.today - days.ago
      )
    ) AS result
    FROM student CROSS JOIN calendar
  `, [profileId]);
  return rows[0]?.result ?? null;
}
