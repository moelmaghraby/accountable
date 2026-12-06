import { test as base, expect } from "@playwright/test";

interface Fixtures {
  consoleProblems: string[];
  /**
   * Allow console messages matching `pattern` in this test. For the browser's own
   * "Failed to load resource" line when a test fails a request on purpose, or opens a
   * deleted record's address.
   */
  allowConsole: (pattern: RegExp) => void;
}

// Every test uses this page: any console error or warning, or an uncaught page
// error, fails the test (APP-4).
export const test = base.extend<Fixtures & { allowed: RegExp[] }>({
  allowed: async ({}, use) => {
    await use([]);
  },
  allowConsole: async ({ allowed }, use) => {
    await use((pattern) => {
      allowed.push(pattern);
    });
  },
  consoleProblems: [
    async ({ page, allowed }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") {
          problems.push(`${message.type()}: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      await use(problems);
      const unexpected = problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem)));
      expect(unexpected, "console errors or warnings").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
