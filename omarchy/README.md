# Omarchy example

**Plain-language BDD tests of the [Omarchy](https://omarchy.org) desktop ([omacom/omarchy](https://github.com/omacom/omarchy)), run with [Attest](https://github.com/sageox/attest).** Attest runs on your machine, gives every scenario its own disposable Omarchy VM, and drives that desktop the way a person does: real key chords, typed text and screenshots.

This example is not affiliated with, endorsed by or sponsored by Omarchy or its authors. It tests an unmodified install of the official Omarchy ISO.

```mermaid
flowchart LR
    A["attest exec, on the Mac"] --> S1["session 1"]
    A --> S2["session 2"]
    S1 -->|"ssh wrapper"| V1["Omarchy VM 1"]
    S2 -->|"ssh wrapper"| V2["Omarchy VM 2"]
```

## What it tests

| Scenario | File | What it shows |
|---|---|---|
| Ada's desktop comes up with its bar | [`desktop.feature`](acceptance/features/desktop.feature) | A fresh install boots to a desktop with the Omarchy bar at the top edge |
| Ada switches to Catppuccin from the Omarchy menu | [`theme.feature`](acceptance/features/theme.feature) | Omarchy menu, Appearance, Theme, pick by name; Omarchy then reports that theme as current |
| Ada opens a terminal and runs a command | [`terminal.feature`](acceptance/features/terminal.feature) | The Terminal key opens one window; the command's output lands in a file in the VM |
| Ada starts the Calculator from the app launcher | [`launcher.feature`](acceptance/features/launcher.feature) | The launcher starts an app by name and closes |
| Ada swaps two terminals side by side | [`windows.feature`](acceptance/features/windows.feature) | The focused tile moves from the right half to the left |
| Ada takes a window to workspace 2 | [`windows.feature`](acceptance/features/windows.feature) | The window and Ada land on workspace 2; workspace 1 is empty |
| Ada makes a window full screen and back | [`windows.feature`](acceptance/features/windows.feature) | The frame equals the monitor, then returns below the bar |
| Ada closes a window from the keybindings help | [`keybindings.feature`](acceptance/features/keybindings.feature) | The help finds a binding by its description and runs it |
| Ada takes a screenshot of a window | [`capture.feature`](acceptance/features/capture.feature) | One PNG of exactly the window's size appears in `~/Pictures/Screenshots` |
| Ada hides the top bar and brings it back | [`top-bar.feature`](acceptance/features/top-bar.feature) | The bar leaves the top edge and the tile takes its strip, then both return |
| Ada switches to the next background | [`background.feature`](acceptance/features/background.feature) | Omarchy reports the background selected in the switcher |

Ten more scenarios under [`acceptance/features/bugs/`](acceptance/features/bugs/) come in pairs. Five, tagged `@bug`, state what a user should get and fail on Omarchy 4.6.0; each has a `@control` beside it, the same steps with one thing changed, which passes. [BUGS.md](BUGS.md) lists them with their upstream issues.

Targets Omarchy 4.6.0 (aarch64) on Hyprland 0.57. Every step keeps a screenshot: 295 for the whole suite.

| Run | Scenarios | Result | Wall clock, 4 VMs at once |
|---|---|---|---|
| `npm test` | all 21 | 16 pass, the 5 `@bug` scenarios fail, exit code 4 | about 2.5 to 3.5 minutes |
| `npm test -- 'features/*.feature'` | the 11 above | all pass, exit code 0 | about 80 s |
| `npm test -- features/bugs` | the 10 pairs | 5 pass, 5 fail, exit code 4 | about 2.5 minutes at `--sessions 2` |
| `npm test -- features/desktop.feature` | 1 | passes | about 16 s |

One scenario takes 20 to 45 s, of which about 11 s is its VM booting. Measured on an Apple M5 Max.

## What it does not cover

- No updates, package installs, the installer itself, the lock screen, or anything that needs real hardware (GPU, battery, bluetooth, wifi, audio).
- Apple Silicon Macs only. There is no Linux or x86 path for the VMs, so the scenarios do not run in CI; CI runs `check` alone.
- The desktop renders in software (no GPU in the VM), at 1920x1080 on one monitor.
- Recovery from a VM that fails to boot has not been exercised.

## Before you start

| Need | Why | Get it |
|---|---|---|
| Apple Silicon Mac | The VMs run on QEMU with HVF | |
| Node.js 22.15 or newer | Attest | |
| Homebrew QEMU | Runs the VMs | `brew install qemu` |
| `tesseract`, `mtools`, `dosfstools`, `jq`, only to build the base image | The unattended install reads the screen and builds an answers drive | `brew install tesseract mtools dosfstools jq` |
| About 15 GB free disk, 16 CPUs and 32 GB memory at the defaults | A 6 GB ISO, the base image, and up to four VMs of 4 CPUs and 8 GB | lower with `--sessions`, `SMP`, `MEM` |

## Run it

From the repository root, with the example runner:

```bash
./example omarchy install  # npm ci from public npm
./example omarchy check    # type check, attest compile --strict and the unit tests; needs no VM
./example omarchy up       # check the host tools; build the base image if there is none (once, tens of minutes)
./example omarchy test     # compile, then run every scenario, one throwaway VM each; ends with exit code 4 because the five @bug scenarios fail
./example omarchy export   # freeze that run for publishing
./example omarchy down     # stop any VM a killed run left behind
```

Or inside this directory, which also works copied out on its own:

```bash
npm install
npm run up
npm test                   # or: npm test -- --scenario "Ada's desktop comes up with its bar"
npm run report             # the HTML report, a screenshot per step
npm run down
```

| Script | What it does |
|---|---|
| `up` | Checks for an Apple Silicon Mac and QEMU. With a base image in `~/.cache/attest-omarchy/omarchy-4.6.0-aarch64/` it stops there. Without one it downloads the Omarchy ISO (or uses `OMARCHY_ISO`), checks its SHA-256 and runs [`vm/build-base-image.sh`](vm/build-base-image.sh). A build that stopped part-way is reported, not used. It starts no VM. |
| `test` | `attest compile --strict`, then `attest exec` with your arguments. Each session boots a throwaway overlay of the base image and deletes it when the session ends; the base image is never written. Exits with Attest's code and writes the run id to `.attest/last-test.json`. |
| `export` | Freezes the run of the last `test` (or the run ids you name) under `.attest/exports/` and prints one directory per line. |
| `down` | Stops the VMs of a run that was killed and deletes their temporary directories. It also stops a run still in progress. The base image stays; delete its directory to rebuild it. |
| `check` | Static: `tsc`, `attest compile --strict`, and the unit tests of the drivers and the export list. Runs on Linux. |

| Knob | Default | Meaning |
|---|---|---|
| `--sessions <n>` or `ATTEST_SESSIONS` | 4 (Attest's own) | VMs running at once |
| `SMP` | 4 | CPUs per VM |
| `MEM` | 8G | Memory per VM |
| `BASE_DIR` | `~/.cache/attest-omarchy/omarchy-4.6.0-aarch64` | The base image directory |

A VM boots to its desktop in about 11 s; its SSH port is forwarded on `127.0.0.1` only. The image's SSH key is generated when the image is built and stays in the image directory. The image's user and disk password are a fixed throwaway value set in `vm/build-base-image.sh`; the VM is reachable only from your own machine.

## How it works

| Piece | File |
|---|---|
| Scenarios | [`acceptance/features/`](acceptance/features/) |
| Step phrases mapped to driver calls and assertions | [`acceptance/business-actions/`](acceptance/business-actions/), [`acceptance/verifications/`](acceptance/verifications/) |
| Drivers | [`acceptance/drivers/desktop/`](acceptance/drivers/desktop/), one module per area |
| Session backend (one VM per session) | [`vm-per-session-provider.ts`](vm-per-session-provider.ts) |
| VM scripts | [`vm/`](vm/) |
| App file, which registers the `hyprland` executor | [`attest.server.ts`](attest.server.ts) |

How a session reaches its VM: the backend sets `ATTEST_HYPRLAND_TOOL_WRAPPER` in the session's environment to that VM's `ssh` script, and Attest's built-in `hyprland` executor runs every tool through it ([the tool wrapper](https://github.com/sageox/attest/blob/main/docs/guides/hyprland-desktops.md#the-tool-wrapper)). The theme driver reads Omarchy's own state through the same script.

Only the desktop is in the VM. The session, including this example's driver code, runs in the Attest process on your machine, with no isolation and no network allowlist. That is a choice for test code this example wrote itself; don't copy the backend for tests you would not run on your own machine.

### How the theme scenario picks a theme

| Step | How | Why it holds |
|---|---|---|
| Open the menu | the bind described "Omarchy menu" | survives a chord change |
| Appearance, then Theme | type the label into the menu's search, Enter | an exact label in the open menu ranks first, whatever the row order |
| The theme | type its name into the picker, then Right until the name under the carousel is exactly it | the picker filters by substring, so "Catppuccin" also keeps "Catppuccin Latte"; the name is read back after each press over the shell's IPC (`omarchy-shell shell call omarchy.image-picker currentLabel ""`), never counted |
| Verdict | `omarchy-theme-current`, run in the VM through the built-in `cli` executor, plus Hyprland's layers and clients | state, not pixels; the closing screenshot is evidence for a human |

A name the picker doesn't offer fails the When step with the names it did offer, and applies nothing.

### The `hyprland` executor

Built into Attest 0.3.0 and imported from its own entry point; [Hyprland desktops](https://github.com/sageox/attest/blob/main/docs/guides/hyprland-desktops.md) lists its actions, config and evidence.

```ts
import { hyprlandExecutor } from "@sageox/attest/executors/hyprland";

app.registerExecutor(hyprlandExecutor, {
  envPassthrough: [...hyprlandExecutor.defaults.envPassthrough, "OMARCHY_PATH"],
});
```

`OMARCHY_PATH` is Omarchy's own variable, so this example adds it to what the desktop tools receive; `omarchy-shell -q` silently does nothing without it. `bind: { description: "Omarchy menu" }` presses whichever chord that bind has, so a step survives Omarchy moving the chord between releases.

## Publishing

`./example omarchy publish` publishes the run of the last `test` to the SageOx team listed for this example in the repository's `examples.json`. It needs `ox login` as an admin of that team. Published reports are public.

See [NOTICE.md](NOTICE.md) for what was adapted from Omarchy's own repositories.
