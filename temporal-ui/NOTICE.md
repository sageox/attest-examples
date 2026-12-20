# Notices

This example is not affiliated with, endorsed by or sponsored by Temporal Technologies. "Temporal" names the software under test.

- Nothing of Temporal is committed here. `npm run up` pulls the official `temporalio/ui` and `temporalio/temporal` images at pinned versions and runs them unmodified.
- The workflows run on the published Temporal TypeScript SDK. Temporal is published under the MIT license.
- The UI container sets `TEMPORAL_CSRF_COOKIE_INSECURE=true`, a documented setting that `temporal server start-dev` also sets, so the browser keeps the CSRF cookie over plain HTTP. The CSRF check itself stays on.
- The scenarios, drivers, store workflows, gate and scripts were written for this example and hold synthetic data only. Riley and the store are invented.
- `scripts/run-ids.mjs` and the structure of `attest.server.ts`, `scripts/run-tests.mjs` and `scripts/export-run.mjs` follow the Gas Town Wasteland example in this repository.
