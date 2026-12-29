import { supabase } from "../supabase";
import { navigateTo } from "./Router";
import { toast } from "./toast";
import type { User } from "@supabase/supabase-js";

/*
 * Columns mirror supabase/migrations/20260923120000_create_profiles.sql:
 *   id, full_name, email, college, course, year, created_at, updated_at.
 * All profile fields are nullable text — no NOT NULL constraints invented here.
 */
type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  college: string | null;
  course: string | null;
  year: string | null;
};

/* The only year values the UI writes. The DB column stays plain text. */
const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

export function Profile() {
  return `
  <section class="dash profile-page">
    <div class="wrap">
      <div class="dash-top rv in">
        <div>
          <span class="eyebrow"><span class="dot"></span>Your profile</span>
          <h1>Profile</h1>
          <p>Update your name and academic details here.</p>
        </div>
      </div>

      <div class="profile-grid stagger">
        <div class="dcard">
          <div class="profile-identity">
            <div class="profile-avatar" id="profile-avatar">?</div>
            <div class="profile-identity-text">
              <h2 id="profile-display-name">Loading…</h2>
              <p id="profile-display-email"></p>
            </div>
          </div>
          <p class="profile-note">Signed in with this email. It can't be changed here.</p>
        </div>

        <div class="dcard">
          <h3>Edit profile</h3>
          <p>Only your own profile row can be updated.</p>
          <form id="profile-form" class="profile-form">
            <div class="auth-msg" id="profile-form-msg"></div>
            <div class="field">
              <label for="profile-name">Full name</label>
              <input type="text" id="profile-name" placeholder="Your full name" maxlength="120" autocomplete="name" />
            </div>
            <div class="field">
              <label for="profile-email">Email (read-only)</label>
              <input type="email" id="profile-email" disabled autocomplete="email" />
            </div>
            <div class="goal-form-row">
              <div class="field" style="flex:1;min-width:0;margin-bottom:0">
                <label for="profile-college">College</label>
                <input type="text" id="profile-college" placeholder="Your college" maxlength="160" autocomplete="off" />
              </div>
              <div class="field" style="flex:1;min-width:0;margin-bottom:0">
                <label for="profile-course">Course</label>
                <input type="text" id="profile-course" placeholder="e.g. B.Tech CSE" maxlength="120" autocomplete="off" />
              </div>
            </div>
            <div class="field">
              <label for="profile-year">Academic year</label>
              <select id="profile-year">
                <option value="">Not specified</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
            </div>
            <button type="submit" class="go" id="profile-save-btn" disabled>Save Changes</button>
          </form>
        </div>
      </div>
    </div>
  </section>`;
}

function showProfileMsg(msg: string, kind: "error" | "ok") {
  const el = document.querySelector("#profile-form-msg");
  if (!el) return;
  el.className = `auth-msg show ${kind}`;
  el.textContent = msg;
}

