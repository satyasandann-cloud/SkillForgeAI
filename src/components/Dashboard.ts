import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";
import {
  loadDashboardStats,
  type DashboardStat,
  type DashboardStats,
} from "../lib/dashboardStats";
import type { User } from "@supabase/supabase-js";
import {
  STATUS_COMPLETED,
  STATUS_PENDING,
  escapeHtml,
  todayLocalDate,
} from "../lib/studyTasks";
import type { StudyTask } from "../lib/studyTasks";

type UserSkill = {
  id: string;
  skill: string;
  created_at: string;
};

export function Dashboard() {
  return `
  <section class="dash">
    <div class="wrap">
      <div class="dash-top rv in">
        <div>
          <span class="eyebrow"><span class="dot"></span>Live dashboard</span>
          <h1 id="dash-greet">Welcome back 👋</h1>
          <p>Here's your placement momentum for today. Small wins compound.</p>
        </div>
        <div class="dash-actions">
          <button class="btn-ghost" id="logout-btn">Logout</button>
        </div>
      </div>

      <div class="stat-grid stagger">
        <div class="dstat"><div class="ico" style="background:rgba(91,108,255,.15)">🎯</div><h2><span class="count" id="goals-completed-count">—</span></h2><p>Goals completed</p></div>
        <div class="dstat"><div class="ico" style="background:rgba(236,106,236,.13)">🎤</div><h2><span class="count" id="mock-interviews-count">—</span></h2><p>Mock interviews</p></div>
        <div class="dstat"><div class="ico" style="background:rgba(34,211,238,.12)">📚</div><h2><span class="count" id="skills-forged-count">—</span></h2><p>Skills forged</p></div>
        <div class="dstat"><div class="ico" style="background:rgba(34,197,94,.13)">📈</div><h2><span id="ready">—</span></h2><p>Prep checklist</p></div>
      </div>

      <div class="dash-grid stagger">
        <div class="dcard"><div class="dic" style="background:rgba(91,108,255,.15)">🎯</div><div class="dcard-title-row"><h3>Today's Goals</h3><button class="planner-open-link" id="open-planner" type="button">Open planner →</button></div><p>Tick them off — your completed goals count updates live.</p><div id="task-list"></div>
          <form id="goal-form" class="goal-form">
            <input id="goal-title" type="text" placeholder="Add a goal for today…" maxlength="200" autocomplete="off" />
            <input id="goal-desc" type="text" placeholder="Description (optional)" maxlength="500" autocomplete="off" />
            <div class="goal-form-row">
              <input id="goal-minutes" type="number" min="1" max="1440" placeholder="Min (optional)" />
              <button type="submit" class="go" id="goal-add-btn">+ Add goal</button>
            </div>
            <div id="goal-form-error" class="goal-error"></div>
          </form>
        </div>
        <div class="dcard"><div class="dic" style="background:rgba(236,106,236,.13)">🎤</div><h3>Mock Interviews</h3><p>Practice three questions and review your answers.</p><a class="go" href="/interview">Start interview →</a></div>
        <div class="dcard"><div class="dic" style="background:rgba(34,211,238,.12)">📚</div><h3>Skills Forged</h3><p>Your real skill stack — saved to your account, counted above.</p><div id="skill-list"></div>
          <form id="skill-form" class="skill-form">
            <div class="goal-form-row">
              <input id="skill-name" type="text" placeholder="Add a skill…" maxlength="100" autocomplete="off" aria-label="Skill name" />
              <button type="submit" class="go" id="skill-add-btn">+ Add skill</button>
            </div>
            <div id="skill-form-error" class="goal-error" role="alert"></div>
          </form>
        </div>
        <div class="dcard"><div class="dic" style="background:rgba(34,211,238,.12)">🧠</div><h3>AI Career Mentor</h3><p>Ask about roadmaps, resume gaps, or which companies to target next.</p><button class="go" id="open-coach" type="button">Open coach →</button></div>
        <div class="dcard"><div class="dic" style="background:rgba(34,197,94,.13)">💼</div><h3>Placement Tracker</h3><p>Track applications, OAs and offers in one place.</p><a class="go" href="/tracker">Open tracker →</a></div>
      </div>

      <div class="progress-wrap rv">
        <div class="progress-top">
          <div><h3 style="font-size:1.15rem">Career progress</h3><p id="prep-details"></p></div>
          <a class="chip" href="/roadmaps">View roadmap →</a>
        </div>
      </div>
    </div>
  </section>`;
}

