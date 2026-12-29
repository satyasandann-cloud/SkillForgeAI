import { test, expect, type Page } from "@playwright/test";

// Every run gets a fresh browser context. No third-party requests or user data
// are needed for the write tests, even when testing the public site.
test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.**/*", (route) => route.abort());
  await page.route("**/auth/v1/**", (route) => route.abort());
  await page.route("**/rest/v1/**", (route) => route.abort());
  await page.route("**/functions/v1/**", (route) => route.abort());
});

test("home, mobile navigation and protected routes", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "placement",
  );
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/login$/);
  for (const name of ["profile", "planner", "coach"]) {
    await page.goto("/" + name);
    await expect(page).toHaveURL(/\/login$/);
  }
  for (const path of [
    "/",
    "/tracker",
    "/roadmaps",
    "/resume-builder",
    "/resume-analyzer",
    "/interview",
    "/arena",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const extraWidth = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extraWidth, path).toBeLessThanOrEqual(1);
  }
});

test("invalid recovery links offer a fresh link and never show a password form", async ({
  page,
}) => {
  await page.goto("/update-password");
  await expect(page.getByRole("status")).toContainText("invalid or expired");
  await expect(page.locator("#update-password-form")).toBeHidden();
  await page.getByRole("link", { name: "Request a new link" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("account emails use the current origin and Enter submits", async ({
  page,
  baseURL,
}) => {
  const redirects: string[] = [];
  await page.route("**/auth/v1/**", async (route) => {
    redirects.push(
      new URL(route.request().url()).searchParams.get("redirect_to") || "",
    );
    await route.fulfill({ json: { id: "sample" } });
  });
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Test Student");
  await page.getByLabel("Email").fill("sample@example.invalid");
  await page.getByLabel("Password").fill("Sample-123!");
  await page.getByLabel("Password").press("Enter");
  await expect(page.getByRole("status")).toContainText("check your email");
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("sample@example.invalid");
  await page.getByRole("button", { name: "Send Reset Link" }).click();
  await expect(page.locator("#reset-message")).toContainText(
    "Check your inbox",
  );
  expect(redirects).toEqual([
    new URL("/dashboard", baseURL).href,
    new URL("/update-password", baseURL).href,
  ]);
});

test("applications persist, change stages and can be removed", async ({
  page,
}) => {
  await page.goto("/tracker");
  await page.getByLabel("Company").fill("Sample & Co");
  await page.getByLabel("Role", { exact: true }).fill("Developer");
  await page.getByRole("button", { name: "Add application" }).click();
  await page.getByLabel("Stage").selectOption("Interview");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Interview 1" }),
  ).toBeVisible();
  await expect(page.getByText("Sample & Co")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Remove").click();
  await expect(page.locator("#board article")).toHaveCount(0);
});

test("roadmap progress is isolated by role", async ({ page }) => {
  await page.goto("/roadmaps");
  await page.getByRole("checkbox").first().check();
  await page.reload();
  await expect(page.locator(".dial")).toHaveText("25%");
  await page.getByLabel("Target role").selectOption("Data analyst");
  await expect(page.locator(".dial")).toHaveText("0%");
  await page.getByLabel("Target role").selectOption("Frontend developer");
  await expect(page.locator(".dial")).toHaveText("25%");
});

test("resume preview and six local checks", async ({ page }) => {
  await page.goto("/resume-builder");
  await page.getByLabel("Full name").fill("Sample Student");
  await page.getByLabel("Skills").fill("C++ and SQL");
  await expect(page.locator("#paper")).toContainText("Sample Student");
  await page.goto("/resume-analyzer");
  await page
    .getByLabel("Resume text")
    .fill(
      "s@example.org Education Skills C++ SQL Projects Built app for 200 users",
    );
  await page.getByLabel(/Job description/).fill("C++ SQL Python");
  await page.getByRole("button", { name: /Analyze resume/ }).click();
  await expect(page.locator("#report")).toContainText("6 of 6");
  await expect(page.locator("#report")).toContainText("2 of 3");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByLabel("Resume text")).toHaveValue("");
});

test("arena executes JS in WebAssembly, interrupts loops and persists a solved problem", async ({
  page,
}) => {
  await page.goto("/arena");
  const run = async (code: string) => {
    await page.getByLabel("Solution").fill(code);
    await page.getByRole("button", { name: /Run tests/ }).click();
  };
  await run(
    "function solve(input){return input.reduce((a,n)=>a+Math.max(0,n),0)}",
  );
  await expect(page.getByRole("status")).toContainText("4 / 4 passed");
  await page.reload();
  await expect(page.locator("#tally")).toContainText("1 / 5");
  await run("function solve(){while(true){}}");
  await expect(page.getByRole("status")).toContainText(
    /interrupted|Time limit/,
  );
  await expect(page.getByLabel("Solution")).toBeEnabled();
});

async function mockAccount(page: Page) {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    email: "student@example.invalid",
    user_metadata: { full_name: "Test Student" },
    app_metadata: {},
    aud: "authenticated",
    role: "authenticated",
  };
  let profile = {
    id: user.id,
    email: user.email,
    full_name: "Test Student",
    college: null,
    year: null,
    course: null,
  };
  let resume: Record<string, unknown> | null = null;
  let interviewCount = 0;
  const writes: string[] = [];
  await page.route("**/auth/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/token"))
      return route.fulfill({
        json: {
          access_token: "test-session",
          refresh_token: "test-refresh",
          expires_in: 3600,
          token_type: "bearer",
          user,
        },
      });
    return route.fulfill({ json: user });
  });
  await page.route("**/rest/v1/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      table = url.pathname.split("/").pop()!;
    if (req.method() === "HEAD") {
      const count = table === "mock_interview_sessions" ? interviewCount : 0;
      return route.fulfill({
        status: 200,
        headers: {
          "content-range": "*/" + count,
          "access-control-expose-headers": "content-range",
        },
      });
    }
    if (["POST", "PATCH"].includes(req.method())) {
      const body = req.postDataJSON();
      writes.push(req.method() + " " + table);
      if (table === "profiles") {
        expect(url.searchParams.get("id")).toBe("eq." + user.id);
        expect(body).not.toHaveProperty("email");
        profile = { ...profile, ...body };
      } else if (table === "resumes") {
        expect(
          req.method() === "POST"
            ? body.user_id
            : url.searchParams.get("user_id"),
        ).toBe(req.method() === "POST" ? user.id : "eq." + user.id);
        resume = { ...resume, ...body, id: "draft-id" };
        return route.fulfill({ json: { id: "draft-id" } });
      } else if (table === "mock_interview_sessions") {
        expect(body).not.toHaveProperty("answers");
        expect(body.user_id).toBe(user.id);
        interviewCount++;
        return route.fulfill({ json: { id: "session-id" } });
      }
    }
    const rows =
      table === "profiles"
        ? [profile]
        : table === "resumes" && resume
          ? [resume]
          : [];
    return route.fulfill({
      json: req.headers().accept?.includes("vnd.pgrst.object")
        ? rows[0] || null
        : rows,
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("mock-only");
  await page.getByLabel("Password").press("Enter");
  await expect(page.locator("#dash-greet")).toContainText("Test Student");
  return writes;
}

test("profile and resume save, update and reload against isolated account fixtures", async ({
  page,
}) => {
  const writes = await mockAccount(page);
  await page.goto("/profile");
  await expect(page.getByLabel("Full name")).toHaveValue("Test Student");
  await expect(page.getByLabel(/Email/)).toBeDisabled();
  await expect(page.getByLabel("Academic year")).toHaveValue("");
  await page.getByLabel("College").fill("Example College");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.locator("#profile-form-msg")).toContainText(
    "saved successfully",
  );
  await page.reload();
  await expect(page.getByLabel("College")).toHaveValue("Example College");
  await page.goto("/resume-builder");
  await expect(page.getByRole("status")).toContainText("Ready to save");
  await page.getByLabel("Full name").fill("Sample Student");
  await page.getByRole("button", { name: "Save to account" }).click();
  await expect(page.getByRole("status")).toContainText("Saved to your account");
  await page.reload();
  await expect(page.getByLabel("Full name")).toHaveValue("Sample Student");
  await page.getByLabel("Layout").selectOption("classic");
  await page.getByRole("button", { name: "Save to account" }).click();
  await expect(page.getByRole("status")).toContainText("Saved to your account");
  await page.reload();
  await expect(page.getByLabel("Layout")).toHaveValue("classic");
  expect(writes).toEqual(["PATCH profiles", "POST resumes", "PATCH resumes"]);
});

test("an interview result updates the dashboard count without storing answers", async ({
  page,
}) => {
  const writes = await mockAccount(page);
  await page.route("**/functions/v1/mock-interview", (r) =>
    r.fulfill({
      json: {
        per_question: [60, 70, 80].map((score) => ({
          score,
          feedback: "Use a specific example.",
        })),
      },
    }),
  );
  await page.goto("/interview");
  await page.getByText(/Start technical/).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("textbox").fill("Sample answer " + i);
    await page
      .getByRole("button", {
        name: i === 2 ? /Review answers/ : /Next question/,
      })
      .click();
  }
  await page.getByText("Get writing feedback").click();
  await expect(page.locator("#result")).toContainText("70/100");
  await page.getByText("Save score to dashboard").click();
  await expect(page.getByText("Saved ✓")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.locator("#mock-interviews-count")).toHaveText("1");
  expect(writes).toEqual(["POST mock_interview_sessions"]);
});

test("an empty profile update cannot report success", async ({ page }) => {
  await mockAccount(page);
  await page.goto("/profile");
  await expect(page.getByLabel("Full name")).toHaveValue("Test Student");
  await page.route("**/rest/v1/profiles?**", (r) => r.fulfill({ json: [] }));
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.locator("#profile-form-msg")).toContainText(
    "No profile was updated",
  );
});
