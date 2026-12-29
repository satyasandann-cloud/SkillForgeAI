import { navigateTo } from "./Router";
import { supabase } from "../supabase";
import { toast } from "./toast";
import type { Session } from "@supabase/supabase-js";

export function Navbar(session: Session | null) {
  const isAuthed = !!session;
  return `
  <nav class="navbar" id="navbar">
    <div class="brand" id="brand-home">
      <div class="brand-mark">S</div>
      <div class="brand-name">SkillForge AI<small>CAREER OS</small></div>
    </div>
    <ul class="nav-links">
      <li data-nav="home" class="active">Home</li>
      <li data-nav="features">Tools</li>
      <li data-nav="about">How it works</li>
      <li data-nav="impact">Account</li>
      <li data-nav="dashboard">Dashboard</li>
    </ul>
    <div class="nav-cta">
      ${isAuthed ? "" : `<button class="btn-ghost" id="nav-login">Log in</button>`}
      ${isAuthed ? "" : `<button class="btn-primary" id="join-btn">Get Started →</button>`}
      ${isAuthed ? `<button class="btn-ghost" id="nav-logout">Logout</button>` : ""}
      <button class="hamburger" id="hamburger" aria-label="Menu">☰</button>
    </div>
  </nav>
  <div class="mobile-menu" id="mobile-menu">
    <button data-nav="home">Home</button>
    <button data-nav="features">Tools</button>
    <button data-nav="about">How it works</button>
    <button data-nav="impact">Account</button>
    <button data-nav="dashboard">Dashboard</button>
    ${isAuthed ? "" : '<button data-nav="signup">Create account</button>'}
    ${isAuthed ? `<button data-nav="logout">Logout</button>` : `<button data-nav="login">Log in →</button>`}
  </div>
  `;
}

function go(target: string) {
  if (target === "signup") return navigateTo("/signup");
  if (target === "dashboard") return navigateTo("/dashboard");
  if (target === "login") return navigateTo("/login");
  if (target === "home") {
    if (window.location.pathname !== "/") return navigateTo("/");
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const map: Record<string, string> = {
    features: "#features",
    about: "#about",
    impact: "#impact",
  };
  const sel = map[target];
  if (window.location.pathname !== "/") {
    navigateTo("/");
    setTimeout(
      () => document.querySelector(sel)?.scrollIntoView({ behavior: "smooth" }),
      120,
    );
    return;
  }
  document.querySelector(sel)?.scrollIntoView({ behavior: "smooth" });
}

export async function handleLogout() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    toast(error.message || "Failed to log out. Please try again.", "⚠️");
    return;
  }
  navigateTo("/");
}

let menuListener: AbortController | undefined;
export function navbarEvents() {
  menuListener?.abort();
  menuListener = new AbortController();
  document
    .querySelector("#join-btn")
    ?.addEventListener("click", () => navigateTo("/signup"));
  document
    .querySelector("#nav-login")
    ?.addEventListener("click", () => navigateTo("/login"));
  document
    .querySelector("#nav-logout")
    ?.addEventListener("click", () => void handleLogout());
  document
    .querySelector("#brand-home")
    ?.addEventListener("click", () => go("home"));

  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = (el as HTMLElement).dataset.nav || "home";
      if (target === "logout") {
        document.querySelector("#mobile-menu")?.classList.remove("open");
        void handleLogout();
        return;
      }
      document
        .querySelectorAll(".nav-links li")
        .forEach((l) => l.classList.remove("active"));
      const li = document.querySelector(`.nav-links li[data-nav="${target}"]`);
      li?.classList.add("active");
      document.querySelector("#mobile-menu")?.classList.remove("open");
      go(target);
    });
  });

  document.querySelector("#hamburger")?.addEventListener("click", (e) => {
    e.stopPropagation();
    document.querySelector("#mobile-menu")?.classList.toggle("open");
  });
  document.addEventListener(
    "click",
    (e) => {
      const m = document.querySelector("#mobile-menu");
      const h = document.querySelector("#hamburger");
      if (
        m?.classList.contains("open") &&
        !m.contains(e.target as Node) &&
        e.target !== h
      ) {
        m.classList.remove("open");
      }
    },
    { signal: menuListener.signal },
  );
}
