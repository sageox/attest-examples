# Notices

This example is not affiliated with, endorsed by or sponsored by Gas Town Hall or the Wasteland project. "Wasteland" names the software under test.

- Nothing of Wasteland is committed here. `npm run up` clones [gastownhall/wasteland](https://github.com/gastownhall/wasteland) at a pinned commit and builds its web UI and its own e2e test servers (`test/e2e/hostedapi`, `test/e2e/webserver`) unmodified, under `.gastown/` on your machine. Wasteland is published under its own license.
- The scenarios, drivers, gate and scripts were written for this example and hold synthetic data only. Alice, Bob and Charlie are the invented actors of Wasteland's hosted test server.
- `scripts/run-ids.mjs` and the structure of `scripts/run-tests.mjs` and `scripts/export-run.mjs` follow the Dokploy example in this repository.
