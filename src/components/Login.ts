import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";

export function Login() {
  return `
  <section class="auth-page">
    <div class="auth-visual">
      <h2>Pick up where<br/>you left off.</h2>
      <p>Keep your study goals, resume and interview scores together.</p>
      <div class="auth-points">
        <div>01 <span><b>Plan</b> your next study session</span></div>
        <div>02 <span><b>Practise</b> an interview round</span></div>
        <div>03 <span><b>Save</b> your resume draft</span></div>
      </div>
    </div>
    <div class="auth-form-side">
      <form class="auth-card" novalidate>
        <span class="back-link" id="back-home">← Back to home</span>
        <h1>Welcome back 👋</h1>
        <p class="lede">Log in to continue your placement journey.</p>
        <div class="field" id="f-email">
          <label for="login-email">Email</label>
          <input type="email" id="login-email" placeholder="you@college.edu" autocomplete="email" />
          <div class="hint">Enter a valid email address.</div>
        </div>
        <div class="field" id="f-pass">
          <label for="login-password">Password</label>
          <div class="pass-wrap">
            <input type="password" id="login-password" placeholder="••••••••" autocomplete="current-password" />
            <button type="button" id="toggle-pass">Show</button>
          </div>
          <div class="hint">Password is required.</div>
        </div>
        <button class="btn-primary auth-btn" id="login-btn">Log in →</button>
        <p class="auth-forgot"><span id="forgot-password">Forgot password?</span></p>
        <div role="status" class="auth-msg" id="auth-msg"></div>
        <p class="auth-switch">Don't have an account? <span id="create-account">Create one</span></p>
      </form>
    </div>
  </section>`;
}

function showMsg(msg: string, kind: "error" | "ok") {
  const el = document.querySelector("#auth-msg");
  if (!el) return;
  el.className = `auth-msg show ${kind}`;
  el.textContent = msg;
}

export function loginEvents() {
  document
    .querySelector("#back-home")
    ?.addEventListener("click", () => navigateTo("/"));
  document
    .querySelector("#create-account")
    ?.addEventListener("click", () => navigateTo("/signup"));
  document
    .querySelector("#forgot-password")
    ?.addEventListener("click", () => navigateTo("/forgot-password"));
  const pass = document.querySelector<HTMLInputElement>("#login-password");
  document.querySelector("#toggle-pass")?.addEventListener("click", (e) => {
    const b = e.target as HTMLButtonElement;
    const show = pass!.type === "password";
    pass!.type = show ? "text" : "password";
    b.textContent = show ? "Hide" : "Show";
  });

  const btn = document.querySelector<HTMLButtonElement>("#login-btn");
  btn?.form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (btn.disabled) return;
    const email =
      document.querySelector<HTMLInputElement>("#login-email")?.value.trim() ||
      "";
    const password = pass?.value || "";
    document
      .querySelector("#f-email")
      ?.classList.toggle("invalid", !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
    document.querySelector("#f-pass")?.classList.toggle("invalid", !password);
    if (!email || !password || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      showMsg("Please enter a valid email and password.", "error");
      return;
    }
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>Logging you in...`;
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      showMsg(error.message, "error");
      btn.disabled = false;
      btn.textContent = "Log in →";
      return;
    }
    toast("Login successful — welcome back 🔥");
    // The auth listener handles the successful sign-in redirect.
  });
}
