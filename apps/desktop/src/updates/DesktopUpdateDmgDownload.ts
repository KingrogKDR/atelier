// @effect-diagnostics nodeBuiltinImport:off - hashes the download as it streams to disk.
import * as NodeCrypto from "node:crypto";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";

export class DesktopUpdateDmgDownloadError extends Schema.TaggedError<DesktopUpdateDmgDownloadError>()(
  "DesktopUpdateDmgDownloadError",
  {
    reason: Schema.String,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Could not download the update disk image: ${this.reason}`;
  }
}

export class DesktopUpdateDmgDownload extends Context.Service<
  DesktopUpdateDmgDownload,
  {
    readonly download: (input: {
      readonly url: string;
      readonly destination: string;
      readonly sha512: string | undefined;
      readonly onProgress: (percent: number) => Effect.Effect<void>;
    }) => Effect.Effect<void, DesktopUpdateDmgDownloadError>;
  }
>()("@t3tools/desktop/updates/DesktopUpdateDmgDownload") {}

/** @public */
export const make = Effect.gen(function* () {
  const httpClient = (yield* HttpClient.HttpClient).pipe(HttpClient.followRedirects(5));
  const fileSystem = yield* FileSystem.FileSystem;

  return DesktopUpdateDmgDownload.of({
    download: Effect.fn("DesktopUpdateDmgDownload.download")(function* (input) {
      const partial = `${input.destination}.part`;
      const hash = NodeCrypto.createHash("sha512");
      const response = yield* httpClient.get(input.url).pipe(
        Effect.flatMap(HttpClientResponse.filterStatusOk),
        Effect.mapError(
          (cause) => new DesktopUpdateDmgDownloadError({ reason: "the request failed", cause }),
        ),
      );
      const totalBytes = Number(response.headers["content-length"] ?? 0);
      let receivedBytes = 0;

      yield* Effect.gen(function* () {
        yield* response.stream.pipe(
          Stream.tap((chunk) => {
            hash.update(chunk);
            receivedBytes += chunk.byteLength;
            return totalBytes > 0
              ? input.onProgress((receivedBytes / totalBytes) * 100)
              : Effect.void;
          }),
          Stream.run(fileSystem.sink(partial)),
          Effect.mapError(
            (cause) => new DesktopUpdateDmgDownloadError({ reason: "the transfer failed", cause }),
          ),
        );

        if (input.sha512 !== undefined && hash.digest("base64") !== input.sha512) {
          return yield* new DesktopUpdateDmgDownloadError({
            reason: "the file does not match the release checksum",
          });
        }
        yield* fileSystem
          .rename(partial, input.destination)
          .pipe(
            Effect.mapError(
              (cause) =>
                new DesktopUpdateDmgDownloadError({ reason: "could not save the file", cause }),
            ),
          );
      }).pipe(
        Effect.onError(() => fileSystem.remove(partial, { force: true }).pipe(Effect.ignore)),
      );
    }),
  });
});

export const layer = Layer.effect(DesktopUpdateDmgDownload, make);
