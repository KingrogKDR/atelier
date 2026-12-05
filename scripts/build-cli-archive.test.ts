import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { signMacArchiveContents } from "./build-cli-archive.ts";

it.layer(NodeServices.layer)("build-cli-archive notarization", (it) => {
  it.effect("fails a build whose waited submission is not Accepted and fetches the log", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-cli-notary-" });
      const contentDir = path.join(root, "content");
      yield* fs.makeDirectory(contentDir);
      const executablePath = path.join(contentDir, "t3");
      yield* fs.writeFileString(executablePath, "t3");

      const calls: Array<ReadonlyArray<string>> = [];
      const spawner = ChildProcessSpawner.make((command) => {
        const argv = ChildProcess.isStandardCommand(command)
          ? [command.command, ...command.args.map(String)]
          : [];
        calls.push(argv);
        const stdout =
          argv[1] === "notarytool" && argv[2] === "submit" ? '{"id":"sub","status":"Invalid"}' : "";
        return Effect.succeed(
          ChildProcessSpawner.makeHandle({
            pid: ChildProcessSpawner.ProcessId(1),
            exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(0)),
            isRunning: Effect.succeed(false),
            kill: () => Effect.void,
            unref: Effect.succeed(Effect.void),
            stdin: Sink.drain,
            stdout: stdout ? Stream.make(new TextEncoder().encode(stdout)) : Stream.empty,
            stderr: Stream.empty,
            all: Stream.empty,
            getInputFd: () => Sink.drain,
            getOutputFd: () => Stream.empty,
          }),
        );
      });

      const error = yield* signMacArchiveContents({
        repoRoot: root,
        contentDir,
        executablePath,
      }).pipe(
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        Effect.provide(
          ConfigProvider.layer(
            ConfigProvider.fromEnv({
              env: {
                T3CODE_CLI_MAC_SIGN_IDENTITY: "Developer ID Application: Test (TEAM)",
                APPLE_API_KEY: "/tmp/AuthKey_TEST.p8",
                APPLE_API_KEY_ID: "TEST",
                APPLE_API_ISSUER: "issuer",
              },
            }),
          ),
        ),
        Effect.flip,
      );

      assert.equal(error._tag, "CliArchiveNotarizationRejectedError");
      const notarytoolCalls = calls.filter((argv) => argv[1] === "notarytool");
      assert.isTrue(notarytoolCalls[0]?.includes("--wait"));
      assert.deepEqual(notarytoolCalls[1]?.slice(2, 4), ["log", "sub"]);
    }).pipe(Effect.scoped),
  );
});
