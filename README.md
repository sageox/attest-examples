# Attest examples

Worked examples of [SageOx Attest](https://github.com/sageox/attest): behavior suites written in Gherkin for real open source projects, each with the drivers and fixture needed to run it. Every example publishes its reports to its own SageOx team, so you can read the result before running anything.

<!-- examples:start -->
| Example | Tests | Reports | Run |
|---|---|---|---|
| [`dokploy`](dokploy/) | [Dokploy/dokploy](https://github.com/Dokploy/dokploy) | [sageox.ai/team/dokploy](https://sageox.ai/team/dokploy) | `./example dokploy all` |
| [`gastown-wasteland`](gastown-wasteland/) | [gastownhall/wasteland](https://github.com/gastownhall/wasteland) | [sageox.ai/team/team_lo65btqo73](https://sageox.ai/team/team_lo65btqo73) | `./example gastown-wasteland all` |
| [`homeassistant`](homeassistant/) | [home-assistant/core](https://github.com/home-assistant/core) | [sageox.ai/team/homeassistant](https://sageox.ai/team/homeassistant) | `./example homeassistant all` |
| [`omarchy`](omarchy/) | [omacom/omarchy](https://github.com/omacom/omarchy) | [sageox.ai/team/team_sm69io975b](https://sageox.ai/team/team_sm69io975b) | `./example omarchy all` |
<!-- examples:end -->

Examples are independent test suites. They are not affiliated with or endorsed by the projects they test.

## Run an example

You need Node.js 22.15 or later, plus what the example's own README lists for its fixture.

```sh
./example list                # the examples and where their reports go
./example <name> install      # install the example's dependencies
./example <name> check        # static checks, no fixture needed
./example <name> up           # start the fixture
./example <name> test         # run the scenarios; extra arguments go to the suite
./example <name> down         # remove the fixture
```

`./example <name> all` runs `up`, `test`, `publish` and `down` in one go. It publishes a run with failing scenarios too, and always removes the fixture.

Each directory also runs on its own: copy it out and use its package scripts directly.

## Publish a report

`./example <name> publish` freezes the runs of the last `test` and uploads each one to the team in [`examples.json`](examples.json). Publishing makes the report public. It needs the `ox` CLI with `ox attest publish --repo`, signed in as an admin of the destination team.

## Contributing

See the [contribution guide](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md), and [security policy](SECURITY.md). This project uses the [MIT License](LICENSE).
