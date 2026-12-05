import { T, useGT } from "gt-react";
import { useState } from "react";

import { isElectron } from "../../env";
import { useDesktopUpdateState } from "../../state/desktopUpdate";
import { getDesktopUpdateConfirmationState } from "../desktopUpdate.logic";
import { downloadLocalUpdate } from "../sidebar/SidebarUpdatePill";
import { SidebarUpdateReleaseNotesList } from "../sidebar/SidebarUpdateReleaseNotes";
import { useUpdateEverythingRun } from "../sidebar/updateEverythingRun";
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

export function DesktopUpdateConfirmDialog() {
  const state = useDesktopUpdateState();
  const everythingRun = useUpdateEverythingRun();
  const gt = useGT();
  const [isStarting, setIsStarting] = useState(false);
  const bridge = typeof window === "undefined" ? undefined : window.desktopBridge;

  if (!isElectron || !bridge || !state) return null;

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
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <Button
            disabled={isStarting}
            onClick={() => {
              setIsStarting(true);
              void downloadLocalUpdate(bridge, { notifyDownloaded: true }).finally(() =>
                setIsStarting(false),
              );
            }}
          >
            {gt("Download", { $context: "button, starts downloading the update" })}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
