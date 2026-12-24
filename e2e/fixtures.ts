import { test as base, expect } from "@playwright/test";

interface Fixtures {
  consoleProblems: string[];
  requestsOffComputer: string[];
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
  // Nothing a test does may reach past this computer, such as Supabase or a font host (RUN-4).
  requestsOffComputer: [
    async ({ context }, use) => {
      const offComputer: string[] = [];
      context.on("request", (request) => {
        const { protocol, hostname } = new URL(request.url());
        const isNetwork = ["http:", "https:", "ws:", "wss:"].includes(protocol);
        if (isNetwork && !["localhost", "127.0.0.1"].includes(hostname)) {
          offComputer.push(`${request.method()} ${request.url()}`);
        }
      });
      await use(offComputer);
      expect(offComputer, "requests that left the computer").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
