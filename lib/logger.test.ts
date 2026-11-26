import { afterEach, describe, expect, it, vi } from "vitest";
import { logError } from "./logger";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("logError", () => {
  it("writes a searchable JSON line with a message, timestamp and Error details", () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("Feedback email rejected by Resend", {
      path: "/api/feedback", status: 502, providerStatus: 403,
      error: new Error("validation_error: Sender domain is not verified", { cause: new Error("Provider rejected sender") }),
    });
    const entry = JSON.parse(output.mock.calls[0][0]);
    expect(entry).toMatchObject({
      level: "error", message: "Feedback email rejected by Resend", path: "/api/feedback",
      status: 502, providerStatus: 403,
      error: { name: "Error", message: "validation_error: Sender domain is not verified", cause: { message: "Provider rejected sender" } },
    });
    expect(Date.parse(entry.timestamp)).not.toBeNaN();
    expect(entry.error.stack).toContain("Sender domain is not verified");
  });

  it("redacts configured secrets, OAuth tokens, provider keys, URL credentials and email addresses", () => {
    vi.stubEnv("ADMIN_PASSWORD", "a-configured-password");
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("Request failed", { error: new Error("a-configured-password re_example-secret ya29.a0-google-secret Bearer token-value postgres://user:pass@host/db user@gmail.com https://host?access_token=private-value") });
    const text = output.mock.calls[0][0] as string;
    for (const secret of ["a-configured-password", "re_example-secret", "ya29.a0-google-secret", "token-value", "user:pass", "user@gmail.com", "private-value"]) {
      expect(text).not.toContain(secret);
    }
    expect(JSON.parse(text).message).toBe("Request failed");
  });

  it("does not dump arbitrary objects, even for non-Error exceptions or cyclic causes", () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("Unexpected failure");
    error.cause = error;
    logError("Failed", { error, request: { body: "private feedback" } });
    logError("Non-Error", { error: { requestBody: "private feedback" } });
    expect(output).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(output.mock.calls)).not.toContain("private feedback");
  });
});
