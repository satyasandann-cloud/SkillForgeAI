import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";
import { formatMonthDay, parseLocalDate } from "../lib/studyTasks";
import {
  loadCareerCoachContext,
  type CareerCoachContext,
  type CoachGoal,
  type CoachGoals,
  type CoachProfile,
  type CoachSectionState,
  type CoachSkill,
} from "../lib/careerCoachContext";

export function CareerCoach() {
  return `
  <section class="dash coach-page">
    <div class="wrap">
      <div class="dash-top rv in">
        <div>
          <span class="eyebrow"><span class="dot"></span>Career intelligence</span>
          <h1>AI Career Coach</h1>
          <p>Use your skills and goals alongside a focused coaching session.</p>
        </div>
      </div>

      <div class="coach-grid stagger">
        <div class="dcard coach-chat-card">
          <div class="dic coach-dic">✨</div>
          <h3>Coach conversation</h3>
          <p>Bring a decision, a role or a specific challenge.</p>

          <div class="chat-mock coach-chat" id="coach-chat" aria-live="polite">
            <div class="bubble ai coach-welcome">
              <span class="coach-badge">Career Coach</span>
              <span>What role are you aiming for, and how much time do you have to prepare?</span>
            </div>
          </div>

          <div class="coach-phase-note" id="coach-phase-note" role="status">
            Your recent conversation is sent to Gemini. Profile details stay separate unless you include them.
          </div>

          <form id="coach-chat-form" class="coach-chat-form">
            <label class="sr-only" for="coach-input">Career question</label>
            <input id="coach-input" type="text" maxlength="500" placeholder="Ask a career question…" autocomplete="off" aria-describedby="coach-phase-note" />
            <button type="submit" class="go" id="coach-send-btn">Send →</button>
          </form>
          <div id="coach-chat-error" class="goal-error" role="alert"></div>

          <div class="coach-suggestions">
            <p class="coach-suggestions-title">Suggested questions</p>
            <div class="coach-suggestion-list">
              <button type="button" class="coach-suggestion" data-question="Which skills should I focus on next?">Which skills should I focus on next?</button>
              <button type="button" class="coach-suggestion" data-question="How should I prepare for my target role?">How should I prepare for my target role?</button>
              <button type="button" class="coach-suggestion" data-question="What should I work on this week?">What should I work on this week?</button>
            </div>
          </div>
        </div>

        <div class="coach-side">
          <div class="dcard">
            <h3>Your profile</h3>
            <p>For your reference.</p>
            <div id="coach-profile" class="coach-context">Loading your profile…</div>
          </div>
          <div class="dcard">
            <h3>Skills forged</h3>
            <p>Your real skill stack from the dashboard.</p>
            <div id="coach-skills" class="coach-context">Loading your skills…</div>
          </div>
          <div class="dcard">
            <h3>Goals</h3>
            <p>Current and completed study goals.</p>
            <div id="coach-goals" class="coach-context">Loading your goals…</div>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function createState(className: string, text: string): HTMLElement {
  const el = document.createElement("div");
  el.className = `coach-state ${className}`;
  el.textContent = text;
  return el;
}

function appendBubble(
  container: HTMLElement,
  className: string,
  text: string,
  badge?: string,
) {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${className}`;

  if (badge) {
    const badgeEl = document.createElement("span");
    badgeEl.className = "coach-badge";
    badgeEl.textContent = badge;
    bubble.appendChild(badgeEl);
  }

  const textEl = document.createElement("span");
  textEl.textContent = text;
  bubble.appendChild(textEl);

  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}

function renderState<T>(
  host: HTMLElement | null,
  state: CoachSectionState<T>,
  renderValue: (target: HTMLElement, value: T) => void,
  labels: { empty: string; unavailable: string; error: string },
) {
  if (!host) return;
  host.replaceChildren();

  if (state.status === "loading") {
    host.appendChild(createState("coach-loading", "Loading…"));
    return;
  }
  if (state.status === "empty") {
    host.appendChild(createState("coach-empty", state.message || labels.empty));
    return;
  }
  if (state.status === "unavailable") {
    host.appendChild(
      createState("coach-unavailable", state.message || labels.unavailable),
    );
    return;
  }
  if (state.status === "error") {
    host.appendChild(createState("coach-error", state.message || labels.error));
    return;
  }
  if (state.value == null) {
    host.appendChild(createState("coach-unavailable", labels.unavailable));
    return;
  }

  renderValue(host, state.value);
}

function renderProfile(
  host: HTMLElement | null,
  state: CoachSectionState<CoachProfile>,
) {
  renderState(
    host,
    state,
    (target, profile) => {
      const rows: Array<[string, string | null]> = [
        ["Full name", profile.fullName],
        ["College", profile.college],
        ["Course", profile.course],
        ["Year", profile.year],
      ];

      const list = document.createElement("div");
      list.className = "coach-profile-list";

      rows.forEach(([label, value]) => {
        const row = document.createElement("div");
        row.className = "coach-profile-row";

        const labelEl = document.createElement("span");
        labelEl.className = "coach-profile-label";
        labelEl.textContent = label;

        const valueEl = document.createElement("span");
        valueEl.className = "coach-profile-value";
        valueEl.textContent = value ?? "Not added yet";

        row.append(labelEl, valueEl);
        list.appendChild(row);
      });

      target.appendChild(list);
    },
    {
      empty: "No profile details have been added yet.",
      unavailable: "Your profile isn't available right now.",
      error: "We couldn't load your profile.",
    },
  );
}

