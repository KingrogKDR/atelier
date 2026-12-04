import * as Option from "effect/Option";
import { HttpServerRequest } from "effect/http";

// Effect 4.1 stopped reading X-Forwarded-Proto, which TLS proxies like Tailscale Serve rely on.
export const requestUrl = (request: HttpServerRequest.HttpServerRequest): Option.Option<URL> =>
  HttpServerRequest.toURL(
    request.headers["x-forwarded-proto"] === "https" && request.protocol !== "https"
      ? request.modify({ protocol: "https" })
      : request,
  );
