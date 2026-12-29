const bank = [
  {
    title: "Sum the positives",
    topic: "Arrays",
    prompt:
      "Return the sum of all numbers greater than zero in the input array.",
    hint: "Start at zero and add a number only when it is positive.",
    cases: [
      [[2, -1, 5], 7],
      [[], 0],
      [[-4, -3], 0],
      [[0, 7, 2], 9],
    ],
  },
  {
    title: "First repeat",
    topic: "Sets",
    prompt:
      "Return the first number encountered twice when scanning left to right. Return null if there is no repeat.",
    hint: "Track the numbers you have seen in a Set.",
    cases: [
      [[1, 2, 2, 1], 2],
      [[3, 4], null],
      [[], null],
      [[0, 0], 0],
    ],
  },
  {
    title: "Mirror words",
    topic: "Strings",
    prompt:
      "Reverse the order of words in a sentence. Collapse repeated spaces and trim the result.",
    hint: "Split on whitespace, reverse the array, then join with a single space.",
    cases: [
      ["learn to code", "code to learn"],
      ["  hello   world ", "world hello"],
      ["", ""],
      ["one", "one"],
    ],
  },
  {
    title: "Best streak",
    topic: "Sliding window",
    prompt:
      "Return the length of the longest consecutive run of ones in a binary array.",
    hint: "Reset your running count at each zero. Keep the largest count seen.",
    cases: [
      [[1, 1, 0, 1], 2],
      [[0], 0],
      [[1, 1, 1], 3],
      [[], 0],
    ],
  },
  {
    title: "Balanced brackets",
    topic: "Stacks",
    prompt:
      "Return true if every opening parenthesis has a matching closing parenthesis in order. Input contains only ( and ).",
    hint: "Count open parentheses. A negative count means an unmatched closing one.",
    cases: [
      ["(())", true],
      [")(", false],
      ["(()", false],
      ["", true],
    ],
  },
];
export function arena(root: HTMLElement, key: string) {
  const solved = new Set<number>(JSON.parse(localStorage.getItem(key) || "[]"));
  root.innerHTML = `<small>02 / JAVASCRIPT LAB</small><h1>Coding <span>Arena</span></h1>
    <div class="studio-grid"><aside><small id="tally"></small><div id="problems"></div><p>Drafts and progress stay in this browser.</p></aside>
    <section id="bench"></section></div>`;
  const bench = root.querySelector<HTMLElement>("#bench")!;
  let worker: Worker | undefined;
  function open(i: number) {
    worker?.terminate();
    const task = bank[i];
    const draft = key + ":draft:" + i;
    function list() {
      root.querySelector("#tally")!.textContent =
        solved.size + " / " + bank.length + " SOLVED";
      root.querySelector("#problems")!.innerHTML = bank
        .map(
          (p, j) =>
            '<button class="' +
            (i === j ? "chosen" : "") +
            '">' +
            (solved.has(j) ? "✓ " : "0" + (j + 1) + "  ") +
            p.title +
            "</button>",
        )
        .join("");
      root
        .querySelectorAll<HTMLButtonElement>("#problems button")
        .forEach((b, j) => (b.onclick = () => open(j)));
    }
    list();
    bench.innerHTML = `<small>${task.topic} / JavaScript</small><h2>${task.title}</h2><p>${task.prompt}</p>
      <code>${JSON.stringify(task.cases[0][0])} → ${JSON.stringify(task.cases[0][1])}</code>
      <textarea aria-label="Solution" spellcheck="false" maxlength="12000" rows="10"></textarea>
      <button class="btn-primary">Run tests ▷</button><button class="btn-outline" id="restart-problem">Reset problem</button><details><summary>Show hint</summary><p>${task.hint}</p></details>
      <div role="status"></div>`;
    const field = bench.querySelector("textarea")!;
    field.value =
      localStorage.getItem(draft) ??
      "function solve(input) {\n  // Write your solution here\n  \n}";
    field.oninput = () => localStorage.setItem(draft, field.value);
    const run = bench.querySelector("button")!,
      out = bench.querySelector<HTMLElement>("[role=status]")!;
    bench.querySelector<HTMLButtonElement>("#restart-problem")!.onclick =
      () => {
        if (!confirm("Clear this draft and its solved status?")) return;
        solved.delete(i);
        localStorage.setItem(key, JSON.stringify([...solved]));
        localStorage.removeItem(draft);
        open(i);
      };
    run.onclick = () => {
      run.disabled = field.disabled = true;
      out.textContent = "Running four tests…";
      const job = (worker = new Worker(
        new URL("./runner.ts", import.meta.url),
        { type: "module" },
      ));
      const timer = setTimeout(
        () => finish("Time limit reached. Check your loops."),
        8000,
      );
      function finish(message: string) {
        job.terminate();
        clearTimeout(timer);
        if (job !== worker) return;
        out.textContent = message;
        run.disabled = field.disabled = false;
      }
      job.onerror = () => finish("Runner unavailable. Reload and retry.");
      job.onmessage = ({ data }) => {
        if (data.error) return finish(data.error);
        let pass = 0;
        const lines = task.cases.map(([input, expected], j) => {
          const ok = JSON.stringify(expected) === data.values[j];
          if (ok) pass++;
          return (
            (ok ? "✓ " : "× ") +
            JSON.stringify(input) +
            " → " +
            data.values[j] +
            (ok ? "" : " · expected " + JSON.stringify(expected))
          );
        });
        if (pass === task.cases.length) {
          solved.add(i);
          localStorage.setItem(key, JSON.stringify([...solved]));
          list();
        }
        finish(pass + " / " + lines.length + " passed\n" + lines.join("\n"));
      };
      job.postMessage({
        code: field.value,
        inputs: task.cases.map((c) => c[0]),
      });
    };
  }
  open(0);
}