type Profile = {
  full_name: string | null;
  email: string | null;
};

function applyDashboardStat(selector: string, stat: DashboardStat) {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;

  if (!stat.available || stat.value == null) {
    delete el.dataset.target;
    el.dataset.unavailable = "true";
    el.textContent = "—";
    el.setAttribute("aria-label", "Statistic unavailable");
    return;
  }

  delete el.dataset.unavailable;
  el.removeAttribute("aria-label");
  el.dataset.target = String(stat.value);
  el.textContent = String(stat.value);
}

function applyDashboardStats(stats: DashboardStats) {
  const checks = [
    [stats.goalsCompleted, "Complete a study goal"],
    [stats.skillsForged, "Add a skill"],
    [stats.mockInterviews, "Save an interview"],
  ] as const;
  const complete = checks.filter(([s]) => s.available && s.value > 0).length;
  const ready = document.querySelector("#ready"),
    details = document.querySelector("#prep-details");
  if (ready && details) {
    ready.textContent = checks.every(([s]) => s.available)
      ? complete + "/3"
      : "—";
    details.textContent = checks
      .map(
        ([s, label]) => (!s.available ? "? " : s.value ? "✓ " : "○ ") + label,
      )
      .join("  ·  ");
  }
  applyDashboardStat("#goals-completed-count", stats.goalsCompleted);
  applyDashboardStat("#mock-interviews-count", stats.mockInterviews);
  applyDashboardStat("#skills-forged-count", stats.skillsForged);
}

