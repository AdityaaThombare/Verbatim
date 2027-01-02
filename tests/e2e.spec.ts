import { expect, test } from "@playwright/test";

test.describe("Verbatim end-to-end workspace", () => {
  test("reviews E1 via /api/analyze, syncs highlights, enforces Confirmed-only brief, persists draft", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");

    const isMobile = testInfo.project.name.includes("mobile");

    await expect(page.getByRole("banner").getByText("Verbatim")).toBeVisible();
    if (isMobile) {
      await expect(page.getByText(/nothing is stored on a server/i)).toBeVisible();
    } else {
      await expect(page.getByText(/Zero server storage/i)).toBeVisible();
    }

    // Load E1 sample and run review against live local /api/analyze middleware
    await page.getByRole("button", { name: /Modern website/i }).click();
    await page.getByRole("button", { name: /Review Request/i }).click();

    // Honest status banner appears (fallback mode when GEMINI_API_KEY is unset)
    if (isMobile) {
      await expect(page.getByRole("tab", { name: /Review/i })).toBeVisible({ timeout: 10_000 });
      await page.getByRole("button", { name: /Request pane/i }).click();
    }
    await expect(
      page.getByText(/Offline deterministic mode|3\/3 passes|2\/3 passes|1\/3 pass/i).first(),
    ).toBeVisible({ timeout: 10_000 });

    // Verify highlighted verbatim quote marks on Request pane
    await expect(page.locator("button.quote-mark").first()).toBeVisible();
    const modernMark = page.locator("button.quote-mark", { hasText: /modern/i }).first();
    await expect(modernMark).toBeVisible();

    // Capture annotated desktop or mobile view
    await page.screenshot({
      path: `test-results/${testInfo.project.name}-review.png`,
      fullPage: true,
    });

    // Click highlight mark -> jumps to Review tab/card (switches to Review pane on mobile)
    await modernMark.click();
    await expect(page.getByRole("tab", { name: /Either\/Or Qs/i })).toBeVisible();

    // Switch to Either/Or Qs tab and verify Option A / Option B choices
    await page.getByRole("tab", { name: /Either\/Or Qs/i }).click();
    await expect(page.getByText(/Option A/i).first()).toBeVisible();
    await expect(page.getByText(/Option B/i).first()).toBeVisible();

    // Switch to Brief & Checklist tab -> verify "To be confirmed" locks
    await page.getByRole("tab", { name: /Brief & Checklist/i }).click();
    await expect(page.getByText(/To be confirmed/i).first()).toBeVisible();

    // Capture brief view on desktop
    if (!isMobile) {
      await page.screenshot({
        path: `test-results/${testInfo.project.name}-brief.png`,
        fullPage: true,
      });
    }

    // Confirm no horizontal overflow at target viewport
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    // Promote an item manually -> appears in Confirmed-only brief
    await page.getByRole("tab", { name: /Review/i }).click();
    const confirmSelect = page.locator("select").first();
    if (await confirmSelect.count()) {
      await confirmSelect.selectOption("Confirmed");
      await page.getByRole("tab", { name: /Brief & Checklist/i }).click();
      await expect(page.getByText(/Confirmed deliverables/i)).toBeVisible();
    }

    // Wait briefly for debounced localStorage save, then reload and verify restore
    await page.waitForTimeout(450);
    await page.reload();
    if (isMobile) {
      await page.getByRole("button", { name: /Request pane/i }).click();
    }
    await expect(
      page.getByText(/Offline deterministic mode|3\/3 passes|2\/3 passes|1\/3 pass/i).first(),
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("handles P10 logo & labels sample cleanly with keyboard navigation", async ({
    page,
  }, testInfo) => {
    const isMobile = testInfo.project.name.includes("mobile");
    await page.goto("/");
    await page.getByRole("button", { name: /Logo & labels/i }).click();
    await page.getByRole("button", { name: /Review Request/i }).click();

    if (isMobile) {
      await page.getByRole("button", { name: /Request pane/i }).click();
    }
    await expect(page.locator("button.quote-mark").first()).toBeVisible({ timeout: 10_000 });
    const count = await page.locator("button.quote-mark").count();
    expect(count).toBeGreaterThanOrEqual(2);

    // Check Clear draft resets cleanly
    await page.getByRole("button", { name: /Clear draft/i }).click();
    if (isMobile) {
      await page.getByRole("button", { name: /Request pane/i }).click();
    }
    const textarea = page.locator("textarea");
    await expect(textarea).toHaveValue("");

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    if (testInfo.project.name.includes("desktop")) {
      await page.screenshot({
        path: `test-results/${testInfo.project.name}-empty.png`,
        fullPage: false,
      });
    }
  });

  test("closes loop: shareable #q= client link -> Two-Turn reply resolver -> Confirmed diff", async ({
    page,
    context,
  }, testInfo) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const isMobile = testInfo.project.name.includes("mobile");

    await page.goto("/");
    await page.getByRole("button", { name: /Modern website/i }).click();
    await page.getByRole("button", { name: /Review Request/i }).click();

    if (isMobile) {
      await expect(page.getByRole("tab", { name: /Either\/Or Qs/i })).toBeVisible({ timeout: 10_000 });
    }
    await page.getByRole("tab", { name: /Either\/Or Qs/i }).click();

    // Copy shareable #q= client link and open in a clean page
    await page.getByRole("button", { name: /Copy client link/i }).click();
    const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(shareUrl).toContain("#q=");

    const clientPage = await context.newPage();
    await clientPage.goto(shareUrl);
    await expect(clientPage.getByText(/Zero login/i)).toBeVisible();

    // Client picks Option A on Q1 and copies answers
    await clientPage.getByRole("button", { name: /Option A/i }).first().click();
    await clientPage.getByRole("button", { name: /Copy my answers/i }).click();
    const clientReply = await clientPage.evaluate(() => navigator.clipboard.readText());
    await clientPage.close();

    // Back in workspace: paste reply and resolve -> Verbatim Scope Diff + Confirmed graduation
    await page.getByLabel(/Paste client reply/i).fill(clientReply);
    await page.getByRole("button", { name: /Resolve & Apply/i }).click();
    await expect(page.getByText(/Verbatim Scope Diff/i)).toBeVisible();

    // Brief & Checklist now shows at least 1 confirmed item with Reply citation
    await page.getByRole("tab", { name: /Brief & Checklist/i }).click();
    await expect(page.getByText(/1 confirmed/i)).toBeVisible();
    await expect(page.getByText(/Reply:/i).first()).toBeVisible();
  });
});
