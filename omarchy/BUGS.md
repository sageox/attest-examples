# Behaviours these scenarios show on Omarchy 4.6.0

Each [bug scenario](acceptance/features/bugs/) describes the behaviour a user expects and fails on Omarchy 4.6.0. Its control changes one thing and passes. Expect 7 passes and 7 failures across the 14 scenarios.

This example is not affiliated with Omarchy. We reproduced each issue manually and with Attest on an unmodified install of the official 4.6.0 ISO (aarch64, Hyprland 0.57.2) in a QEMU VM. Rows 1–6 reproduced in three consecutive runs. We ran the Quake console pair separately.

```mermaid
flowchart LR
    S["Same steps, one difference"] --> C["@control scenario"]
    S --> B["@bug scenario"]
    C --> P["passes: the behaviour is right in this case"]
    B --> F["fails: the check names what Omarchy did"]
```

## Reported behaviours

| # | On Omarchy 4.6.0 | Steps | Expected | Observed | Upstream | Scenario |
|---|---|---|---|---|---|---|
| 1 | "Minimize window to the dock" leaves a popped-out window where it is | Open Files. Press "Pop window out (float & pin)", then "Minimize window to the dock" | The window goes to the dock | The window stays on workspace 1, floating and pinned | [omacom/omarchy#21762](https://github.com/omacom/omarchy/issues/21762) | [`minimize-popped-out-window.feature`](acceptance/features/bugs/minimize-popped-out-window.feature) |
| 2 | "Pop window out" on a full-screen window leaves it full screen | Open Files. Press "Full screen", then "Pop window out (float & pin)" | A floating, pinned window smaller than the screen | The window stays full screen at 1920x1080, floating and not pinned | [omacom/omarchy#18690](https://github.com/omacom/omarchy/issues/18690) | [`pop-out-full-screen-window.feature`](acceptance/features/bugs/pop-out-full-screen-window.feature) |
| 3 | Opening the notification history a second time shows every notification twice | Let two notifications time out. Press "Open notification history" twice | The two notifications, once each | Four cards: each notification twice | [omacom/omarchy#17139](https://github.com/omacom/omarchy/issues/17139) | [`notification-history.feature`](acceptance/features/bugs/notification-history.feature) |
| 4 | Pasting an indented non-Latin text from the clipboard manager pastes nothing | Copy the text `  Привет` (two spaces, then the word). Open Write, open the clipboard manager, press Enter on the entry | The text is pasted and the clipboard still offers it as text | Nothing is pasted; the clipboard offers only the type `application/x-dtsz` | [omacom/omarchy#12662](https://github.com/omacom/omarchy/issues/12662) | [`clipboard-indented-text.feature`](acceptance/features/bugs/clipboard-indented-text.feature) |
| 5 | Setup > Region > Formats finds nothing for "Icelandic" | Omarchy menu > Setup > Region > Formats. Type `Icelandic` | The Icelandic format (listed as Íslenska) | "No matches for "Icelandic"" | [omacom/omarchy#21885](https://github.com/omacom/omarchy/issues/21885) | [`region-formats-search.feature`](acceptance/features/bugs/region-formats-search.feature) |
| 6 | The Calculator answers 0.1 + 0.2 - 0.3 with 5.55111512312578e-17 | Open the Calculator. Type `0.1+0.2-0.3`, press Enter | 0 | 5.55111512312578e-17 | [omacom/omarchy#20081](https://github.com/omacom/omarchy/issues/20081) | [`calculator-decimals.feature`](acceptance/features/bugs/calculator-decimals.feature) |
| 7 | The square single-window layout halves the width of the Quake console | Move Files to the console, open it, hide it, enable the square layout and reopen it | The panel stays at 1054 × 527 (2:1) | The panel shrinks to 527 × 527 (1:1) | [omacom/omarchy#22408](https://github.com/omacom/omarchy/issues/22408) | [`quake-console-ratio.feature`](acceptance/features/bugs/quake-console-ratio.feature) |

## The controls, and how each scenario fails

| # | Control that passes | The `@bug` scenario fails with | Screenshot that shows it |
|---|---|---|---|
| 1 | Minimizing a tiled window puts it in the dock | `Expected the window in the dock after "Minimize window to the dock": .data.place == "in the dock" but got "on workspace 1, pinned pop-out"` | "The window: pinned pop-out": Files is still on screen |
| 2 | Popping a tiled window out gives a pinned pop-out of 1300x900 | `Expected a floating, pinned window after "Pop window out": .data.window == "pinned pop-out" but got "full screen, floating, not pinned"` | "The window: full screen, floating, not pinned": Files covers the bar |
| 3 | Opening the history once shows the two notifications | `Expected that many notifications on screen: .data.showing == "2" but got "4"` | "4 notification(s) on screen" |
| 4 | The same steps with `  Hello` paste it into the note | `Expected the clipboard to offer text after pasting a text entry: .data.offers == "text" but got "no text, only application/x-dtsz"` | "The note after the paste": the note is empty |
| 5 | Setup > Region > Language lists Íslenska for `Icelandic` | `Expected the picker to list a match for the search: .data.picker == "lists a match" but got "lists no match"` | "The picker after the search" |
| 6 | 0.5 + 0.25 - 0.75 answers 0 | `Expected the Calculator to answer the sum exactly: .data.answer == "0" but got "5.55111512312578e-17"` | "The Calculator answers 5.55111512312578e-17" |
| 7 | Reopening the console with the default layout keeps the original 2:1 panel | `Expected the Quake console to stay twice as wide as it is tall: .data.ratio == "2:1" but got "1:1"` | "Quake console at 527 × 527 (1:1)" |

Every verdict is read from the desktop's own state in the VM: Hyprland's window list, `wl-paste`, the notification service and the open menu asked over the shell's IPC. No verdict is read from pixels.

## Run them

```bash
npm test -- features/bugs                  # all seven pairs
npm test -- --tag bug                      # the seven that fail
npm test -- --tag control                  # the seven controls, all passing
npm test -- --tag quake-console-ratio      # just the Quake console pair
npm run report                             # the HTML report of the last run
```

Each `@bug` scenario also carries a tag of its own, shared with its control: `@minimize-popped-out`, `@pop-out-full-screen`, `@notification-history`, `@clipboard-indented-text`, `@region-formats-search`, `@calculator-decimals`, `@quake-console-ratio`.

`npm test` with no arguments runs these beside the example's other scenarios, so it exits non-zero on 4.6.0.

## Limits

- Tested on one version, one architecture and one VM configuration. A later Omarchy release may behave differently; a `@bug` scenario that starts passing means the behaviour changed.
- Rows 1 and 2 were tried with Files as the window, and before that with a terminal; no other app was tried.
- Row 3 counts the cards the notification service reports. The upstream issue was filed against 4.5.0.
- Row 4 depends on the text. `  Привет` and `  Тест` (each after two spaces) behaved this way; `  Hello` and `plain words` pasted normally. No other text was tried. The check is on the clipboard; that the note stays empty is shown by the screenshot only.
- Row 5 checks that the picker lists an entry, not which one; the screenshot shows which.
- Row 6 reads the answer Ada copies from the Calculator with Ctrl+C, not its display; the screenshot shows the display. Only these two sums were tried.
- Row 7 measures the single tiled Files window in the visible Quake console. The VM has a 1920 × 1080 display with a 26-pixel bar, leaving room for a 2:1 panel. The check uses the ratio so it does not depend on those exact dimensions.
