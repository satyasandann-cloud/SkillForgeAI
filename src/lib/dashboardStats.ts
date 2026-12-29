import { supabase } from "../supabase";
import { STATUS_COMPLETED } from "./studyTasks";

export type DashboardStat =
  | { available: true; value: number }
  | { available: false; value: null; error?: string };

export type DashboardStats = {
  goalsCompleted: DashboardStat;
  mockInterviews: DashboardStat;
  skillsForged: DashboardStat;
};

function fromCount(
  count: number | null,
  error: { message: string } | null
): DashboardStat {
  if (error) return { available: false, value: null, error: error.message };
  if (count == null) return { available: false, value: null };
  return { available: true, value: count };
}

function fromSettled(result: PromiseSettledResult<DashboardStat>): DashboardStat {
  if (result.status === "fulfilled") return result.value;
  const reason = result.reason;
  const message =
    reason instanceof Error
      ? reason.message
      : typeof reason === "string"
        ? reason
        : "Statistic unavailable";
  return { available: false, value: null, error: message };
}

async function loadGoalsCompleted(userId: string): Promise<DashboardStat> {
  const { count, error } = await supabase
    .from("study_tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", STATUS_COMPLETED);
  return fromCount(count, error);
}

async function loadMockInterviews(userId: string): Promise<DashboardStat> {
  const { count, error } = await supabase
    .from("mock_interview_sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return fromCount(count, error);
}

async function loadSkillsForged(userId: string): Promise<DashboardStat> {
  const { count, error } = await supabase
    .from("user_skills")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return fromCount(count, error);
}

/**
 * Loads the three real dashboard counts independently. A failed query becomes
 * an unavailable stat instead of blocking the others or masquerading as zero.
 */
export async function loadDashboardStats(userId: string): Promise<DashboardStats> {
  const [goals, mocks, skills] = await Promise.allSettled([
    loadGoalsCompleted(userId),
    loadMockInterviews(userId),
    loadSkillsForged(userId),
  ]);

  return {
    goalsCompleted: fromSettled(goals),
    mockInterviews: fromSettled(mocks),
    skillsForged: fromSettled(skills),
  };
}
