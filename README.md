# Attest examples

Worked examples of [SageOx Attest](https://github.com/sageox/attest): behavior suites written in Gherkin for real open source projects, each with the drivers and fixture needed to run it. Every example publishes its reports to its own SageOx team, so you can read the result before running anything.

**The commands below publish public reports, including screenshots and failed cases.** Use synthetic data. For local-only testing, use [the individual steps](#local-only) instead.

<!-- examples:start -->
| Example | Tests | Reports | Run and publish publicly |
|---|---|---|---|
| [`dokploy`](dokploy/) | [Dokploy/dokploy](https://github.com/Dokploy/dokploy) | [sageox.ai/team/dokploy](https://sageox.ai/team/dokploy) | `./example dokploy all` |
| [`gastown-wasteland`](gastown-wasteland/) | [gastownhall/wasteland](https://github.com/gastownhall/wasteland) | [sageox.ai/team/team_lo65btqo73](https://sageox.ai/team/team_lo65btqo73) | `./example gastown-wasteland all` |
| [`homeassistant`](homeassistant/) | [home-assistant/core](https://github.com/home-assistant/core) | [sageox.ai/team/homeassistant](https://sageox.ai/team/homeassistant) | `./example homeassistant all` |
| [`omarchy`](omarchy/) | [omacom/omarchy](https://github.com/omacom/omarchy) | [sageox.ai/team/team_sm69io975b](https://sageox.ai/team/team_sm69io975b) | `./example omarchy all` |
| [`temporal-ui`](temporal-ui/) | [temporalio/ui](https://github.com/temporalio/ui) | [sageox.ai/team/team_fzqvy7yt9b](https://sageox.ai/team/team_fzqvy7yt9b) | `./example temporal-ui all` |
<!-- examples:end -->

Examples are independent test suites. They are not affiliated with or endorsed by the projects they test.

## Run an example

Once per machine, install Node.js 22.15+ and [ox](https://github.com/sageox/ox) 0.29.0+ and run `ox login`. Confirm the destination team and repository in [examples.json](examples.json) and that you're a team admin. The runner checks the CLI flags, endpoint and sign-in. SageOx checks write access at upload time.

Once per project, run `./example <name> install` and follow its README for host tools, images and network requirements. Wasteland, Dokploy and Temporal UI expose disposable services on your network. Use a trusted network.

Then use one command from the table above. For example:

```sh
./example gastown-wasteland all
```

The runner shows the public destination, starts the fixture, runs the suite, checks every compiled case against the recorded results, freezes the reports, attempts cleanup and uploads each report in order. It prints test, cleanup and publication results separately. A failing suite keeps its exit code even if every report publishes. Otherwise, any failed stage returns a nonzero exit.

A bare `all` rejects `ATTEST_EXCLUDE_TAGS` and `ATTEST_EXCLUDE_SIDECARS`. Additional arguments go to the suite and mark the run partial. For instance, `./example gastown-wasteland all --tag @control` publishes the controls alone.

## Local only

```sh
./example list                # the examples and where their reports go
./example <name> install      # install the example's dependencies
./example <name> check        # static checks, no fixture needed
./example <name> up           # start the fixture
./example <name> test         # run the scenarios; extra arguments go to the suite
./example <name> down         # remove the fixture
```

Run `./example <name> export` before `down` to preserve fixture version information if you may publish later.

Each directory also runs on its own: copy it out and use its package scripts directly.

## Publish a report

`./example <name> publish` freezes the runs of the last `test` and uploads each one to the team in [`examples.json`](examples.json). This makes the reports public.

Uploads have a 10-minute timeout per report. For a recoverable failure, run `./example <name> publish` again before starting another test. This reuses the frozen exports and upload journals under `<name>/.attest/` and skips confirmed uploads. If you start another test, use the per-run commands printed at failure time from the original checkout. Keep those directories intact. A rejected or deleted report cannot be recovered by retrying.

Only one runner command can use a given project at a time. After a hard kill, check that the process in `<name>/.attest/example.lock` has stopped and inspect the fixture before removing the stale lock.

## Contributing

See the [contribution guide](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md), and [security policy](SECURITY.md). This project uses the [MIT License](LICENSE).
