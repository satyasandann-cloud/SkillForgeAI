import { supabase } from "../supabase";

export function builder(root: HTMLElement, user?: string) {
  const fields = [
    "Full name",
    "Contact",
    "Summary",
    "Education",
    "Experience",
    "Projects",
    "Skills",
  ];
  const hints = [
    "Your name",
    "Email · Phone · Portfolio",
    "Two lines about your strengths",
    "Degree, college and graduation year",
    "Role, dates and measurable outcomes",
    "Project name, tools and impact",
    "Languages, frameworks and tools",
  ];
  root.innerHTML = `<small>03 / DOCUMENT STUDIO</small><h1>Resume <span>builder</span></h1>
    <p>Preview each change as you type. Leave unused sections blank. Choose Save as PDF in the print dialog.</p>
    <div class="studio-grid draft"><section><label>Layout<select><option value="modern">Modern</option><option value="classic">Classic</option><option value="minimal">Minimal</option></select></label>
    ${fields.map((f, i) => "<label>" + f + (i < 2 ? '<input maxlength="160"' : '<textarea rows="3" maxlength="2400"') + ' placeholder="' + hints[i] + '">' + (i < 2 ? "" : "</textarea>") + "</label>").join("")}
    <button class="btn-primary" id="print">Print / PDF</button>
    ${user ? '<button class="btn-outline" id="save">Save to account</button><p role="status"></p>' : '<p>Guest drafts disappear on reload. <a href="/login">Sign in</a> before editing to save to your account.</p>'}
    </section><article id="paper"></article></div>`;
  const controls = [
    ...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      "input,textarea",
    ),
  ];
  const layout = root.querySelector("select")!;
  const paper = root.querySelector<HTMLElement>("#paper")!;
  function preview() {
    paper.className = layout.value;
    paper.innerHTML = "<h2></h2><p></p>";
    paper.querySelector("h2")!.textContent =
      controls[0].value.trim() || "Your name";
    paper.querySelector("p")!.textContent = controls[1].value.trim();
    controls.slice(2).forEach((field, i) => {
      if (!field.value.trim()) return;
      const heading = document.createElement("h3"),
        copy = document.createElement("p");
      heading.textContent = fields[i + 2];
      copy.textContent = field.value.trim();
      paper.append(heading, copy);
    });
  }
  const status = root.querySelector<HTMLElement>("[role=status]");
  let dirty = false;
  root.oninput = () => {
    dirty = true;
    preview();
    if (status) status.textContent = "Unsaved changes";
  };
  preview();
  root.querySelector<HTMLButtonElement>("#print")!.onclick = () =>
    window.print();
  if (!user || !status) return;
  const save = root.querySelector<HTMLButtonElement>("#save")!;
  const title = "SkillForge • Working draft";
  let id: string | undefined;
  save.disabled = true;
  status.textContent = "Loading your draft…";
  supabase
    .from("resumes")
    .select("id,data,template")
    .eq("user_id", user)
    .eq("title", title)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
    .then(({ data, error }) => {
      if (error) {
        status.textContent =
          "Couldn’t load the saved draft. Reload before saving.";
        return;
      }
      id = data?.id;
      if (data && dirty) {
        status.textContent =
          "An existing draft was found. Reload to view it before editing.";
        return;
      }
      if (data && Array.isArray(data.data?.fields)) {
        controls.forEach((el, i) => (el.value = data.data.fields[i] || ""));
        layout.value = data.template;
        preview();
      }
      status.textContent = data
        ? "Saved draft loaded."
        : "Ready to save a new draft.";
      save.disabled = false;
    });
  save.onclick = async () => {
    save.disabled = true;
    dirty = false;
    const patch = {
      title,
      template: layout.value,
      data: { fields: controls.map((c) => c.value) },
    };
    const table = supabase.from("resumes");
    const query = id
      ? table.update(patch).eq("id", id).eq("user_id", user)
      : table.insert({ ...patch, user_id: user });
    const { data, error } = await query.select("id").single();
    if (data) id = data.id;
    status.textContent = error
      ? "Save failed. Your text is still here."
      : dirty
        ? "Unsaved changes"
        : "Saved to your account.";
    save.disabled = false;
  };
}
