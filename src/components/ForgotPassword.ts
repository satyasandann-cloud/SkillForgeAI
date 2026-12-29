import { supabase } from "../supabase";
import { navigateTo } from "./Router";

export function ForgotPassword(): string {
    return `
        <div class="sf-auth-page">
            <div class="sf-auth-card">

                <div class="sf-auth-logo">
                    <div class="sf-logo-icon">S</div>
                    <span>SkillForge AI</span>
                </div>

                <div class="sf-auth-heading">
                    <h1>Forgot your password?</h1>
                    <p>
                        Enter your email and we'll send you a secure
                        password reset link.
                    </p>
                </div>

                <form id="forgot-password-form" class="sf-auth-form">

                    <div class="sf-input-group">
                        <label for="reset-email">Email address</label>
                        <input
                            id="reset-email"
                            type="email"
                            placeholder="Enter your email"
                            autocomplete="email"
                            required
                        />
                    </div>

                    <button
                        id="reset-button"
                        type="submit"
                        class="sf-auth-button"
                    >
                        Send Reset Link
                    </button>

                    <div id="reset-message" class="sf-auth-message"></div>
                </form>

                <div class="sf-auth-footer">
                    Remember your password?
                    <button id="back-to-login" class="sf-link-button">
                        Back to Login
                    </button>
                </div>

            </div>
        </div>
    `;
}

export function forgotPasswordEvents(): void {
    const form = document.querySelector<HTMLFormElement>(
        "#forgot-password-form"
    );

    const emailInput = document.querySelector<HTMLInputElement>(
        "#reset-email"
    );

    const resetButton = document.querySelector<HTMLButtonElement>(
        "#reset-button"
    );

    const message = document.querySelector<HTMLDivElement>(
        "#reset-message"
    );

    const backToLogin = document.querySelector<HTMLButtonElement>(
        "#back-to-login"
    );

    if (
        !form ||
        !emailInput ||
        !resetButton ||
        !message ||
        !backToLogin
    ) {
        return;
    }

    backToLogin.addEventListener("click", () => {
        navigateTo("/login");
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();

        if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
            message.textContent = "Please enter a valid email address.";
            message.className = "sf-auth-message error";
            return;
        }

        resetButton.disabled = true;
        resetButton.textContent = "Sending...";

        message.textContent = "";

        const redirectTo =
            `${window.location.origin}/update-password`;

        const { error } =
            await supabase.auth.resetPasswordForEmail(email, {
                redirectTo
            });

        if (error) {
            message.textContent = error.message;
            message.className = "sf-auth-message error";

            resetButton.disabled = false;
            resetButton.textContent = "Send Reset Link";

            return;
        }

        message.textContent =
            "If an account exists with this email, a password reset link has been sent. Check your inbox and spam folder.";

        message.className = "sf-auth-message success";

        resetButton.disabled = false;
        resetButton.textContent = "Send Reset Link";
    });
}