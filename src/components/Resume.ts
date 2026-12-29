import { supabase } from "../supabase";
const checks = [
  [/\S+@\S+\.\w+/, "Contact email", "Include a professional email address."],
  [
    /\b(education|degree|university|college)\b/i,
    "Education",
    "List your degree, institution and graduation year.",
  ],
  [
    /\b(skills|technologies|technical stack)\b/i,
    "Skills",
    "Group your skills by language, framework and tool.",
  ],
  [
    /\b(projects?|experience|internships?)\b/i,
    "Practical work",
    "Add a project or internship and describe your contribution.",
  ],
  [
    /\b(built|created|implemented|designed|developed|led|reduced|automated|improved|deployed|optimized)\b/i,
    "Action verbs",
    "Start a bullet with a verb such as Built or Improved.",
  ],
  [
    /\d+(?:\.\d+)?\s*(?:%|x\b|users\b|ms\b|hours\b|requests\b)/i,
    "Measurable results",
    "Where accurate, include a percentage, time saved or user count.",
  ],
] as const;

export function analyze(resume: string, job: string) {
  const results = checks.map(([pattern, label, tip]) => ({
    label,
    tip,
    pass: pattern.test(resume),
  }));
  const terms = (text: string) =>
    new Set(text.toLowerCase().match(/[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+\+|#)?/g));
  const known = terms(resume);
  const ignore = new Set(
    "with from have will must able your years experience work role skills this that team looking required preferred knowledge strong including using should about join candidate working ability good understanding responsibilities".split(
      " ",
    ),
  );
  const keywords = [...terms(job)].filter(
    (k) =>
      (k.length > 3 ||
        [
          "go",
          "c",
          "c#",
          "c++",
          "sql",
          "aws",
          "api",
          "git",
          "ai",
          "ml",
          "css",
          "js",
        ].includes(k)) &&
      !ignore.has(k),
  );
  return { results, keywords, missing: keywords.filter((k) => !known.has(k)) };
}

export function reviewPage() {
  return `<main class="review">
    <small>PLACEMENT PREP &nbsp; / &nbsp; RESUME ANALYZER</small>
    <h1>Check your <span>resume</span></h1>
    <p>Run six quick checks and compare keywords with a job description. Pasted text is checked locally. Optional files go to the SkillForge server.</p>
    <div class="review-grid">
      <form id="review-form">
        <details><summary>Review a PDF or text file</summary>
        <input type="file" accept=".txt,.pdf" aria-label="Resume file">
        <button type="button" class="btn-outline" id="upload">Upload for review</button>
        <p role="status"></p></details>
        <label>Resume text<textarea required maxlength="50000" rows="10" placeholder="Paste your resume here…"></textarea></label>
        <label>Job description (optional)<textarea maxlength="30000" rows="5" placeholder="Paste the role requirements…"></textarea></label>
        <button class="btn-primary">Analyze resume →</button> <button type="reset" class="btn-outline">Clear</button>
      </form>
      <section aria-live="polite" tabindex="-1" id="report"></section>
    </div>
  </main>`;
}

export function bindReview() {
  const form = document.querySelector<HTMLFormElement>("#review-form")!;
  const [resume, job] = form.querySelectorAll("textarea");
  const report = document.querySelector<HTMLElement>("#report")!;
  function preview() {
    report.innerHTML =
      "<small>REVIEW CHECKLIST</small><h2>What we look for</h2>" +
      checks.map(([, label]) => `<div>○ &nbsp; ${label}</div>`).join("") +
      "<p>These rule-based checks are a writing guide. They don’t predict hiring decisions.</p>";
  }
  preview();
  const upload = form.querySelector<HTMLButtonElement>("#upload")!;
  const file = form.querySelector<HTMLInputElement>("input")!;
  const status = form.querySelector<HTMLElement>("[role=status]")!;
  upload.onclick = async () => {
    const f = file.files?.[0];
    if (!f || !/[.](pdf|txt)$/i.test(f.name) || f.size > 2_000_000) {
      status.textContent = "Choose a .txt or .pdf file under 2 MB.";
      return;
    }
    const body = new FormData();
    body.append("file", f);
    upload.disabled = true;
    status.textContent = "Reviewing file…";
    const { data, error } = await supabase.functions.invoke("analyze-resume", {
      body,
    });
    upload.disabled = false;
    if (file.files?.[0] !== f) return;
    if (error || !data?.extracted_text?.trim()) {
      status.textContent =
        "Couldn’t read this file. Paste the text below instead.";
      return;
    }
    status.textContent =
      "Check the extracted sample before relying on feedback.";
    report.innerHTML = "<small>FILE REVIEW</small><h2>Suggested edits</h2>";
    for (const text of [
      ...data.suggestions,
      "Text sample · " + data.extracted_text.slice(0, 240),
    ]) {
      const p = document.createElement("p");
      p.textContent = text;
      report.append(p);
    }
    report.focus();
  };
  form.onreset = () => {
    status.textContent = "";
    preview();
  };
  form.oninput = () => {
    resume.setCustomValidity("");
    preview();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!resume.value.trim()) {
      resume.setCustomValidity("Paste your resume text first.");
      resume.reportValidity();
      return;
    }
    const { results, keywords, missing } = analyze(resume.value, job.value);
    report.innerHTML =
      `<small>RESUME REVIEW</small><h2>${results.filter((r) => r.pass).length} of 6 checks passed</h2>` +
      results
        .map(
          (r) =>
            `<div><span>${r.pass ? "✓" : "○"}</span> &nbsp;${r.label}${r.pass ? "" : "<p>" + r.tip + "</p>"}</div>`,
        )
        .join("");
    if (job.value.trim()) {
      const details = document.createElement("p");
      details.textContent = keywords.length
        ? `${keywords.length - missing.length} of ${keywords.length} job keywords matched. ` +
          (missing.length
            ? "Missing terms include " +
              missing.slice(0, 20).join(", ") +
              ". Add only those that reflect your experience."
            : "")
        : "Add more job requirements to compare keywords.";
      report.append(details);
    }
    report.focus();
  };
}
