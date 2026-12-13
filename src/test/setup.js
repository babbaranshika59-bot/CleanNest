// Runs before every test file.
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom does not implement window.scrollTo and prints a "Not implemented" warning on every page change.
// A no-op stub keeps the test output clean without changing any app code.
window.scrollTo = () => {};

// Unmount rendered components and wipe the fake browser storage after each test,
// so one test can never affect another (the mock server keeps its "database" in localStorage).
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.location.hash = "";
});
