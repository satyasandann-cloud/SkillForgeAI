import { tools, guestNav, workspace } from "./components/Workspace";
import { bindInterview } from "./components/Interview";
import { reviewPage, bindReview } from "./components/Resume";
import "./style.css";
import { supabase } from "./supabase";
import { navigateTo } from "./components/Router";
import { Dashboard, dashboardEvents } from "./components/Dashboard";
import { Planner, plannerEvents } from "./components/Planner";
import { CareerCoach, careerCoachEvents } from "./components/CareerCoach";
import { Profile, profileEvents } from "./components/Profile";
import { Navbar, navbarEvents } from "./components/Navbar";
import {
  AppSidebar,
  AppTopbar,
  appSidebarEvents,
} from "./components/AppSidebar";
import { Hero } from "./components/Hero";
import { About } from "./components/About";
import { Features } from "./components/Features";
import { Statistics, statisticsEvents } from "./components/Statistics";
import { Footer } from "./components/Footer";
import { Login, loginEvents } from "./components/Login";
import { Signup, signupEvents } from "./components/Signup";
import { initMotion } from "./components/motion";

import {
  ForgotPassword,
  forgotPasswordEvents,
} from "./components/ForgotPassword";

import {
  UpdatePassword,
  updatePasswordEvents,
} from "./components/UpdatePassword";

function renderPage() {
  void renderRoute();
}

async function renderRoute() {
  const path = window.location.pathname;
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) return;

  if (path === "/login") {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      navigateTo("/dashboard");
      return;
    }
    app.innerHTML = Login();
    loginEvents();
    initMotion();
    return;
  }

  if (path === "/signup") {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      navigateTo("/dashboard");
      return;
    }
    app.innerHTML = Signup();
    signupEvents();
    initMotion();
    return;
  }

  if (path === "/forgot-password") {
    app.innerHTML = ForgotPassword();
    forgotPasswordEvents();
    initMotion();
    return;
  }

  if (path === "/update-password") {
    app.innerHTML = UpdatePassword();
    updatePasswordEvents();
    return;
  }

  if (path === "/dashboard") {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      navigateTo("/login");
      return;
    }
    app.innerHTML = `<div class="app-shell">${AppSidebar("dashboard")}<div class="app-main">${AppTopbar("Dashboard")}${Dashboard()}${Footer()}</div></div>`;
    appSidebarEvents();

    await dashboardEvents();
    initMotion();
    return;
  }

  const page = path.slice(1);
  if (Object.hasOwn(tools, page)) {
    const { data } = await supabase.auth.getSession();
    if (location.pathname !== path) return;
    const content =
      page === "interview"
        ? '<main class="review" id="interview"></main>'
        : page === "resume-analyzer"
          ? reviewPage()
          : '<main class="review" id="studio"></main>';
    app.innerHTML = data.session
      ? '<div class="app-shell">' +
        AppSidebar(page) +
        '<div class="app-main">' +
        AppTopbar(tools[page]) +
        content +
        "</div></div>"
      : '<div class="review-guest">' + guestNav(page) + content + "</div>";
    if (data.session) appSidebarEvents();
    if (page === "interview") bindInterview(data.session?.user.id);
    else if (page === "resume-analyzer") bindReview();
    else workspace(page, data.session?.user.id);
    window.scrollTo(0, 0);
    return;
  }

  if (path === "/coach") {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      navigateTo("/login");
      return;
    }
    app.innerHTML = `<div class="app-shell">${AppSidebar("coach")}<div class="app-main">${AppTopbar("AI Career Coach")}${CareerCoach()}${Footer()}</div></div>`;
    appSidebarEvents();

    await careerCoachEvents();
    initMotion();
    return;
  }

  if (path === "/profile") {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      navigateTo("/login");
      return;
    }
    app.innerHTML = `<div class="app-shell">${AppSidebar("profile")}<div class="app-main">${AppTopbar("Profile")}${Profile()}${Footer()}</div></div>`;
    appSidebarEvents();

    await profileEvents();
    initMotion();
    return;
  }

  if (path === "/planner") {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      navigateTo("/login");
      return;
    }
    app.innerHTML = `<div class="app-shell">${AppSidebar("planner")}<div class="app-main">${AppTopbar("Study Planner")}${Planner()}${Footer()}</div></div>`;
    appSidebarEvents();

    await plannerEvents();
    initMotion();
    return;
  }

  if (path === "/") {
    const { data } = await supabase.auth.getSession();
    app.innerHTML = `${Navbar(data.session)}${Hero()}${About()}${Features()}${Statistics()}${Footer()}`;
    navbarEvents();

    statisticsEvents();

    initMotion();
    return;
  }

  history.replaceState({}, "", "/");
  renderPage();
}

let authListenerStarted = false;

function startGlobalAuthListener() {
  if (authListenerStarted) return;
  authListenerStarted = true;
  supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
    const path = window.location.pathname;
    if (event === "SIGNED_IN") {
      if (path === "/login" || path === "/signup") {
        navigateTo("/dashboard");
      }
      // Intentionally no renderPage() on "/" or "/dashboard":
      // Supabase emits SIGNED_IN on tab visibility recovery,
      // and re-rendering here makes the site appear to reload.
    } else {
      if (
        Object.hasOwn(tools, path.slice(1)) ||
        path === "/dashboard" ||
        path === "/coach" ||
        path === "/profile" ||
        path === "/planner" ||
        path === "/interview" ||
        path === "/resume-analyzer"
      ) {
        navigateTo("/");
      } else if (path === "/") {
        renderPage();
      }
    }
  });
}

startGlobalAuthListener();
renderPage();
window.addEventListener("popstate", renderPage);
