import { afterEach } from "vitest";

afterEach(async () => {
  // Unmount React trees between component tests (jsdom files only).
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
    // The chat is saved in localStorage; start each test with none.
    window.localStorage.clear();
  }
});
