import { supabase } from "../supabase";
import { STATUS_COMPLETED, STATUS_PENDING } from "./studyTasks";

export type CoachSectionStatus =
  | "loading"
  | "ready"
  | "empty"
  | "unavailable"
  | "error";

export type CoachSectionState<T> = {
  status: CoachSectionStatus;
  value: T | null;
  message: string | null;
};

export type CoachProfile = {
  fullName: string | null;
  college: string | null;
  course: string | null;
  year: string | null;
};

export type CoachSkill = {
  id: string;
  skill: string;
};

export type CoachGoal = {
  id: string;
  title: string;
  status: string;
  scheduledDate: string | null;
};

export type CoachGoals = {
  current: CoachGoal[];
  completed: CoachGoal[];
};

export type CareerCoachContext = {
  profile: CoachSectionState<CoachProfile>;
  skills: CoachSectionState<CoachSkill[]>;
  goals: CoachSectionState<CoachGoals>;
};

type ProfileRow = {
  full_name: string | null;
  college: string | null;
  course: string | null;
  year: string | null;
};

type SkillRow = {
  id: string;
  skill: string;
};

type GoalRow = {
  id: string;
  title: string;
  status: string;
  scheduled_date: string | null;
};

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function ready<T>(value: T): CoachSectionState<T> {
  return { status: "ready", value, message: null };
}

function empty<T>(message: string): CoachSectionState<T> {
  return { status: "empty", value: null, message };
}

function unavailable<T>(message: string): CoachSectionState<T> {
  return { status: "unavailable", value: null, message };
}

function failed<T>(message: string): CoachSectionState<T> {
  return { status: "error", value: null, message };
}

async function loadProfile(
  userId: string
): Promise<CoachSectionState<CoachProfile>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, college, course, year")
    .eq("id", userId)
    .maybeSingle();

  if (error) return failed(`Profile unavailable: ${error.message}`);
  if (!data) {
    return unavailable(
      "Your profile isn't available yet. Log out and back in to create it."
    );
  }

  const row = data as ProfileRow;
  const profile: CoachProfile = {
    fullName: cleanText(row.full_name),
    college: cleanText(row.college),
    course: cleanText(row.course),
    year: cleanText(row.year),
  };

  const hasDetails = Object.values(profile).some((value) => value != null);
  if (!hasDetails) return empty("No profile details have been added yet.");
  return ready(profile);
}

async function loadSkills(
  userId: string
): Promise<CoachSectionState<CoachSkill[]>> {
  const { data, error } = await supabase
    .from("user_skills")
    .select("id, skill")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) return failed(`Skills unavailable: ${error.message}`);

  const rows = (data ?? []) as SkillRow[];
  const skills = rows
    .map((row) => ({ id: row.id, skill: cleanText(row.skill) ?? "" }))
    .filter((skill) => skill.skill.length > 0);

  if (skills.length === 0) return empty("No skills forged yet.");
  return ready(skills);
}

async function loadGoals(
  userId: string
): Promise<CoachSectionState<CoachGoals>> {
  const { data, error } = await supabase
    .from("study_tasks")
    .select("id, title, status, scheduled_date")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) return failed(`Goals unavailable: ${error.message}`);

  const rows = (data ?? []) as GoalRow[];
  const goals: CoachGoals = { current: [], completed: [] };

  rows.forEach((row) => {
    const title = cleanText(row.title);
    if (!title) return;

    const goal: CoachGoal = {
      id: row.id,
      title,
      status: row.status,
      scheduledDate: row.scheduled_date,
    };

    if (row.status === STATUS_COMPLETED) goals.completed.push(goal);
    else if (row.status === STATUS_PENDING) goals.current.push(goal);
    else goals.current.push(goal);
  });

  if (goals.current.length === 0 && goals.completed.length === 0) {
    return empty("No goals added yet.");
  }
  return ready(goals);
}

function fromSettled<T>(
  result: PromiseSettledResult<CoachSectionState<T>>,
  label: string
): CoachSectionState<T> {
  if (result.status === "fulfilled") return result.value;

  const reason = result.reason;
  const message =
    reason instanceof Error
      ? reason.message
      : typeof reason === "string"
        ? reason
        : "Unknown error";
  return failed(`${label} unavailable: ${message}`);
}

/**
 * Loads the authenticated user's coach context from existing tables only.
 * Each source settles independently, so one failure does not hide the others.
 */
export async function loadCareerCoachContext(
  userId: string
): Promise<CareerCoachContext> {
  const [profile, skills, goals] = await Promise.allSettled([
    loadProfile(userId),
    loadSkills(userId),
    loadGoals(userId),
  ]);

  return {
    profile: fromSettled(profile, "Profile"),
    skills: fromSettled(skills, "Skills"),
    goals: fromSettled(goals, "Goals"),
  };
}
