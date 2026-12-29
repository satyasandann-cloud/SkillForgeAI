import { supabase } from "../supabase";
import { navigateTo } from "./Router";

export function UpdatePassword(): string {
  return `
        <div class="sf-auth-page">
            <div class="sf-auth-card">

                <div class="sf-auth-logo">
                    <div class="sf-logo-icon">S</div>
                    <span>SkillForge AI</span>
                </div>

                <div class="sf-auth-heading">
                    <h1>Set a new password</h1>
                    <p>
                        Create a strong new password for your SkillForge AI account.
                    </p>
                </div>

                <form id="update-password-form" class="sf-auth-form" style="display:none">

                    <div class="sf-input-group">
                        <label for="new-password">New password</label>

                        <input
                            id="new-password"
                            type="password"
                            placeholder="Enter new password"
                            autocomplete="new-password"
                            minlength="6"
                            required
                        />
                    </div>

                    <div class="sf-input-group">
                        <label for="confirm-password">
                            Confirm password
                        </label>

                        <input
                            id="confirm-password"
                            type="password"
                            placeholder="Confirm new password"
                            autocomplete="new-password"
                            minlength="6"
                            required
                        />
                    </div>

                    <button
                        id="update-password-button"
                        type="submit"
                        class="sf-auth-button"
                    >
                        Update Password
                    </button>

                </form>
                <div id="update-password-message" class="sf-auth-message" role="status"></div>
                <div class="sf-auth-footer"><a class="sf-link-button" href="/forgot-password">Request a new link</a> · <a class="sf-link-button" href="/login">Log in</a></div>

            </div>
        </div>
    `;
}

export async function updatePasswordEvents(): Promise<void> {
  const form = document.querySelector<HTMLFormElement>("#update-password-form");

  const newPasswordInput =
    document.querySelector<HTMLInputElement>("#new-password");

  const confirmPasswordInput =
    document.querySelector<HTMLInputElement>("#confirm-password");

  const updateButton = document.querySelector<HTMLButtonElement>(
    "#update-password-button",
  );

  const message = document.querySelector<HTMLDivElement>(
    "#update-password-message",
  );

  if (
    !form ||
    !newPasswordInput ||
    !confirmPasswordInput ||
    !updateButton ||
    !message
  ) {
    return;
  }

  // getSession waits for Supabase to process the recovery URL.
  const { data } = await supabase.auth.getSession();
  const showError = (text: string) => {
    message.textContent = text;
    message.className = "sf-auth-message error";
  };
  if (!data.session) {
    showError(
      "This password reset link is invalid or expired. Request a new link to continue.",
    );
    return;
  }
  form.style.display = "flex";
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const newPassword = newPasswordInput.value;

    const confirmPassword = confirmPasswordInput.value;

    if (newPassword.length < 6) {
      showError("Password must be at least 6 characters.");

      return;
    }

    if (newPassword !== confirmPassword) {
      showError("Passwords do not match.");

      return;
    }

    updateButton.disabled = true;
    updateButton.textContent = "Updating...";

    message.textContent = "";

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      showError(error.message);

      updateButton.disabled = false;
      updateButton.textContent = "Update Password";

      return;
    }

    form.style.display = "none";

    message.textContent =
      "Password updated successfully! Redirecting to login...";

    message.className = "sf-auth-message success";

    await supabase.auth.signOut({ scope: "local" });

    setTimeout(() => {
      if (location.pathname === "/update-password") navigateTo("/login");
    }, 1500);
  });
}
