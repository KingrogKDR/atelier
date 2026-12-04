import { EnvironmentAuthInvalidError } from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";

import { isHostCredentialRefusal, mapRemoteEnvironmentError } from "./errors.ts";
import { RemoteEnvironmentAuthFetchError, RemoteEnvironmentAuthTimeoutError } from "../rpc/http.ts";

describe("mapRemoteEnvironmentError", () => {
  it("retries a host that did not answer, and names the host as the failed hop", () => {
    expect(
      mapRemoteEnvironmentError(
        new RemoteEnvironmentAuthFetchError({
          message: "Failed to fetch remote environment endpoint.",
          cause: new TypeError("Failed to fetch"),
        }),
      ),
    ).toMatchObject({ _tag: "ConnectionTransientError", reason: "network", hop: "server" });
    expect(
      mapRemoteEnvironmentError(
        new RemoteEnvironmentAuthTimeoutError({
          requestUrl: "https://environment.example.test",
          timeoutMs: 10_000,
        }),
      ),
    ).toMatchObject({ _tag: "ConnectionTransientError", reason: "timeout", hop: "server" });
  });

  it("treats a host that refused the credential as a refusal pairing again can fix", () => {
    const mapped = mapRemoteEnvironmentError(
      new EnvironmentAuthInvalidError({
        code: "auth_invalid",
        reason: "invalid_credential",
        traceId: "trace-invalid",
      }),
    );
    expect(mapped).toMatchObject({ _tag: "ConnectionBlockedError", reason: "authentication" });
    expect(isHostCredentialRefusal(mapped)).toBe(true);
  });
});
