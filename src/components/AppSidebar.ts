import { navigateTo } from "./Router";
import { handleLogout } from "./Navbar";

/* Inline stroke icons (lucide-style, ISC) — no emoji, no extra dependency. */
const svg = (inner: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

const I = {
  dashboard: svg(
    `<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>`,
  ),
  coach: svg(
    `<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>`,
  ),
  analyzer: svg(
    `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>`,
  ),
  interview: svg(
    `<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>`,
  ),
  builder: svg(
    `<path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>`,
  ),
  planner: svg(
    `<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>`,
  ),
  arena: svg(`<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>`),
  roadmaps: svg(
    `<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>`,
  ),
  profile: svg(
    `<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`,
  ),
  logout: svg(
    `<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>`,
  ),
};

export function AppSidebar(active = "dashboard"): string {
  const item = (id: string, icon: string, label: string, extra = "") =>
    `<button class="app-nav-item${active === id ? " active" : ""}" data-app-nav="${id}"${extra}>` +
    `<span class="app-nav-ico">${icon}</span><span>${label}</span></button>`;

  return `
  <aside class="app-sidebar" id="app-sidebar">
    <div class="app-brand" id="app-brand">
      <div class="brand-mark">S</div>
      <div class="brand-name">SkillForge AI<small>CAREER OS</small></div>
    </div>
    <nav class="app-nav">
      <p class="app-nav-label">Overview</p>
      ${item("dashboard", I.dashboard, "Dashboard")}
      <p class="app-nav-label">Tools</p>
      ${item("coach", I.coach, "AI Career Coach")}
      ${item("resume-analyzer", I.analyzer, "Resume Analyzer")}
      ${item("interview", I.interview, "Mock Interview")}
      ${item("resume-builder", I.builder, "Resume Builder")}
      ${item("planner", I.planner, "Study Planner")}
      ${item("arena", I.arena, "Coding Arena")}
      ${item("roadmaps", I.roadmaps, "AI Roadmaps")}
      ${item("tracker", I.planner, "Placement Tracker")}
      ${item("profile", I.profile, "Profile")}
    </nav>
    <div class="app-side-foot">
      <button class="app-nav-item app-logout" id="app-logout">
        <span class="app-nav-ico">${I.logout}</span><span>Logout</span>
      </button>
    </div>
  </aside>
  <div class="app-overlay" id="app-sidebar-overlay"></div>
  `;
}

export function AppTopbar(title = "Dashboard"): string {
  return `
  <div class="app-topbar">
    <button class="app-menu-btn" id="app-menu-btn" aria-label="Menu">☰</button>
    <div class="app-topbar-brand">
      <div class="brand-mark">S</div>
      <span>SkillForge AI</span>
    </div>
    <span class="app-topbar-title">${title}</span>
  </div>
  `;
}

function closeSidebar() {
  document.querySelector("#app-sidebar")?.classList.remove("open");
  document.querySelector("#app-sidebar-overlay")?.classList.remove("open");
}

export function appSidebarEvents() {
  document.querySelector("#app-menu-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    document.querySelector("#app-sidebar")?.classList.toggle("open");
    document.querySelector("#app-sidebar-overlay")?.classList.toggle("open");
  });

  document
    .querySelector("#app-sidebar-overlay")
    ?.addEventListener("click", closeSidebar);

  document.querySelector("#app-brand")?.addEventListener("click", () => {
    closeSidebar();
    if (window.location.pathname !== "/dashboard") navigateTo("/dashboard");
    else window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document
    .querySelector("#app-logout")
    ?.addEventListener("click", () => void handleLogout());

  document.querySelectorAll("[data-app-nav]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = (el as HTMLElement).dataset.appNav || "dashboard";
      document
        .querySelectorAll(".app-nav-item")
        .forEach((l) => l.classList.remove("active"));
      el.classList.add("active");
      closeSidebar();
      const path = "/" + target;
      if (window.location.pathname !== path) navigateTo(path);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}
