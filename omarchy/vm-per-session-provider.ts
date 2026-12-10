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
 * The package ships no host-process backend; a project may write its own
 * (Attest ADR-004, decision 11).
 */
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  type BundleModules,
  type ProjectBundleManifest,
  type ProvisionedSession,
  type SessionFile,
  type SessionProvider,
  type SessionSpec,
  createDaemonSession,
  hostPathFor,
  loadBundle,
  materializeSessionFiles,
  readBundleManifest,
  redactAdapterError,
  sessionBundleDirOf,
  sessionFilesDigest,
  withRedactedInvokeErrors,
} from "@sageox/attest";
import { TOOL_WRAPPER_ENV } from "@sageox/attest/executors/hyprland";

const run = promisify(execFile);
const script = (name: string) => fileURLToPath(new URL(`./vm/${name}`, import.meta.url));

interface LoadedBundle {
  manifest: ProjectBundleManifest;
  modules: BundleModules;
}

export function vmPerSessionProvider(): SessionProvider {
  const loadedByDigest = new Map<string, Promise<LoadedBundle>>();
  const resolveSecret = (name: string): string | undefined => process.env[name];
  const baseDir =
    process.env.BASE_DIR ?? join(homedir(), ".cache/attest-omarchy/omarchy-4.6.0-aarch64");
  // vm/run-omarchy.sh points this at a directory it sweeps on exit, so a VM
  // survives neither a crash of this process nor a Ctrl-C.
  const vmRoot = process.env.OMARCHY_VM_ROOT ?? tmpdir();

  // Keyed by the content of the resolved file list (Attest ADR-004, decision 3), so a
  // second run through the same provider never gets the first run's modules.
  function loadOnce(files: readonly SessionFile[]): Promise<LoadedBundle> {
    const digest = sessionFilesDigest(files);
    const existing = loadedByDigest.get(digest);
    if (existing) return existing;
    const loading = (async () => {
      const root = mkdtempSync(join(tmpdir(), "attest-omarchy-session-"));
      materializeSessionFiles(files, root);
      const bundleDir = hostPathFor(root, sessionBundleDirOf(files));
      const manifest = readBundleManifest(bundleDir);
      return { manifest, modules: await loadBundle(bundleDir, manifest) };
    })();
    loading.catch(() => loadedByDigest.delete(digest));
    loadedByDigest.set(digest, loading);
    return loading;
  }

  function resolvedSecrets(spec: SessionSpec): string[] {
    return (spec.secretNames ?? []).map(resolveSecret).filter((v): v is string => v !== undefined);
  }

  async function provisionSession(spec: SessionSpec): Promise<ProvisionedSession> {
    const { manifest, modules } = await loadOnce(spec.files);
    // Holds the VM's disk overlay and, as scratch, the session's evidence: the
    // runner pulls evidence into the run directory before teardown deletes
    // this. One directory per session, since captured screens can hold
    // personal data.
    const vmDir = mkdtempSync(join(vmRoot, `attest-omarchy-${spec.sessionId}-`));
    const stopVm = () => run(script("stop-overlay.sh"), [vmDir]);
    try {
      await run(script("boot-overlay.sh"), [baseDir, vmDir]);
      const artifactsDir = join(vmDir, "artifacts");
      mkdirSync(artifactsDir);
      // The session's only route to its desktop: the hyprland executor runs
      // its tools through this, and the theme driver reads Omarchy's state
      // through it (session env reaches the `cli` executor's children).
      const guest = join(vmDir, "ssh");
      const client = await createDaemonSession({
        sessionId: spec.sessionId,
        manifest,
        modules,
        artifactsDir,
        env: { ...spec.env, [TOOL_WRAPPER_ENV]: guest },
        ...(spec.secretNames !== undefined ? { secretNames: spec.secretNames } : {}),
        resolveSecret,
      });
      return {
        client: withRedactedInvokeErrors(client, resolvedSecrets(spec)),
        teardown: async () => {
          try {
            await client.dispose();
          } finally {
            await stopVm();
          }
        },
      };
    } catch (thrown) {
      // A VM that booted but whose session never started has no teardown to
      // stop it. Best effort: the boot failure is the error worth reporting.
      await stopVm().catch(() => {});
      throw thrown;
    }
  }

  return {
    name: "omarchy-vm-per-session",
    // Honest about the substrate: the session runs in this process with the
    // host's own network, and no browser is launched, so a real-browser step
    // is refused by the core.
    capabilities: { enforcesNetworkAllowlist: false, supportsRealBrowser: false },
    async provision(spec: SessionSpec): Promise<ProvisionedSession> {
      try {
        return await provisionSession(spec);
      } catch (thrown) {
        // Only the adapter knows the secret values it resolved (Attest ADR-004, decision 5).
        throw redactAdapterError(thrown, resolvedSecrets(spec));
      }
    },
  };
}
