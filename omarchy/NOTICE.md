# Notices

This example is not affiliated with, endorsed by or sponsored by Omarchy or its authors. "Omarchy" names the software under test.

## Material adapted from Omarchy

[`vm/build-base-image.sh`](vm/build-base-image.sh) is adapted from the unattended install test in [omacom/omarchy-iso](https://github.com/omacom/omarchy-iso) (`test/arm64-install`, and `build_cidata` in `test/integration.d/base-test.sh`), which is published under the MIT License, copyright its authors. The changes are for macOS: HVF instead of KVM, Homebrew's firmware files and BSD tools.

## Everything else

- Nothing of Omarchy is committed here. `up` downloads the official Omarchy ISO from `iso.omarchy.org`, checks it against the published SHA-256 and installs it unmodified into a local VM image; the image, its SSH key and its disk password stay on your machine under `~/.cache/attest-omarchy/`.
- Provisioning adds `ydotool` and `npm` from the Arch Linux ARM package mirrors to the image, under those projects' own licenses.
- The scenarios, drivers and scripts were written for this example and hold synthetic data only. Ada is an invented persona.
- No binary file is committed.
