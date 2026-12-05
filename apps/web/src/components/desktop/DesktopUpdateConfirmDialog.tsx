import { settlePromise, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { T, useGT } from "gt-react";
import { useState } from "react";

import { isElectron } from "../../env";
import { m } from "../../i18n/messages";
import { useDesktopUpdateState } from "../../state/desktopUpdate";
import { getDesktopUpdateConfirmationState } from "../desktopUpdate.logic";
import { downloadLocalUpdate, installLocalUpdate } from "../sidebar/SidebarUpdatePill";
import { SidebarUpdateReleaseNotesList } from "../sidebar/SidebarUpdateReleaseNotes";
import { useUpdateEverythingRun } from "../sidebar/updateEverythingRun";
import { useUpdateEverything } from "../sidebar/useUpdateEverything";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { MiddleTruncate } from "../ui/middle-truncate";
import { stackedThreadToast, toastManager } from "../ui/toast";

export function DesktopUpdateConfirmDialog() {
  const state = useDesktopUpdateState();
  const everythingRun = useUpdateEverythingRun();
  const hosts = useUpdateEverything(state?.availableVersion ?? null, { sshHostsOnly: true });
  const gt = useGT();
  const [isStarting, setIsStarting] = useState(false);
  const bridge = typeof window === "undefined" ? undefined : window.desktopBridge;

  if (!isElectron || !bridge || !state) return null;

  const hostRows = hosts.rows.filter((row) => row.environmentId !== null && row.app !== "this-app");

  const confirm = async () => {
    setIsStarting(true);
    if (!hosts.hasUpdates) {
      await downloadLocalUpdate(bridge, { notifyDownloaded: true });
      setIsStarting(false);
      return;
    }
    const result = await settlePromise(() =>
      hosts.run({
        downloadLocal: (reportError) =>
          downloadLocalUpdate(bridge, { notifyDownloaded: false, reportError }),
        installLocal: (reportError) => installLocalUpdate(bridge, reportError),
      }),
    );
    if (result._tag === "Failure") {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt("Could not update everything"),
          description:
            thrownErrorMessage(squashAtomCommandFailure(result), m) ??
            gt("An unexpected error occurred."),
        }),
      );
    }
    setIsStarting(false);
  };

  return (
    <Dialog
      open={state.status === "confirming" && everythingRun === null}
      onOpenChange={(open) => {
        if (!open) void bridge.cancelUpdateConfirmation();
      }}
    >
      <DialogPopup className="max-w-lg" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            {state.availableVersion
              ? gt("Update to {version}?", { version: state.availableVersion })
              : gt("Update T3 Code?")}
          </DialogTitle>
          <DialogDescription>
            {gt("You are on {version}. Nothing downloads until you confirm.", {
              version: state.currentVersion,
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel scrollFade={false}>
          <SidebarUpdateReleaseNotesList
            shell={bridge}
            state={getDesktopUpdateConfirmationState(state)}
          />
          {hostRows.length > 0 ? (
            <section className="mt-4">
              <h3 className="text-xs leading-4 font-medium text-muted-foreground">
                <T>SSH hosts updated with this app</T>
              </h3>
              <ul className="mt-1.5 flex flex-col gap-1 text-sm">
                {hostRows.map((row) => (
                  <li key={row.environmentId} className="flex min-w-0 justify-between gap-3">
                    <span className="min-w-0">
                      <MiddleTruncate value={row.label} />
                    </span>
                    {row.skipped !== null ? (
                      <span className="shrink-0 text-muted-foreground text-xs">
                        {gt("Skipped: {reason}", { reason: row.skipped })}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <Button disabled={isStarting} onClick={() => void confirm()}>
            {gt("Download", { $context: "button, starts downloading the update" })}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
