import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";
import {
  PRIORITY_MEDIUM,
  PRIORITY_OPTIONS,
  STATUS_COMPLETED,
  STATUS_PENDING,
  addDays,
  escapeHtml,
  formatLongDate,
  formatMinutes,
  formatMonthDay,
  formatWeekRange,
  formatWeekday,
  isCompleted,
  isPriority,
  parseLocalDate,
  priorityLabel,
  sortTasks,
  startOfWeek,
  sumEstimatedMinutes,
  todayLocalDate,
  toLocalDateString,
  weekDates,
} from "../lib/studyTasks";
import type { StudyTask } from "../lib/studyTasks";

type TaskFilter = "all" | "pending" | "completed";

type TaskStats = {
  total: number;
  done: number;
  percent: number;
  focus: number;
};

const FILTERS: ReadonlyArray<{ value: TaskFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
];

function statsFor(tasks: StudyTask[]): TaskStats {
  const total = tasks.length;
  const done = tasks.filter(isCompleted).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, percent, focus: sumEstimatedMinutes(tasks) };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unexpected network error.";
}

function showFatal(message: string) {
  const list = document.querySelector<HTMLElement>("#planner-task-list");
  if (list) list.innerHTML = `<div class="goal-error">${escapeHtml(message)}</div>`;
  const formError = document.querySelector<HTMLElement>("#planner-form-error");
  if (formError) formError.textContent = message;
}

