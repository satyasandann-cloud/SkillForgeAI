import { supabase } from "../supabase";
import { arena } from "./Arena";
import { builder } from "./Builder";
import "./workspace.css";

export const tools: Record<string, string> = {
  roadmaps: "Roadmaps",
  arena: "Coding Arena",
  "resume-builder": "Resume Builder",
  "resume-analyzer": "Resume Analyzer",
  interview: "Mock Interview",
  tracker: "Placement Tracker",
};
export function guestNav(active: string) {
  return (
    '<nav class="toolnav"><a href="/">◆ SkillForge AI</a>' +
    Object.entries(tools)
      .map(
        ([path, label]) =>
          '<a href="/' +
          path +
          '" ' +
          (path === active ? 'aria-current="page"' : "") +
          ">" +
          label +
          "</a>",
      )
      .join("") +
    '<a href="/login">Sign in →</a></nav>'
  );
}
export function workspace(page: string, user?: string) {
  const root = document.querySelector<HTMLElement>("#studio")!;
  const key = "skillforge:" + (user || "guest") + ":" + page;
  if (page === "arena") return arena(root, key);
  if (page === "resume-builder") return builder(root, user);
  if (page === "tracker") return tracker(root, key);
  roadmaps(root, key, user);
}
const tracks: Record<string, string[]> = {
  "Frontend developer": [
    "Build a responsive portfolio using semantic HTML and CSS grid.",
    "Connect a search field to an API and handle empty results.",
    "Build a typed component library with keyboard navigation.",
    "Test and publish a dashboard with loading and error states.",
  ],
  "Backend developer": [
    "Design a relational schema for a bookstore and write five queries.",
    "Build a paginated REST endpoint with input validation.",
    "Implement account permissions and test user isolation.",
    "Deploy the API and document latency under load.",
  ],
  "Data analyst": [
    "Clean a public CSV and document missing values.",
    "Use SQL joins and window functions to compare monthly trends.",
    "Build a dashboard showing three business metrics.",
    "Present a recommendation with limitations and next steps.",
  ],
  "Software engineer": [
    "Solve five array problems and explain their complexity.",
    "Implement a queue and a tree traversal with tests.",
    "Build a small service with caching and error handling.",
    "Run a mock interview and revise your project explanation.",
  ],
};
type Plan = { steps: string[]; done: boolean[]; generated?: boolean };
function roadmaps(root: HTMLElement, key: string, user?: string) {
  root.innerHTML = `<small>01 / LEARNING PATH</small><h1>Build your <span>roadmap</span></h1>
  <p>Pick a role and work through four weekly deliverables. Progress stays in this browser.</p>
  <div class="studio-grid"><aside><label>Target role<select>${Object.keys(
    tracks,
  )
    .map((r) => "<option>" + r + "</option>")
    .join("")}</select></label>
  <div class="dial"></div><p id="pace"></p><a href="/arena">Open coding practice →</a>
  <hr/>${user ? '<label>Focus for a new AI plan<input maxlength="160" placeholder="e.g. React and testing"></label><button class="btn-outline">Generate AI plan</button><p>Replaces this role’s plan after confirmation. Your role and focus go to Gemini.</p>' : '<a href="/login">Sign in for AI plans →</a>'}
  <p role="status"></p></aside><section id="timeline"></section></div>`;
  const select = root.querySelector("select")!;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const timeline = root.querySelector<HTMLElement>("#timeline")!;
  const saved = localStorage.getItem(key);
  if (saved && Object.hasOwn(tracks, saved)) select.value = saved;
  let plan: Plan;
  function render() {
    const n = plan.done.filter(Boolean).length;
    const dial = root.querySelector<HTMLElement>(".dial")!;
    dial.style.setProperty("--pct", n * 25 + "%");
    dial.textContent = n * 25 + "%";
    root.querySelector("#pace")!.textContent =
      n === 4
        ? "Path complete · Try a mock interview"
        : n + " of 4 weeks completed";
    timeline.innerHTML =
      "<small>" + (plan.generated ? "AI PLAN" : "GUIDED PLAN") + "</small>";
    plan.steps.forEach((step, i) => {
      const row = document.createElement("label");
      row.className = "milestone";
      row.innerHTML =
        '<input type="checkbox"><div><small>WEEK 0' +
        (i + 1) +
        "</small><p></p></div>";
      row.querySelector("p")!.textContent = step;
      const box = row.querySelector("input")!;
      box.checked = plan.done[i];
      box.onchange = () => {
        plan.done[i] = box.checked;
        save();
        render();
      };
      timeline.append(row);
    });
    const next = document.createElement("a");
    next.href = n === 4 ? "/interview" : "/planner";
    next.textContent =
      n === 4 ? "Start mock interview →" : "Open study planner →";
    timeline.append(next);
  }
  function save() {
    localStorage.setItem(key + ":" + select.value, JSON.stringify(plan));
  }
  function load() {
    localStorage.setItem(key, select.value);
    plan = JSON.parse(
      localStorage.getItem(key + ":" + select.value) || "null",
    ) || { steps: tracks[select.value], done: Array(4).fill(false) };
    status.textContent = "";
    render();
  }
  select.onchange = load;
  load();
  const generate = root.querySelector("button");
  if (generate)
    generate.onclick = async () => {
      if (
        (plan.generated || plan.done.some(Boolean)) &&
        !confirm("Replace this plan and reset these four milestones?")
      )
        return;
      generate.disabled = select.disabled = true;
      status.textContent = "Planning your four weeks…";
      try {
        const { data, error } = await supabase.functions.invoke(
          "career-coach",
          {
            body: {
              messages: [
                {
                  role: "user",
                  content:
                    "Return a JSON array of exactly four strings, one practical weekly deliverable each under 200 characters for " +
                    select.value +
                    ". Focus: " +
                    root.querySelector<HTMLInputElement>(
                      "input:not([type=checkbox])",
                    )?.value,
                },
              ],
            },
          },
        );
        if (error) throw error;
        const steps = JSON.parse(
          data.slice(data.indexOf("["), data.lastIndexOf("]") + 1),
        );
        if (
          !Array.isArray(steps) ||
          steps.length !== 4 ||
          !steps.every((s) => typeof s === "string" && s.trim())
        )
          throw Error();
        plan = { steps, done: Array(4).fill(false), generated: true };
        save();
        render();
        status.textContent = "New plan ready.";
      } catch {
        status.textContent =
          "Couldn’t generate a plan. Your existing path is unchanged.";
      } finally {
        generate.disabled = select.disabled = false;
      }
    };
}

