/*
 * Shared study_tasks vocabulary and helpers.
 *
 * Schema mirrored from the deployed table (there is no local migration for
 * study_tasks): id uuid, user_id uuid, title text, description text,
 * status text, scheduled_date date, priority text, estimated_minutes integer,
 * created_at timestamptz, updated_at timestamptz.
 */

export const STATUS_PENDING = "pending";
export const STATUS_COMPLETED = "completed";

export const PRIORITY_HIGH = "high";
export const PRIORITY_MEDIUM = "medium";
export const PRIORITY_LOW = "low";

export type Priority =
  | typeof PRIORITY_HIGH
  | typeof PRIORITY_MEDIUM
  | typeof PRIORITY_LOW;

export type StudyTask = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  scheduled_date: string | null;
  priority: string | null;
  estimated_minutes: number | null;
  created_at: string;
  updated_at?: string;
};

export const PRIORITY_OPTIONS: ReadonlyArray<{ value: Priority; label: string }> = [
  { value: PRIORITY_HIGH, label: "High" },
  { value: PRIORITY_MEDIUM, label: "Medium" },
  { value: PRIORITY_LOW, label: "Low" },
];

const PRIORITY_RANK: Record<string, number> = {
  [PRIORITY_HIGH]: 0,
  [PRIORITY_MEDIUM]: 1,
  [PRIORITY_LOW]: 2,
};

export function isPriority(value: string | null | undefined): value is Priority {
  return value === PRIORITY_HIGH || value === PRIORITY_MEDIUM || value === PRIORITY_LOW;
}

export function priorityRank(priority: string | null | undefined): number {
  if (!priority) return PRIORITY_OPTIONS.length;
  return PRIORITY_RANK[priority.toLowerCase()] ?? PRIORITY_OPTIONS.length;
}

export function priorityLabel(priority: string | null | undefined): string {
  if (!priority) return "";
  const normalized = priority.toLowerCase();
  const match = PRIORITY_OPTIONS.find((option) => option.value === normalized);
  return match ? match.label : priority;
}

export function isCompleted(task: StudyTask): boolean {
  return task.status === STATUS_COMPLETED;
}

export function sortTasks(tasks: StudyTask[]): StudyTask[] {
  return [...tasks].sort((a, b) => {
    const aDone = isCompleted(a) ? 1 : 0;
    const bDone = isCompleted(b) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const rank = priorityRank(a.priority) - priorityRank(b.priority);
    if (rank !== 0) return rank;

    return a.created_at.localeCompare(b.created_at);
  });
}

export function sumEstimatedMinutes(tasks: StudyTask[]): number {
  return tasks.reduce((total, task) => total + (task.estimated_minutes ?? 0), 0);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayLocalDate(): string {
  return toLocalDateString(new Date());
}

export function parseLocalDate(value: string): Date {
  const parts = value.split("-").map(Number);
  const [year, month, day] = parts;
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !year ||
    !month ||
    !day
  ) {
    return new Date();
  }
  return new Date(year, month - 1, day);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Monday-based week start, matching the planner calendar. */
export function startOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(copy, diff);
}

export function weekDates(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

export function formatWeekday(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

export function formatLongDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function formatMonthDay(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatWeekRange(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const startMonth = weekStart.toLocaleDateString("en-US", { month: "short" });
  const endMonth = end.toLocaleDateString("en-US", { month: "short" });

  if (weekStart.getFullYear() !== end.getFullYear()) {
    return `${startMonth} ${weekStart.getDate()}, ${weekStart.getFullYear()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
  }

  if (weekStart.getMonth() === end.getMonth()) {
    return `${startMonth} ${weekStart.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
  }

  return `${startMonth} ${weekStart.getDate()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return "0 min";

  const whole = Math.floor(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;

  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest} min`;
}