export async function profileEvents() {
  let user: User | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    user = data.user;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Could not verify your session.";
    showProfileMsg(
      `Couldn't verify your session: ${msg} Please log in again.`,
      "error",
    );
    navigateTo("/login");
    return;
  }
  // Route guard in main.ts already redirects signed-out users; never fail silently here.
  if (!user) {
    showProfileMsg("Your session expired. Redirecting to login…", "error");
    navigateTo("/login");
    return;
  }

  const nameInput = document.querySelector<HTMLInputElement>("#profile-name");
  const emailInput = document.querySelector<HTMLInputElement>("#profile-email");
  const collegeInput =
    document.querySelector<HTMLInputElement>("#profile-college");
  const courseInput =
    document.querySelector<HTMLInputElement>("#profile-course");
  const yearInput = document.querySelector<HTMLSelectElement>("#profile-year");
  const saveBtn =
    document.querySelector<HTMLButtonElement>("#profile-save-btn");
  const profileForm = document.querySelector<HTMLFormElement>("#profile-form");
  const avatar = document.querySelector("#profile-avatar");
  const displayName = document.querySelector("#profile-display-name");
  const displayEmail = document.querySelector("#profile-display-email");

  if (
    !nameInput ||
    !emailInput ||
    !collegeInput ||
    !courseInput ||
    !yearInput ||
    !saveBtn ||
    !profileForm
  ) {
    showProfileMsg(
      "This page didn't load correctly. Please refresh and try again.",
      "error",
    );
    return;
  }

  const authEmail = user.email ?? "";
  emailInput.value = authEmail;
  if (displayEmail) displayEmail.textContent = authEmail;

  const paintIdentity = (name: string) => {
    const initial = (name.trim()[0] || authEmail[0] || "?").toUpperCase();
    if (avatar) avatar.textContent = initial;
    if (displayName)
      displayName.textContent = name.trim() || authEmail || "Your profile";
  };
  paintIdentity((user.user_metadata?.full_name as string | undefined) || "");

  const setFormDisabled = (disabled: boolean) => {
    [nameInput, collegeInput, courseInput, yearInput].forEach((el) => {
      el.disabled = disabled;
    });
    saveBtn.disabled = disabled;
  };

  const fillForm = (row: ProfileRow) => {
    nameInput.value = row.full_name ?? "";
    collegeInput.value = row.college ?? "";
    courseInput.value = row.course ?? "";
    // Existing profiles can have a year saved by an older free-text form.
    if (
      row.year &&
      !ACADEMIC_YEARS.includes(row.year) &&
      !Array.from(yearInput.options).some((o) => o.value === row.year)
    ) {
      yearInput.add(new Option(row.year, row.year));
    }
    yearInput.value = row.year ?? "";
    paintIdentity(row.full_name ?? "");
  };

  // NOTE: the submit handler is registered BEFORE any await, so the Save
  // button always responds. `loadedOk` gates actual saving until the row
  // has loaded, and `saving` blocks duplicate submissions mid-flight.
  let loadedOk = false;
  let saving = false;

  // ---- Save (scoped to auth user id — never from form data) ----
  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (!loadedOk) {
      showProfileMsg(
        "Your profile hasn't loaded yet. Please wait a moment or refresh the page.",
        "error",
      );
      return;
    }
    const fullName = nameInput.value.trim();
    if (!fullName) {
      showProfileMsg("Please enter your full name.", "error");
      nameInput.focus();
      return;
    }
    const college = collegeInput.value.trim() || null;
    const course = courseInput.value.trim() || null;
    const year = yearInput.value || null;

    saving = true;
    setFormDisabled(true);
    saveBtn.textContent = "Saving…";
    try {
      const { data: fresh, error } = await supabase
        .from("profiles")
        .update({ full_name: fullName, college, course, year })
        .eq("id", user.id)
        .select("id, full_name, email, college, course, year")
        .maybeSingle();
      if (error || !fresh || fresh.id !== user.id) {
        showProfileMsg(
          error?.message || "No profile was updated. Refresh and try again.",
          "error",
        );
        return;
      }
      fillForm(fresh as ProfileRow);
      showProfileMsg("Profile saved successfully.", "ok");
      toast("Profile saved ✅", "✅");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Network error. Please check your connection and try again.";
      showProfileMsg(`Couldn't save profile: ${msg}`, "error");
      toast(`Couldn't save profile: ${msg}`, "⚠️");
    } finally {
      saving = false;
      setFormDisabled(false);
      saveBtn.textContent = "Save Changes";
    }
  });

  // ---- Load (own row only; RLS enforces auth.uid() = id) ----
  saveBtn.disabled = true;
  try {
    const { data: rowData, error: loadError } = await supabase
      .from("profiles")
      .select("id, full_name, email, college, course, year")
      .eq("id", user.id)
      .maybeSingle();
    if (loadError) {
      showProfileMsg(
        `Couldn't load your profile: ${loadError.message}`,
        "error",
      );
      return;
    }
    const row = rowData as ProfileRow | null;
    if (!row) {
      // No INSERT policy exists by design — never bypass; surface the issue.
      showProfileMsg(
        "We couldn't find a profile for your account. Please log out, log back in, and try again.",
        "error",
      );
      return;
    }
    fillForm(row);
    loadedOk = true;
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Network error. Please check your connection and try again.";
    showProfileMsg(`Couldn't load your profile: ${msg}`, "error");
    toast(`Couldn't load your profile: ${msg}`, "⚠️");
  } finally {
    saveBtn.disabled = !loadedOk;
  }
}