function renderSkills(
  host: HTMLElement | null,
  state: CoachSectionState<CoachSkill[]>,
) {
  renderState(
    host,
    state,
    (target, skills) => {
      const list = document.createElement("ul");
      list.className = "coach-skill-list";

      skills.forEach((skill) => {
        const item = document.createElement("li");
        item.className = "coach-skill-row";
        item.textContent = skill.skill;
        list.appendChild(item);
      });

      target.appendChild(list);
    },
    {
      empty: "No skills forged yet.",
      unavailable: "Your skills aren't available right now.",
      error: "We couldn't load your skills.",
    },
  );
}

function formatGoalDate(value: string): string {
  try {
    return formatMonthDay(parseLocalDate(value));
  } catch {
    return value;
  }
}

function renderGoalGroup(
  heading: string,
  goals: CoachGoal[],
  emptyText: string,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "coach-goal-group";

  const headingEl = document.createElement("p");
  headingEl.className = "coach-goal-heading";
  headingEl.textContent = heading;
  group.appendChild(headingEl);

  if (goals.length === 0) {
    const emptyEl = document.createElement("p");
    emptyEl.className = "coach-goal-empty";
    emptyEl.textContent = emptyText;
    group.appendChild(emptyEl);
    return group;
  }

  const list = document.createElement("ul");
  list.className = "coach-goal-list";

  goals.forEach((goal) => {
    const item = document.createElement("li");
    item.className = "coach-goal-row";

    const titleEl = document.createElement("span");
    titleEl.className = "coach-goal-title";
    titleEl.textContent = goal.title;
    item.appendChild(titleEl);

    if (goal.scheduledDate) {
      const dateEl = document.createElement("span");
      dateEl.className = "coach-goal-date";
      dateEl.textContent = formatGoalDate(goal.scheduledDate);
      item.appendChild(dateEl);
    }

    list.appendChild(item);
  });

  group.appendChild(list);
  return group;
}

function renderGoals(
  host: HTMLElement | null,
  state: CoachSectionState<CoachGoals>,
) {
  renderState(
    host,
    state,
    (target, goals) => {
      target.appendChild(
        renderGoalGroup("In progress", goals.current, "No current goals."),
      );
      target.appendChild(
        renderGoalGroup(
          "Completed",
          goals.completed,
          "No completed goals yet.",
        ),
      );
    },
    {
      empty: "No goals added yet.",
      unavailable: "Your goals aren't available right now.",
      error: "We couldn't load your goals.",
    },
  );
}

function renderContext(context: CareerCoachContext) {
  renderProfile(document.querySelector("#coach-profile"), context.profile);
  renderSkills(document.querySelector("#coach-skills"), context.skills);
  renderGoals(document.querySelector("#coach-goals"), context.goals);
}

function bindChat() {
  const chat = document.querySelector<HTMLElement>("#coach-chat");
  const form = document.querySelector<HTMLFormElement>("#coach-chat-form");
  const input = document.querySelector<HTMLInputElement>("#coach-input");
  const errorEl = document.querySelector("#coach-chat-error");

  document
    .querySelectorAll<HTMLButtonElement>("[data-question]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const question = button.dataset.question;
        if (!input || !question) return;
        input.value = question;
        if (errorEl) errorEl.textContent = "";
        input.focus();
      });
    });

  const history: { role: string; content: string }[] = [];
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!input || !chat) return;

    const question = input.value.trim();
    if (errorEl) errorEl.textContent = "";

    if (!question) {
      if (errorEl) errorEl.textContent = "Type a question first.";
      input.focus();
      return;
    }

    const button = form.querySelector("button")!;
    if (button.disabled) return;
    const messages = [
      ...history.slice(-8),
      { role: "user", content: question },
    ];
    button.disabled = input.disabled = true;
    button.textContent = "Thinking…";
    try {
      const { data, error } = await supabase.functions.invoke("career-coach", {
        body: { messages },
      });
      if (error?.context instanceof Response) {
        const status = error.context.status;
        const detail = await error.context.json().catch(() => ({}));
        if (errorEl)
          errorEl.textContent =
            status === 429
              ? "The coach has reached its provider limit. Please try again later."
              : status === 401
                ? "Session verification failed. Please sign in again."
                : (detail.error || "Coach unavailable") +
                  " (" +
                  status +
                  "). Try again or use a guided roadmap.";
        return;
      }
      if (error || typeof data !== "string" || !data.trim()) throw Error();
      appendBubble(chat, "me coach-user-message", question);
      appendBubble(chat, "ai", data);
      history.push(
        { role: "user", content: question },
        { role: "assistant", content: data.slice(0, 5000) },
      );
      input.value = "";
    } catch {
      if (errorEl)
        errorEl.textContent =
          "Coach unavailable. Retry in a moment or open Roadmaps for a guided plan.";
    } finally {
      button.disabled = input.disabled = false;
      button.textContent = "Send →";
      input.focus();
    }
  });
}

export async function careerCoachEvents() {
  bindChat();

  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"];
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    user = data.user;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not verify your session.";
    toast(`Couldn't open the coach: ${message}`, "⚠️");
    navigateTo("/login");
    return;
  }

  if (!user) {
    toast("Your session expired. Please log in again.", "⚠️");
    navigateTo("/login");
    return;
  }

  try {
    renderContext(await loadCareerCoachContext(user.id));
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "We couldn't load your coach context.";
    const state: CoachSectionState<never> = {
      status: "error",
      value: null,
      message,
    };
    renderContext({
      profile: state,
      skills: state,
      goals: state,
    });
    toast(`Couldn't load your coach context: ${message}`, "⚠️");
  }
}
