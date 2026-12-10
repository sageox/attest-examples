# Behaviours these scenarios show on Omarchy 4.6.0

Five scenarios under [`acceptance/features/bugs/`](acceptance/features/bugs/) state what a user should get and fail on Omarchy 4.6.0, because Omarchy does something else. Each has a control beside it: the same steps with one thing changed, which passes. A run of the ten therefore ends with 5 passed and 5 failed, and that is the expected result.

This example is not affiliated with Omarchy. Every row below was reproduced by hand twice and then by the scenarios three times in a row, on an unmodified install of the official 4.6.0 ISO (aarch64, Hyprland 0.57.2, foot 1.28.0) in a QEMU VM. Nothing here was tried on other versions or on other hardware. Each row names the upstream issue that describes the same behaviour; all five were open on 2026-12-10.

```mermaid
flowchart LR
    S["Same steps, one difference"] --> C["@control scenario"]
    S --> B["@bug scenario"]
    C --> P["passes: the behaviour is right in this case"]
    B --> F["fails: the check names what Omarchy did"]
```

## The five

| # | On Omarchy 4.6.0 | Steps | Expected | Observed | Upstream | Scenario |
|---|---|---|---|---|---|---|
| 1 | "Minimize window to the dock" leaves a popped-out window where it is | Open a terminal. Press "Pop window out (float & pin)", then "Minimize window to the dock" | The window goes to the dock | The window stays on workspace 1, floating and pinned | [omacom/omarchy#21762](https://github.com/omacom/omarchy/issues/21762) | [`minimize-popped-out-window.feature`](acceptance/features/bugs/minimize-popped-out-window.feature) |
| 2 | "Pop window out" on a full-screen window leaves it full screen | Open a terminal. Press "Full screen", then "Pop window out (float & pin)" | A floating, pinned window smaller than the screen | The window stays full screen at 1920x1080, floating and not pinned | [omacom/omarchy#18690](https://github.com/omacom/omarchy/issues/18690) | [`pop-out-full-screen-window.feature`](acceptance/features/bugs/pop-out-full-screen-window.feature) |
| 3 | The Terminal key opens no terminal from a folder with a colon in its name | Open a terminal. `mkdir -p ~/Projects/notes:2026 && cd ~/Projects/notes:2026`. Press the Terminal key again | A second terminal, in that folder | No second terminal opens | [omacom/omarchy#22287](https://github.com/omacom/omarchy/issues/22287) | [`terminal-in-colon-folder.feature`](acceptance/features/bugs/terminal-in-colon-folder.feature) |
| 4 | Pasting an indented non-Latin text from the clipboard manager pastes nothing | Copy the text `  Привет` (two spaces, then the word). Open a terminal, open the clipboard manager, press Enter on the entry | The text is pasted and the clipboard still offers it as text | Nothing is pasted; the clipboard offers only the type `application/x-dtsz` | [omacom/omarchy#12662](https://github.com/omacom/omarchy/issues/12662) | [`clipboard-indented-text.feature`](acceptance/features/bugs/clipboard-indented-text.feature) |
| 5 | Setup > Region > Formats finds nothing for "Icelandic" | Omarchy menu > Setup > Region > Formats. Type `Icelandic` | The Icelandic format (listed as Íslenska) | "No matches for "Icelandic"" | [omacom/omarchy#21885](https://github.com/omacom/omarchy/issues/21885) | [`region-formats-search.feature`](acceptance/features/bugs/region-formats-search.feature) |

## The controls, and how each scenario fails

| # | Control that passes | The `@bug` scenario fails with | Screenshot that shows it |
|---|---|---|---|
| 1 | Minimizing a tiled window puts it in the dock | `Expected the window in the dock after "Minimize window to the dock": .data.place == "in the dock" but got "on workspace 1, pinned pop-out"` | "The window: pinned pop-out": the window is still on screen |
| 2 | Popping a tiled window out gives a pinned pop-out of 1300x900 | `Expected a floating, pinned window after "Pop window out": .data.window == "pinned pop-out" but got "full screen, floating, not pinned"` | "The window: full screen, floating, not pinned": the terminal covers the bar |
| 3 | The same steps in `~/Projects/notes-2026` open a second terminal there | `Expected two terminals after pressing the Terminal key again: .data.terminals == 2 but got 1` | "1 terminal(s) open" |
| 4 | The same steps with `  Hello` paste it into the terminal | `Expected the clipboard to offer text after pasting a text entry: .data.offers == "text" but got "no text, only application/x-dtsz"` | "The terminal after the paste": the prompt is empty |
| 5 | Setup > Region > Language lists Íslenska for `Icelandic` | `Expected the picker to list a match for the search: .data.picker == "lists a match" but got "lists no match"` | "The picker after the search" |

Every verdict is read from the desktop's own state in the VM: Hyprland's window list, `wl-paste`, and the open menu asked over the shell's IPC. No verdict is read from pixels.

## Run them

```bash
npm test -- features/bugs --sessions 2     # all ten: 5 passed, 5 failed, about 2.5 minutes
npm test -- --tag bug --sessions 2         # the five that fail
npm test -- --tag control --sessions 2     # the five controls, all passing
npm run report                             # the HTML report of the last run
```

Each `@bug` scenario also carries a tag of its own, shared with its control: `@minimize-popped-out`, `@pop-out-full-screen`, `@terminal-colon-folder`, `@clipboard-indented-text`, `@region-formats-search`.

`npm test` with no arguments runs these beside the example's other scenarios, so it exits non-zero on 4.6.0.

## Limits

- Tested on one version, one architecture and one VM configuration. A later Omarchy release may behave differently; a `@bug` scenario that starts passing means the behaviour changed.
- Row 3 was tried from a terminal only. The upstream issue describes network shares opened from the file manager, which this example does not exercise.
- Row 4 depends on the text. `  Привет` and `  Тест` (each after two spaces) behaved this way; `  Hello` and `plain words` pasted normally. No other text was tried.
- Row 5 checks that the picker lists an entry, not which one; the screenshot shows which.
