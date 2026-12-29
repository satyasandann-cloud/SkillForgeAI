import { supabase } from "../supabase";
const tracks = {
  Technical: [
    [
      "How would you find the first repeated value in an array?",
      "Scan from left to right. Check a set before inserting each value. Return the first match or report none. Discuss expected linear time and linear extra space.",
    ],
    [
      "When would you add an index to a database table?",
      "Describe a frequent selective query, inspect its query plan, and compare read speed against storage and write overhead.",
    ],
    [
      "How would you investigate a slow web page?",
      "Reproduce the delay, separate network time from rendering, isolate a bottleneck, then compare the same metric before and after the change.",
    ],
  ],
  Behavioural: [
    [
      "Tell me about a project that fell behind schedule.",
      "Explain what slipped, when you raised the risk, how you adjusted scope and what you delivered.",
    ],
    [
      "Describe a disagreement with a teammate.",
      "Describe both perspectives fairly, the evidence you used and what changed after the decision.",
    ],
    [
      "When did feedback change how you work?",
      "Quote the specific feedback, name a habit you changed and give an example of its impact.",
    ],
  ],
};

export function bindInterview(user?: string) {
  const root = document.querySelector<HTMLElement>("#interview")!;
  function choose() {
    root.innerHTML = `<small>PLACEMENT PREP / MOCK INTERVIEW</small>
      <h1>Choose your <span>round</span></h1>
      <p>Write three answers, then compare them with a review guide. Answers stay in this tab unless you request a server review.</p>
      <div class="review-grid">${Object.keys(tracks)
        .map(
          (name, i) => `<section>
        <small>0${i + 1} / 3 QUESTIONS</small><h2>${name}</h2>
        <p>${i ? "Practise explaining decisions, teamwork and feedback." : "Walk through algorithms, database design and debugging."}</p>
        <button class="btn-primary">Start ${name.toLowerCase()} →</button></section>`,
        )
        .join("")}</div>`;
    root
      .querySelectorAll("button")
      .forEach(
        (button, i) => (button.onclick = () => run(Object.values(tracks)[i])),
      );
  }
  function run(round: string[][]) {
    let sessionId: string | undefined;
    const answers = round.map(() => "");
    function question(i: number) {
      root.innerHTML = `<small>QUESTION 0${i + 1} / 03</small>
        <progress max="3" value="${i + 1}" aria-label="Question number"></progress>
        <form><h2><label for="response">${round[i][0]}</label></h2>
        <textarea id="response" maxlength="5000" rows="9" placeholder="Write your answer here…" required></textarea>
        <button type="button" class="btn-outline">Back</button>
        <button class="btn-primary">${i === 2 ? "Review answers" : "Next question"} →</button></form>`;
      const field = root.querySelector("textarea")!;
      field.value = answers[i];
      field.oninput = () => {
        answers[i] = field.value;
        field.setCustomValidity("");
      };
      field.focus();
      root.querySelector("button")!.onclick = () =>
        i ? question(i - 1) : choose();
      root.querySelector("form")!.onsubmit = (event) => {
        event.preventDefault();
        if (!field.value.trim()) {
          field.setCustomValidity("Enter your answer before continuing.");
          field.reportValidity();
          return;
        }
        if (i < 2) question(i + 1);
        else review();
      };
    }
    function review() {
      root.innerHTML = `<small>ROUND COMPLETE / 3 OF 3</small><h1>Review your <span>answers</span></h1>
        ${round
          .map(
            ([
              prompt,
              guide,
            ]) => `<article><h3>${prompt}</h3><p></p><small>POINTS TO COVER</small><p>${guide}</p>
        <button class="btn-outline">Revise answer</button></article>`,
          )
          .join("")}
        <button class="btn-primary">New round</button>
        <button class="btn-outline" id="score">Get writing feedback</button><p>Send answers to SkillForge for a rule-based writing check. This measures structure and detail, not technical accuracy.</p><p id="result" role="status"></p>`;
      root.querySelectorAll("article").forEach((article, i) => {
        article.querySelector("p")!.textContent = answers[i];
        article.querySelector("button")!.onclick = () => question(i);
      });
      root.querySelector<HTMLButtonElement>(".btn-primary")!.onclick = choose;
      const score = root.querySelector<HTMLButtonElement>("#score")!;
      const result = root.querySelector<HTMLElement>("#result")!;
      score.onclick = async () => {
        score.disabled = true;
        result.textContent = "Checking your answers…";
        const interview_type =
          round === tracks.Technical ? "technical" : "behavioral";
        const body = {
          action: "score",
          difficulty: "medium",
          interview_type,
          answers: answers.map((answer, i) => ({
            question: round[i][0],
            answer,
            duration_seconds: 0,
          })),
        };
        const { data, error } = await supabase.functions.invoke(
          "mock-interview",
          { body },
        );
        if (!result.isConnected) return;
        if (
          error ||
          !Array.isArray(data?.per_question) ||
          data.per_question.length !== answers.length ||
          !data.per_question.every((item: { score: number }) =>
            Number.isFinite(item?.score),
          )
        ) {
          result.textContent =
            "Feedback unavailable. Your answers are still here.";
          score.disabled = false;
          return;
        }
        root.querySelectorAll("article").forEach((article, i) => {
          const line = document.createElement("p");
          line.textContent =
            "Writing feedback · " + data.per_question[i].feedback;
          article.append(line);
        });
        const scoreValue = Math.round(
          data.per_question.reduce(
            (sum: number, q: { score: number }) => sum + q.score,
            0,
          ) / answers.length,
        );
        result.textContent =
          "Writing score " +
          scoreValue +
          "/100 · Average across three answers.";
        if (user) {
          const save = document.createElement("button");
          save.className = "btn-outline";
          save.textContent = sessionId
            ? "Update saved score"
            : "Save score to dashboard";
          result.after(save);
          save.onclick = async () => {
            save.disabled = true;
            const row = {
              user_id: user,
              interview_type,
              difficulty: "medium",
              overall_score: scoreValue,
              feedback: "Written practice · average of three responses",
            };
            const table = supabase.from("mock_interview_sessions");
            const query = sessionId
              ? table.update(row).eq("id", sessionId).eq("user_id", user)
              : table.insert(row);
            const saved = await query.select("id").single();
            if (saved.error) {
              save.disabled = false;
              save.textContent = "Save failed · Retry";
              return;
            }
            sessionId = saved.data.id;
            save.textContent = "Saved ✓";
          };
        }
      };
      window.scrollTo(0, 0);
    }
    question(0);
  }
  choose();
}