export async function dashboardEvents() {
  let user: User | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    user = data.user;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not verify your session.";
    toast(`Couldn't verify your session: ${message}`, "⚠️");
  }

  let displayName: string | null | undefined = user?.email ?? null;
  if (user) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", user.id)
      .maybeSingle();
    const profile = profileData as Profile | null;
    const fullName = profile?.full_name?.trim();
    displayName =
      fullName ||
      (user.user_metadata?.full_name as string | undefined) ||
      user.email;
  }
  if (displayName) {
    const g = document.querySelector("#dash-greet");
    if (g) g.textContent = `Welcome back, ${displayName} 👋`;
  }

  document.querySelector("#logout-btn")?.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast(error.message, "⚠️");
      return;
    }
    toast("Logged out. See you soon 👋", "👋");
    navigateTo("/login");
  });

  document.querySelector("#open-planner")?.addEventListener("click", () => {
    navigateTo("/planner");
  });

  document.querySelector("#open-coach")?.addEventListener("click", () => {
    navigateTo("/coach");
  });

  // ---- Real Today's Goals backed by study_tasks ----
  const list = document.querySelector("#task-list");
  const goalForm = document.querySelector<HTMLFormElement>("#goal-form");
  const goalTitle = document.querySelector<HTMLInputElement>("#goal-title");
  const goalDesc = document.querySelector<HTMLInputElement>("#goal-desc");
  const goalMinutes = document.querySelector<HTMLInputElement>("#goal-minutes");
  const goalAddBtn = document.querySelector<HTMLButtonElement>("#goal-add-btn");
  const goalFormError = document.querySelector("#goal-form-error");

  let todayTasks: StudyTask[] = [];
  const updating = new Set<string>();

  const refreshStats = async (userId: string) => {
    applyDashboardStats(await loadDashboardStats(userId));
  };

  const renderTasks = () => {
    if (!list) return;
    if (todayTasks.length === 0) {
      list.innerHTML = `
        <div class="goal-empty">
          <p>No goals for today yet.</p>
          <button class="go" id="empty-add-btn" type="button">+ Add your first goal</button>
        </div>`;
      document
        .querySelector("#empty-add-btn")
        ?.addEventListener("click", () => {
          goalTitle?.focus();
        });
      return;
    }
    list.innerHTML = todayTasks
      .map((t) => {
        const done = t.status === STATUS_COMPLETED;
        const busy = updating.has(t.id);
        const meta: string[] = [];
        if (t.estimated_minutes != null)
          meta.push(`${t.estimated_minutes} min`);
        if (t.description) meta.push(escapeHtml(t.description));
        return `
      <div class="task-row ${done ? "done" : ""}" data-task="${t.id}"${busy ? ` aria-disabled="true"` : ""}>
        <span class="box">${done ? "✓" : ""}</span>
        <span class="task-text"><span>${escapeHtml(t.title)}</span>${meta.length ? `<small class="task-meta">${meta.join(" • ")}</small>` : ""}</span>
      </div>`;
      })
      .join("");
    list.querySelectorAll("[data-task]").forEach((el) =>
      el.addEventListener("click", () => {
        const id = (el as HTMLElement).dataset.task;
        if (id) void toggleTask(id);
      }),
    );
  };

  const loadTodayTasks = async (userId: string) => {
    if (!list) return;
    list.innerHTML = `<div class="goal-loading">Loading today's goals…</div>`;
    const today = todayLocalDate();
    const { data, error } = await supabase
      .from("study_tasks")
      .select(
        "id, title, description, status, scheduled_date, priority, estimated_minutes, created_at",
      )
      .eq("user_id", userId)
      .eq("scheduled_date", today)
      .order("priority", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });
    if (error) {
      list.innerHTML = `<div class="goal-error">Couldn't load today's goals: ${escapeHtml(error.message)}</div>`;
      toast(`Couldn't load today's goals: ${error.message}`, "⚠️");
      return;
    }
    todayTasks = (data ?? []) as StudyTask[];
    renderTasks();
  };

  const toggleTask = async (taskId: string) => {
    if (!user || updating.has(taskId)) return;
    const task = todayTasks.find((t) => t.id === taskId);
    if (!task) return;
    const wasDone = task.status === STATUS_COMPLETED;
    const nextStatus = wasDone ? STATUS_PENDING : STATUS_COMPLETED;
    updating.add(taskId);
    renderTasks();
    const { error } = await supabase
      .from("study_tasks")
      .update({ status: nextStatus })
      .eq("id", taskId)
      .eq("user_id", user.id);
    updating.delete(taskId);
    if (error) {
      // Revert: leave local state untouched and re-render.
      renderTasks();
      toast(`Couldn't update goal: ${error.message}`, "⚠️");
      return;
    }
    task.status = nextStatus;
    renderTasks();
    if (!wasDone) toast("Goal crushed — nice work 🔥", "🔥");
    await refreshStats(user.id);
  };

  // ---- Real Skills backed by user_skills (same patterns as tasks) ----
  const skillList = document.querySelector("#skill-list");
  const skillForm = document.querySelector<HTMLFormElement>("#skill-form");
  const skillName = document.querySelector<HTMLInputElement>("#skill-name");
  const skillAddBtn =
    document.querySelector<HTMLButtonElement>("#skill-add-btn");
  const skillFormError = document.querySelector("#skill-form-error");

  let userSkills: UserSkill[] = [];
  const deletingSkill = new Set<string>();

  const renderSkills = () => {
    if (!skillList) return;
    if (userSkills.length === 0) {
      skillList.innerHTML = `<div class="goal-empty"><p>No skills forged yet. Add your first one below.</p></div>`;
      return;
    }
    skillList.innerHTML = userSkills
      .map((s) => {
        const busy = deletingSkill.has(s.id);
        return `
      <div class="skill-row" data-skill="${s.id}">
        <span class="skill-text">${escapeHtml(s.skill)}</span>
        <button class="skill-del" type="button" data-del-skill="${s.id}" aria-label="Delete ${escapeHtml(s.skill)}"${busy ? " disabled" : ""}>×</button>
      </div>`;
      })
      .join("");
    skillList.querySelectorAll("[data-del-skill]").forEach((el) =>
      el.addEventListener("click", () => {
        const id = (el as HTMLElement).dataset.delSkill;
        if (id) void deleteSkill(id);
      }),
    );
  };

  const loadSkills = async (userId: string) => {
    if (!skillList) return;
    skillList.innerHTML = `<div class="goal-loading">Loading your skills…</div>`;
    const { data, error } = await supabase
      .from("user_skills")
      .select("id, skill, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) {
      skillList.innerHTML = `<div class="goal-error">Couldn't load skills: ${escapeHtml(error.message)}</div>`;
      toast(`Couldn't load skills: ${error.message}`, "⚠️");
      return;
    }
    userSkills = (data ?? []) as UserSkill[];
    renderSkills();
  };

  const deleteSkill = async (skillId: string) => {
    if (!user || deletingSkill.has(skillId)) return;
    deletingSkill.add(skillId);
    renderSkills();
    const { error } = await supabase
      .from("user_skills")
      .delete()
      .eq("id", skillId)
      .eq("user_id", user.id);
    deletingSkill.delete(skillId);
    if (error) {
      renderSkills();
      toast(`Couldn't delete skill: ${error.message}`, "⚠️");
      return;
    }
    toast("Skill removed", "🗑️");
    await loadSkills(user.id);
    await refreshStats(user.id);
  };

  if (!user) {
    const unavailable: DashboardStat = { available: false, value: null };
    applyDashboardStat("#goals-completed-count", unavailable);
    applyDashboardStat("#mock-interviews-count", unavailable);
    applyDashboardStat("#skills-forged-count", unavailable);
    if (list)
      list.innerHTML = `<div class="goal-error">Please log in to see today's goals.</div>`;
    const skillListEl = document.querySelector("#skill-list");
    if (skillListEl)
      skillListEl.innerHTML = `<div class="goal-error">Please log in to see your skills.</div>`;
  } else {
    await Promise.all([
      refreshStats(user.id),
      loadTodayTasks(user.id),
      loadSkills(user.id),
    ]);

    goalForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!user || !goalTitle || !goalAddBtn) return;
      const title = goalTitle.value.trim();
      if (goalFormError) goalFormError.textContent = "";
      if (!title) {
        if (goalFormError)
          goalFormError.textContent = "Please enter a goal title.";
        goalTitle.focus();
        return;
      }
      const rawMinutes = goalMinutes?.value.trim() ?? "";
      const parsedMinutes = rawMinutes === "" ? null : Number(rawMinutes);
      const estimated_minutes =
        parsedMinutes != null &&
        Number.isFinite(parsedMinutes) &&
        parsedMinutes > 0
          ? Math.floor(parsedMinutes)
          : null;
      const description = goalDesc?.value.trim() || null;

      goalAddBtn.disabled = true;
      goalAddBtn.textContent = "Adding…";
      const { error } = await supabase.from("study_tasks").insert({
        user_id: user.id,
        title,
        description,
        estimated_minutes,
        status: STATUS_PENDING,
        scheduled_date: todayLocalDate(),
      });
      goalAddBtn.disabled = false;
      goalAddBtn.textContent = "+ Add goal";
      if (error) {
        if (goalFormError) goalFormError.textContent = error.message;
        else toast(`Couldn't add goal: ${error.message}`, "⚠️");
        return;
      }
      goalTitle.value = "";
      if (goalDesc) goalDesc.value = "";
      if (goalMinutes) goalMinutes.value = "";
      toast("Goal added for today 🎯", "🎯");
      await loadTodayTasks(user.id);
      await refreshStats(user.id);
    });

    skillForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!user || !skillName || !skillAddBtn) return;
      const skill = skillName.value.trim();
      if (skillFormError) skillFormError.textContent = "";
      if (!skill) {
        if (skillFormError)
          skillFormError.textContent = "Please enter a skill name.";
        skillName.focus();
        return;
      }

      skillAddBtn.disabled = true;
      skillAddBtn.textContent = "Adding…";
      const { error } = await supabase.from("user_skills").insert({
        user_id: user.id,
        skill,
      });
      skillAddBtn.disabled = false;
      skillAddBtn.textContent = "+ Add skill";
      if (error) {
        // 23505 = unique(user_id, skill) — the skill is already saved.
        if (skillFormError) {
          skillFormError.textContent =
            error.code === "23505"
              ? "You've already added that skill."
              : error.message;
        } else {
          toast(`Couldn't add skill: ${error.message}`, "⚠️");
        }
        return;
      }
      skillName.value = "";
      toast("Skill forged 📚", "📚");
      await loadSkills(user.id);
      await refreshStats(user.id);
    });
  }
}