export function Planner() {
  return `
  <section class="dash planner-page">
    <div class="wrap">
      <div class="dash-top rv in">
        <div>
          <span class="eyebrow"><span class="dot"></span>Study planner</span>
          <h1>Plan your week</h1>
          <p>Map your study time, protect your focus, and keep every goal visible.</p>
        </div>
        <div class="dash-actions planner-nav">
          <button class="btn-ghost" id="planner-prev-week" type="button" aria-label="Previous week">←</button>
          <button class="btn-ghost" id="planner-today" type="button">Today</button>
          <button class="btn-ghost" id="planner-next-week" type="button" aria-label="Next week">→</button>
        </div>
      </div>

      <div class="dcard planner-week-card">
        <div class="planner-week-head">
          <div>
            <span class="planner-week-range" id="planner-week-range">Loading week…</span>
            <p class="planner-week-summary" id="planner-week-summary">Loading your tasks…</p>
          </div>
          <span class="chip" id="planner-week-chip">0%</span>
        </div>
        <div class="planner-week" id="planner-week" role="group" aria-label="Days of the selected week"></div>
      </div>

      <div class="planner-layout">
        <div class="dcard planner-agenda">
          <div class="planner-agenda-head">
            <div>
              <h2 class="planner-selected-date" id="planner-selected-date">Loading…</h2>
              <p class="planner-selected-summary" id="planner-selected-summary">Loading tasks…</p>
            </div>
            <div class="planner-filters" id="planner-filters" role="group" aria-label="Filter tasks">
              ${FILTERS.map(
                (item) =>
                  `<button type="button" class="planner-filter${
                    item.value === "all" ? " active" : ""
                  }" data-filter="${item.value}" aria-pressed="${
                    item.value === "all"
                  }">${item.label}</button>`
              ).join("")}
            </div>
          </div>

          <div id="planner-task-list" class="planner-task-list" aria-live="polite"></div>

          <form id="planner-task-form" class="goal-form planner-form" novalidate>
            <div class="planner-form-head">
              <h3 id="planner-form-title">Add a task</h3>
              <span class="planner-form-date" id="planner-form-date"></span>
            </div>
            <div class="field">
              <label for="planner-title">Task title</label>
              <input id="planner-title" type="text" placeholder="e.g. Revise DBMS normalization" maxlength="200" autocomplete="off" />
            </div>
            <div class="field">
              <label for="planner-desc">Description (optional)</label>
              <input id="planner-desc" type="text" placeholder="What exactly will you finish?" maxlength="500" autocomplete="off" />
            </div>
            <div class="goal-form-row planner-form-row">
              <div class="field planner-minutes-field">
                <label for="planner-minutes">Minutes</label>
                <input id="planner-minutes" type="number" min="1" max="1440" placeholder="Optional" />
              </div>
              <div class="field planner-priority-field">
                <label for="planner-priority">Priority</label>
                <select id="planner-priority">
                  ${PRIORITY_OPTIONS.map(
                    (option) =>
                      `<option value="${option.value}"${
                        option.value === PRIORITY_MEDIUM ? " selected" : ""
                      }>${option.label}</option>`
                  ).join("")}
                </select>
              </div>
            </div>
            <div class="planner-form-actions">
              <button type="submit" class="go" id="planner-add-btn">+ Add task</button>
              <button type="button" class="btn-ghost planner-cancel" id="planner-cancel-edit" hidden>Cancel edit</button>
            </div>
            <div id="planner-form-error" class="goal-error" role="alert"></div>
          </form>
        </div>

        <aside class="planner-side" aria-label="Progress statistics">
          <div class="dcard planner-stat-card">
            <div class="planner-stat-head">
              <h3>Day progress</h3>
              <strong id="planner-day-percent">0%</strong>
            </div>
            <p id="planner-day-count">0 of 0 tasks</p>
            <div class="pbar planner-progress" id="planner-day-progress" role="progressbar" aria-label="Selected day progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
              <div class="planner-fill" id="planner-day-fill"></div>
            </div>
            <p class="planner-focus" id="planner-day-focus">0 min planned</p>
          </div>

          <div class="dcard planner-stat-card">
            <div class="planner-stat-head">
              <h3>Week progress</h3>
              <strong id="planner-week-percent">0%</strong>
            </div>
            <p id="planner-week-count">0 of 0 tasks</p>
            <div class="pbar planner-progress" id="planner-week-progress" role="progressbar" aria-label="Week progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
              <div class="planner-fill" id="planner-week-fill"></div>
            </div>
            <p class="planner-focus" id="planner-week-focus">0 min planned</p>
          </div>

          <div class="dcard planner-stat-card planner-tip-card">
            <h3>Focus rule</h3>
            <p>Plan realistic blocks, then protect them. A finished 45-minute task beats a perfect 4-hour plan.</p>
          </div>
        </aside>
      </div>
    </div>
  </section>`;
}

export async function plannerEvents() {
  let userId = "";

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    userId = data.user?.id ?? "";
  } catch (err) {
    const message = errorMessage(err);
    showFatal(message);
    toast(`Couldn't open the planner: ${escapeHtml(message)}`, "⚠️");
    navigateTo("/login");
    return;
  }

  if (!userId) {
    const message = "Your session expired. Please log in again.";
    showFatal(message);
    toast(`Couldn't open the planner: ${escapeHtml(message)}`, "⚠️");
    navigateTo("/login");
    return;
  }

  const taskList = document.querySelector<HTMLElement>("#planner-task-list");
  const weekEl = document.querySelector<HTMLElement>("#planner-week");
  const form = document.querySelector<HTMLFormElement>("#planner-task-form");
  const titleInput = document.querySelector<HTMLInputElement>("#planner-title");
  const descInput = document.querySelector<HTMLInputElement>("#planner-desc");
  const minutesInput = document.querySelector<HTMLInputElement>("#planner-minutes");
  const prioritySelect = document.querySelector<HTMLSelectElement>("#planner-priority");
  const addBtn = document.querySelector<HTMLButtonElement>("#planner-add-btn");
  const cancelBtn = document.querySelector<HTMLButtonElement>("#planner-cancel-edit");
  const formError = document.querySelector<HTMLElement>("#planner-form-error");
  const formTitleEl = document.querySelector<HTMLElement>("#planner-form-title");
  const formDateEl = document.querySelector<HTMLElement>("#planner-form-date");
  const weekRangeEl = document.querySelector<HTMLElement>("#planner-week-range");
  const weekSummaryEl = document.querySelector<HTMLElement>("#planner-week-summary");
  const weekChipEl = document.querySelector<HTMLElement>("#planner-week-chip");
  const selectedDateEl = document.querySelector<HTMLElement>("#planner-selected-date");
  const selectedSummaryEl = document.querySelector<HTMLElement>("#planner-selected-summary");
  const dayPercentEl = document.querySelector<HTMLElement>("#planner-day-percent");
  const dayCountEl = document.querySelector<HTMLElement>("#planner-day-count");
  const dayFocusEl = document.querySelector<HTMLElement>("#planner-day-focus");
  const dayFillEl = document.querySelector<HTMLElement>("#planner-day-fill");
  const dayProgressEl = document.querySelector<HTMLElement>("#planner-day-progress");
  const weekPercentEl = document.querySelector<HTMLElement>("#planner-week-percent");
  const weekCountEl = document.querySelector<HTMLElement>("#planner-week-count");
  const weekFocusEl = document.querySelector<HTMLElement>("#planner-week-focus");
  const weekFillEl = document.querySelector<HTMLElement>("#planner-week-fill");
  const weekProgressEl = document.querySelector<HTMLElement>("#planner-week-progress");
  const prevBtn = document.querySelector<HTMLButtonElement>("#planner-prev-week");
  const nextBtn = document.querySelector<HTMLButtonElement>("#planner-next-week");
  const todayBtn = document.querySelector<HTMLButtonElement>("#planner-today");

  if (
    !taskList ||
    !weekEl ||
    !form ||
    !titleInput ||
    !descInput ||
    !minutesInput ||
    !prioritySelect ||
    !addBtn ||
    !cancelBtn ||
    !formError ||
    !formTitleEl ||
    !formDateEl ||
    !weekRangeEl ||
    !weekSummaryEl ||
    !weekChipEl ||
    !selectedDateEl ||
    !selectedSummaryEl ||
    !dayPercentEl ||
    !dayCountEl ||
    !dayFocusEl ||
    !dayFillEl ||
    !dayProgressEl ||
    !weekPercentEl ||
    !weekCountEl ||
    !weekFocusEl ||
    !weekFillEl ||
    !weekProgressEl ||
    !prevBtn ||
    !nextBtn ||
    !todayBtn
  ) {
    showFatal("This page didn't load correctly. Please refresh and try again.");
    return;
  }

  let selectedDate = todayLocalDate();
  let weekStart = startOfWeek(parseLocalDate(selectedDate));
  let weekTasks: StudyTask[] = [];
  let filter: TaskFilter = "all";
  let editingId: string | null = null;
  let pendingDeleteId: string | null = null;
  let loading = true;
  let loadError: string | null = null;
  let loadSeq = 0;
  let saving = false;
  const busy = new Set<string>();

  const updateFormDate = () => {
    formDateEl.textContent = formatMonthDay(parseLocalDate(selectedDate));
  };

  const resetForm = () => {
    editingId = null;
    titleInput.value = "";
    descInput.value = "";
    minutesInput.value = "";
    prioritySelect.value = PRIORITY_MEDIUM;
    formTitleEl.textContent = "Add a task";
    addBtn.textContent = "+ Add task";
    cancelBtn.hidden = true;
    formError.textContent = "";
    updateFormDate();
  };

  const setProgress = (
    percentEl: HTMLElement,
    countEl: HTMLElement,
    focusEl: HTMLElement,
    fillEl: HTMLElement,
    barEl: HTMLElement,
    stats: TaskStats
  ) => {
    percentEl.textContent = `${stats.percent}%`;
    countEl.textContent = `${stats.done} of ${stats.total} tasks`;
    focusEl.textContent = `${formatMinutes(stats.focus)} planned`;
    fillEl.style.width = `${stats.percent}%`;
    barEl.setAttribute("aria-valuenow", String(stats.percent));
  };

  const renderWeek = () => {
    const today = todayLocalDate();
    weekEl.innerHTML = weekDates(weekStart)
      .map((date) => {
        const dateStr = toLocalDateString(date);
        const tasks = weekTasks.filter((task) => task.scheduled_date === dateStr);
        const stats = statsFor(tasks);
        const isSelected = dateStr === selectedDate;
        const isToday = dateStr === today;
        return `
          <button type="button" class="planner-day${isSelected ? " selected" : ""}${
          isToday ? " today" : ""
        }" data-date="${dateStr}" aria-pressed="${isSelected}" aria-current="${
          isToday ? "date" : "false"
        }" aria-label="${formatLongDate(date)}, ${stats.done} of ${
          stats.total
        } tasks complete">
            <span class="planner-day-name">${formatWeekday(date)}</span>
            <span class="planner-day-num">${date.getDate()}</span>
            <span class="planner-day-meta">${stats.done}/${stats.total}</span>
            <span class="planner-day-bar" aria-hidden="true"><span style="width:${stats.percent}%"></span></span>
          </button>`;
      })
      .join("");
  };

  const renderHeader = () => {
    weekRangeEl.textContent = formatWeekRange(weekStart);
    selectedDateEl.textContent = formatLongDate(parseLocalDate(selectedDate));

    if (loading) {
      weekSummaryEl.textContent = "Loading your tasks…";
      weekChipEl.textContent = "…";
      selectedSummaryEl.textContent = "Loading tasks…";
      return;
    }

    if (loadError) {
      weekSummaryEl.textContent = "Couldn't load this week's tasks.";
      weekChipEl.textContent = "—";
      selectedSummaryEl.textContent = "Couldn't load tasks.";
      return;
    }

    const weekStats = statsFor(weekTasks);
    const dayStats = statsFor(weekTasks.filter((task) => task.scheduled_date === selectedDate));
    weekSummaryEl.textContent = `${weekStats.done} of ${weekStats.total} tasks complete · ${formatMinutes(
      weekStats.focus
    )} planned`;
    weekChipEl.textContent = `${weekStats.percent}%`;
    selectedSummaryEl.textContent = `${dayStats.done} of ${dayStats.total} complete · ${formatMinutes(
      dayStats.focus
    )} planned`;
  };

  const renderStats = () => {
    const dayStats = statsFor(weekTasks.filter((task) => task.scheduled_date === selectedDate));
    const weekStats = statsFor(weekTasks);

    setProgress(dayPercentEl, dayCountEl, dayFocusEl, dayFillEl, dayProgressEl, dayStats);
    setProgress(weekPercentEl, weekCountEl, weekFocusEl, weekFillEl, weekProgressEl, weekStats);
  };

  const renderTaskRow = (task: StudyTask): string => {
    const done = isCompleted(task);
    const busyNow = busy.has(task.id);
    const normalizedPriority = task.priority?.toLowerCase() ?? "";
    const priorityClass = isPriority(normalizedPriority)
      ? ` planner-priority-${normalizedPriority}`
      : "";
    const priorityText = priorityLabel(task.priority);

    const meta: string[] = [];
    if (priorityText) {
      meta.push(
        `<span class="planner-priority${priorityClass}">${escapeHtml(priorityText)}</span>`
      );
    }
    if (task.estimated_minutes != null) {
      meta.push(`<span>${formatMinutes(task.estimated_minutes)}</span>`);
    }
    if (task.description) {
      meta.push(`<span class="planner-task-desc">${escapeHtml(task.description)}</span>`);
    }

    const confirming = pendingDeleteId === task.id;
    const actions = confirming
      ? `<button type="button" class="planner-action planner-danger" data-confirm-delete="${task.id}"${
          busyNow ? " disabled" : ""
        }>Confirm</button>
         <button type="button" class="planner-action" data-cancel-delete="${task.id}">Cancel</button>`
      : `<button type="button" class="planner-action" data-edit-task="${task.id}"${
          busyNow ? " disabled" : ""
        }>Edit</button>
         <button type="button" class="planner-action planner-danger-ghost" data-delete-task="${task.id}"${
           busyNow ? " disabled" : ""
         }>Delete</button>`;

    return `
      <div class="task-row planner-task${done ? " done" : ""}" data-task-row="${task.id}">
        <button type="button" class="planner-check" data-toggle-task="${task.id}" aria-pressed="${done}" aria-label="Mark ${escapeHtml(
      task.title
    )} as ${done ? "pending" : "completed"}"${busyNow ? " disabled" : ""}>
          <span class="box" aria-hidden="true">${done ? "✓" : ""}</span>
        </button>
        <span class="task-text">
          <span class="planner-task-title">${escapeHtml(task.title)}</span>
          ${meta.length ? `<small class="task-meta">${meta.join("")}</small>` : ""}
        </span>
        <span class="planner-task-actions">${actions}</span>
      </div>`;
  };

  const renderTasks = () => {
    if (loading) {
      taskList.innerHTML = `<div class="goal-loading">Loading your week…</div>`;
      return;
    }

    if (loadError) {
      taskList.innerHTML = `<div class="goal-error">Couldn't load your planner: ${escapeHtml(
        loadError
      )}</div>`;
      return;
    }

    const dayTasks = sortTasks(
      weekTasks.filter((task) => task.scheduled_date === selectedDate)
    );
    const visible =
      filter === "all"
        ? dayTasks
        : filter === "pending"
        ? dayTasks.filter((task) => !isCompleted(task))
        : dayTasks.filter(isCompleted);

    if (visible.length === 0) {
      if (dayTasks.length === 0) {
        taskList.innerHTML = `<div class="goal-empty"><p>No tasks for this day yet.</p><button type="button" class="go" data-focus-form="1">+ Add a task</button></div>`;
      } else {
        taskList.innerHTML = `<div class="goal-empty"><p>${
          filter === "pending" ? "No pending tasks for this day." : "No completed tasks for this day."
        }</p></div>`;
      }
      return;
    }

    taskList.innerHTML = visible.map(renderTaskRow).join("");
  };

  const renderAll = () => {
    renderWeek();
    renderHeader();
    renderStats();
    renderTasks();
    updateFormDate();
  };

  const loadWeek = async () => {
    const seq = ++loadSeq;
    loading = true;
    loadError = null;
    weekTasks = [];
    renderAll();

    const weekStartDate = toLocalDateString(weekStart);
    const weekEndDate = toLocalDateString(addDays(weekStart, 6));

    try {
      const { data, error } = await supabase
        .from("study_tasks")
        .select(
          "id, title, description, status, scheduled_date, priority, estimated_minutes, created_at, updated_at"
        )
        .eq("user_id", userId)
        .gte("scheduled_date", weekStartDate)
        .lte("scheduled_date", weekEndDate)
        .order("created_at", { ascending: true });

      if (seq !== loadSeq) return;

      if (error) {
        loadError = error.message;
        toast(`Couldn't load your planner: ${escapeHtml(error.message)}`, "⚠️");
        return;
      }

      weekTasks = (data ?? []) as StudyTask[];
    } catch (err) {
      if (seq !== loadSeq) return;
      loadError = errorMessage(err);
      toast(`Couldn't load your planner: ${escapeHtml(loadError)}`, "⚠️");
    } finally {
      if (seq === loadSeq) {
        loading = false;
        renderAll();
      }
    }
  };

  const startEdit = (task: StudyTask) => {
    if (saving) return;
    editingId = task.id;
    titleInput.value = task.title;
    descInput.value = task.description ?? "";
    minutesInput.value =
      task.estimated_minutes != null ? String(task.estimated_minutes) : "";
    const normalizedPriority = task.priority?.toLowerCase() ?? "";
    prioritySelect.value = isPriority(normalizedPriority)
      ? normalizedPriority
      : PRIORITY_MEDIUM;
    formTitleEl.textContent = "Edit task";
    addBtn.textContent = "Save changes";
    cancelBtn.hidden = false;
    formError.textContent = "";
    pendingDeleteId = null;
    renderTasks();
    titleInput.focus();
  };

  const toggleTask = async (taskId: string) => {
    if (saving || busy.has(taskId)) return;
    const task = weekTasks.find((item) => item.id === taskId);
    if (!task) return;

    const nextStatus = isCompleted(task) ? STATUS_PENDING : STATUS_COMPLETED;
    busy.add(taskId);
    renderTasks();

    try {
      const { data, error } = await supabase
        .from("study_tasks")
        .update({ status: nextStatus })
        .eq("id", taskId)
        .eq("user_id", userId)
        .select("id");

      if (error) {
        toast(`Couldn't update task: ${escapeHtml(error.message)}`, "⚠️");
        return;
      }
      if (!data || data.length === 0) {
        toast("Task could not be updated. It may have been removed or is not yours.", "⚠️");
        return;
      }

      task.status = nextStatus;
      toast(
        nextStatus === STATUS_COMPLETED ? "Task completed ✅" : "Task reopened",
        nextStatus === STATUS_COMPLETED ? "✅" : "↩️"
      );
    } catch (err) {
      toast(`Couldn't update task: ${escapeHtml(errorMessage(err))}`, "⚠️");
    } finally {
      busy.delete(taskId);
      renderAll();
    }
  };

  const deleteTask = async (taskId: string) => {
    if (saving || busy.has(taskId)) return;
    busy.add(taskId);
    renderTasks();

    try {
      const { data, error } = await supabase
        .from("study_tasks")
        .delete()
        .eq("id", taskId)
        .eq("user_id", userId)
        .select("id");

      if (error) {
        toast(`Couldn't delete task: ${escapeHtml(error.message)}`, "⚠️");
        return;
      }
      if (!data || data.length === 0) {
        toast("Task could not be deleted. It may have been removed or is not yours.", "⚠️");
        return;
      }

      weekTasks = weekTasks.filter((task) => task.id !== taskId);
      if (editingId === taskId) resetForm();
      pendingDeleteId = null;
      toast("Task deleted", "🗑️");
    } catch (err) {
      toast(`Couldn't delete task: ${escapeHtml(errorMessage(err))}`, "⚠️");
    } finally {
      busy.delete(taskId);
      renderAll();
    }
  };

  const shiftWeek = async (direction: number) => {
    weekStart = addDays(weekStart, direction * 7);
    selectedDate = toLocalDateString(addDays(parseLocalDate(selectedDate), direction * 7));
    resetForm();
    pendingDeleteId = null;
    await loadWeek();
  };

  const goToday = async () => {
    selectedDate = todayLocalDate();
    weekStart = startOfWeek(parseLocalDate(selectedDate));
    resetForm();
    pendingDeleteId = null;
    await loadWeek();
  };

  prevBtn.addEventListener("click", () => {
    void shiftWeek(-1);
  });

  nextBtn.addEventListener("click", () => {
    void shiftWeek(1);
  });

  todayBtn.addEventListener("click", () => {
    void goToday();
  });

  weekEl.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-date]");
    const date = target?.dataset.date;
    if (!date) return;
    selectedDate = date;
    resetForm();
    pendingDeleteId = null;
    renderAll();
  });

  document.querySelectorAll<HTMLButtonElement>(".planner-filter").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.filter;
      if (value !== "all" && value !== "pending" && value !== "completed") return;
      filter = value;
      pendingDeleteId = null;
      document.querySelectorAll<HTMLButtonElement>(".planner-filter").forEach((item) => {
        const isActive = item === button;
        item.classList.toggle("active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
      renderTasks();
    });
  });

  cancelBtn.addEventListener("click", () => {
    resetForm();
  });

  taskList.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;

    if (target.closest<HTMLElement>("[data-focus-form]")) {
      titleInput.focus();
      return;
    }

    const toggle = target.closest<HTMLElement>("[data-toggle-task]");
    if (toggle?.dataset.toggleTask) {
      void toggleTask(toggle.dataset.toggleTask);
      return;
    }

    const edit = target.closest<HTMLElement>("[data-edit-task]");
    if (edit?.dataset.editTask) {
      const task = weekTasks.find((item) => item.id === edit.dataset.editTask);
      if (task) startEdit(task);
      return;
    }

    const remove = target.closest<HTMLElement>("[data-delete-task]");
    if (remove?.dataset.deleteTask) {
      pendingDeleteId = remove.dataset.deleteTask;
      renderTasks();
      return;
    }

    const confirm = target.closest<HTMLElement>("[data-confirm-delete]");
    if (confirm?.dataset.confirmDelete) {
      void deleteTask(confirm.dataset.confirmDelete);
      return;
    }

    const cancel = target.closest<HTMLElement>("[data-cancel-delete]");
    if (cancel?.dataset.cancelDelete) {
      pendingDeleteId = null;
      renderTasks();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saving) return;

    formError.textContent = "";
    const title = titleInput.value.trim();
    if (!title) {
      formError.textContent = "Please enter a task title.";
      titleInput.focus();
      return;
    }

    const rawMinutes = minutesInput.value.trim();
    let estimatedMinutes: number | null = null;
    if (rawMinutes !== "") {
      const parsed = Number(rawMinutes);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 1440) {
        formError.textContent = "Estimated minutes must be between 1 and 1440.";
        minutesInput.focus();
        return;
      }
      estimatedMinutes = Math.floor(parsed);
    }

    const description = descInput.value.trim() || null;
    const priorityValue = prioritySelect.value;
    const priority = isPriority(priorityValue) ? priorityValue : PRIORITY_MEDIUM;
    const taskId = editingId;
    const scheduledDate = selectedDate;

    saving = true;
    addBtn.disabled = true;
    cancelBtn.disabled = true;
    addBtn.textContent = taskId ? "Saving…" : "Adding…";

    try {
      if (taskId) {
        const { data, error } = await supabase
          .from("study_tasks")
          .update({
            title,
            description,
            estimated_minutes: estimatedMinutes,
            priority,
          })
          .eq("id", taskId)
          .eq("user_id", userId)
          .select("id");

        if (error) {
          formError.textContent = error.message;
          toast(`Couldn't save task: ${escapeHtml(error.message)}`, "⚠️");
          return;
        }
        if (!data || data.length === 0) {
          const message = "Task could not be saved. It may have been removed or is not yours.";
          formError.textContent = message;
          toast(message, "⚠️");
          return;
        }
        toast("Task updated ✅", "✅");
      } else {
        const { data, error } = await supabase
          .from("study_tasks")
          .insert({
            user_id: userId,
            title,
            description,
            estimated_minutes: estimatedMinutes,
            status: STATUS_PENDING,
            scheduled_date: scheduledDate,
            priority,
          })
          .select("id");

        if (error) {
          formError.textContent = error.message;
          toast(`Couldn't add task: ${escapeHtml(error.message)}`, "⚠️");
          return;
        }
        if (!data || data.length === 0) {
          const message = "Task could not be created.";
          formError.textContent = message;
          toast(message, "⚠️");
          return;
        }
        toast("Task added to your planner 🎯", "🎯");
      }

      resetForm();
      await loadWeek();
    } catch (err) {
      const message = `Couldn't save task: ${errorMessage(err)}`;
      formError.textContent = message;
      toast(escapeHtml(message), "⚠️");
    } finally {
      saving = false;
      addBtn.disabled = false;
      cancelBtn.disabled = false;
      addBtn.textContent = editingId ? "Save changes" : "+ Add task";
    }
  });

  resetForm();
  renderAll();
  await loadWeek();
}
