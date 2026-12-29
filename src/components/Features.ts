const cards = [
  [
    "roadmaps",
    "Choose a roadmap",
    "Four weekly milestones for frontend, backend, data or software engineering.",
  ],
  [
    "arena",
    "Coding Arena",
    "Write JavaScript and run it against examples and edge cases.",
  ],
  [
    "resume-builder",
    "Resume Builder",
    "Use a live preview and three printable layouts.",
  ],
  [
    "resume-analyzer",
    "Resume Analyzer",
    "Compare your resume with a job description and find missing terms.",
  ],
  [
    "interview",
    "Mock Interviews",
    "Practise technical and behavioural answers, then review your writing.",
  ],
  [
    "tracker",
    "Placement Tracker",
    "Move applications through five stages and keep deadlines visible.",
  ],
  [
    "planner",
    "Study Planner",
    "Schedule study tasks and check off your daily goals. Sign in required.",
  ],
  [
    "coach",
    "Career Coach",
    "Get help choosing a next step for your target role. Sign in required.",
  ],
];
export function Features() {
  return `<section class="features-sec" id="features"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">Practice tools</span><h2 class="h2">What do you want to <span class="grad">work on?</span></h2></div>
  <div class="toolcards">${cards.map(([path, name, desc], i) => `<a class="bento-card" href="/${path}"><small>0${i + 1} <span>↗</span></small><h3>${name}</h3><p>${desc}</p></a>`).join("")}</div>
  </div></section>`;
}
