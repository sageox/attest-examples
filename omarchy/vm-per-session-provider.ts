/**
 * A session backend that gives every session its own Omarchy desktop: a
 * throwaway VM booted from the base image for that session alone and deleted
 * when the session ends. Scenarios therefore never share a keyboard or a
 * theme, and run side by side.
 *
 * The session itself (the daemon and this project's driver code) runs in the
 * process running `attest`, on the host, with no isolation of its own: only
 * the desktop is in the VM. That is this project's choice for code it wrote
 * itself; do not reuse it for tests you would not run on your own machine.
 */
import { execFile } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { SessionProvider } from "@sageox/attest";
import { hostSessionProvider } from "@sageox/attest/backends/host";
import { TOOL_WRAPPER_ENV } from "@sageox/attest/executors/hyprland";

const run = promisify(execFile);
const script = (name: string) => fileURLToPath(new URL(`./vm/${name}`, import.meta.url));

export function vmPerSessionProvider(): SessionProvider {
  const baseDir =
    process.env.BASE_DIR ?? join(homedir(), ".cache/attest-omarchy/omarchy-4.6.0-aarch64");
  // vm/run-omarchy.sh points this at a directory it sweeps on exit, so a VM
  // survives neither a crash of this process nor a Ctrl-C.
  const vmRoot = process.env.OMARCHY_VM_ROOT ?? tmpdir();

  return hostSessionProvider({
    name: "omarchy-vm-per-session",
    // Each session boots its own desktop, so this backend has no limit of its
    // own: `--sessions` decides how many run at once.
    maxSessions: 64,
    async prepare({ sessionId }) {
      const vmDir = mkdtempSync(join(vmRoot, `attest-omarchy-${sessionId}-`));
      const stopVm = () => run(script("stop-overlay.sh"), [vmDir]);
      try {
        await run(script("boot-overlay.sh"), [baseDir, vmDir]);
      } catch (thrown) {
        // Nothing releases a `prepare` that threw. Best effort: the boot
        // failure is the error worth reporting.
        await stopVm().catch(() => {});
        throw thrown;
      }
      return {
        // The session's only route to its desktop: the hyprland executor runs
        // its tools through this, and the theme driver reads Omarchy's state
        // through it (session env reaches the `cli` executor's children).
        env: { [TOOL_WRAPPER_ENV]: join(vmDir, "ssh") },
        release: async () => {
          await stopVm();
        },
      };
    },
  });
}