type Job = { company: string; role: string; date: string; stage: string };
function tracker(root: HTMLElement, key: string) {
  const jobs: Job[] = JSON.parse(localStorage.getItem(key) || "[]");
  const stages = ["Applied", "Assessment", "Interview", "Offer", "Closed"];
  root.innerHTML = `<small>06 / APPLICATIONS</small><h1>Placement <span>tracker</span></h1>
  <p>Keep your next deadline in sight. Applications are saved in this browser.</p>
  <form class="jobform"><label>Company<input name="company" required pattern=".*\\S.*" maxlength="70"></label><label>Role<input name="role" required pattern=".*\\S.*" maxlength="90"></label><label>Next deadline<input type="date" name="date"></label><button class="btn-primary">Add application</button></form>
  <div id="board"></div>`;
  const board = root.querySelector("#board")!;
  const form = root.querySelector("form")!;
  function draw() {
    localStorage.setItem(key, JSON.stringify(jobs));
    board.replaceChildren();
    for (const stage of stages) {
      const column = document.createElement("section");
      const rows = jobs
        .filter((j) => j.stage === stage)
        .sort((a, b) => (a.date || "z").localeCompare(b.date || "z"));
      column.innerHTML =
        "<h3>" +
        stage +
        " <span>" +
        rows.length +
        "</span></h3>" +
        (rows.length ? "" : "<p>No applications</p>");
      for (const j of rows) {
        const card = document.createElement("article");
        card.innerHTML =
          '<b></b><p></p><label>Next deadline<input type="date"></label><label>Stage<select>' +
          stages.map((s) => "<option>" + s + "</option>").join("") +
          '</select></label><button class="remove">Remove</button>';
        card.querySelector("b")!.textContent = j.company;
        card.querySelector("p")!.textContent = j.role;
        const date = card.querySelector("input")!,
          stageSelect = card.querySelector("select")!;
        date.value = j.date;
        date.onchange = () => {
          j.date = date.value;
          draw();
        };
        stageSelect.value = j.stage;
        stageSelect.onchange = () => {
          j.stage = stageSelect.value;
          draw();
        };
        card.querySelector("button")!.onclick = () => {
          if (confirm("Remove this application?")) {
            jobs.splice(jobs.indexOf(j), 1);
            draw();
          }
        };
        column.append(card);
      }
      board.append(column);
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const fields = new FormData(form);
    const value = (k: string) => String(fields.get(k)).trim();
    if (!value("company") || !value("role")) return;
    jobs.push({
      company: value("company"),
      role: value("role"),
      date: value("date"),
      stage: stages[0],
    });
    form.reset();
    draw();
  };
  draw();
}
