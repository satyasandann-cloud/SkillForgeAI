import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";

export function Signup() {
  return `
  <section class="auth-page">
    <div class="auth-visual">
      <h2>Start your<br/>placement plan.</h2>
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
        <h1>Create your account</h1>
        <p class="lede">Use an email address you can verify.</p>
        <div class="field" id="f-name">
          <label for="signup-name">Full name</label>
          <input type="text" id="signup-name" placeholder="Aarav Sharma" autocomplete="name" />
          <div class="hint">Please enter your name.</div>
        </div>
        <div class="field" id="f-email">
          <label for="signup-email">Email</label>
          <input type="email" id="signup-email" placeholder="you@college.edu" autocomplete="email" />
          <div class="hint">Enter a valid email address.</div>
        </div>
        <div class="field" id="f-pass">
          <label for="signup-password">Password</label>
          <div class="pass-wrap">
            <input type="password" id="signup-password" placeholder="Min. 6 characters" autocomplete="new-password" />
            <button type="button" id="toggle-pass">Show</button>
          </div>
          <div class="hint">Password must be at least 6 characters.</div>
        </div>
        <button class="btn-primary auth-btn" id="signup-btn">Create free account →</button>
        <div role="status" class="auth-msg" id="auth-msg"></div>
        <p class="auth-switch">Already have an account? <span id="go-login">Log in</span></p>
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

export function signupEvents() {
  document
    .querySelector("#back-home")
    ?.addEventListener("click", () => navigateTo("/"));
  document
    .querySelector("#go-login")
    ?.addEventListener("click", () => navigateTo("/login"));
  const pass = document.querySelector<HTMLInputElement>("#signup-password");
  document.querySelector("#toggle-pass")?.addEventListener("click", (e) => {
    const b = e.target as HTMLButtonElement;
    const show = pass!.type === "password";
    pass!.type = show ? "text" : "password";
    b.textContent = show ? "Hide" : "Show";
  });

  const btn = document.querySelector<HTMLButtonElement>("#signup-btn");
  btn?.form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (btn.disabled) return;
    const name =
      document.querySelector<HTMLInputElement>("#signup-name")?.value.trim() ||
      "";
    const email =
      document.querySelector<HTMLInputElement>("#signup-email")?.value.trim() ||
      "";
    const password = pass?.value || "";
    const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
    document.querySelector("#f-name")?.classList.toggle("invalid", !name);
    document.querySelector("#f-email")?.classList.toggle("invalid", !emailOk);
    document
      .querySelector("#f-pass")
      ?.classList.toggle("invalid", password.length < 6);
    if (!name || !emailOk || password.length < 6) {
      showMsg("Please fix the highlighted fields.", "error");
      return;
    }
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>Forging your account...`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin + "/dashboard",
        data: {
          full_name: name,
        },
      },
    });
    if (error) {
      showMsg(error.message, "error");
      btn.disabled = false;
      btn.textContent = "Create free account →";
      return;
    }
    showMsg(
      "Account created! Please check your email to verify, then log in.",
      "ok",
    );
    toast("Account created — check your email 📧");
    btn.disabled = false;
    btn.textContent = "Create free account →";
    setTimeout(() => {
      if (location.pathname === "/signup") navigateTo("/login");
    }, 1800);
  });
}
