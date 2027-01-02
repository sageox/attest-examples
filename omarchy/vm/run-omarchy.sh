#!/usr/bin/env bash
#
# Runs this project's scenarios from this machine, each in its own throwaway
# Omarchy VM. Attest runs here; the session backend
# (../vm-per-session-provider.ts) boots a VM per session and deletes it when
# the session ends.
#
#   run-omarchy.sh [attest exec args...]
#
# Runs `attest compile` and `attest exec` from this project's node_modules,
# leaves the run under .attest/runs/ and its id in .attest/last-test.json
# ({"runs": ["run_..."]}, which `npm run export` reads). Exits with attest's
# exit code.
#
# Env: BASE_DIR (the build-base-image.sh output, default
# ~/.cache/attest-omarchy/omarchy-4.6.0-aarch64); ATTEST_SESSIONS or
# `--sessions <n>` (VMs at once, attest's default is 4); boot-overlay.sh's
# SMP, MEM and BOOT_TIMEOUT, per VM. The defaults take up to 16 CPUs and 32 GB.
set -euo pipefail
# Keep the optional invocation identifier a single path component.
[[ ${ATTEST_EXAMPLE_INVOCATION:-} != *'/'* ]] || exit 2
[[ ${1:-} != -h && ${1:-} != --help ]] || { sed -n '2,18p' "$0"; exit 0; }
here=$(cd -- "$(dirname -- "$0")" && pwd)
project=$(cd -- "$here/.." && pwd)
attest=$project/node_modules/.bin/attest
[[ -x $attest ]] || { echo "run-omarchy: no $attest; run npm install first" >&2; exit 1; }

# Every VM's directory lives under this one, so whatever happens to attest
# (a crash, Ctrl-C) no VM outlives this script.
OMARCHY_VM_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/attest-omarchy-run.${ATTEST_EXAMPLE_INVOCATION:+$ATTEST_EXAMPLE_INVOCATION.}XXXXXX")
export OMARCHY_VM_ROOT
# shellcheck disable=SC2329 # called by the EXIT trap
stop_vms() {
  for vm in "$OMARCHY_VM_ROOT"/*/; do
    [[ -d $vm ]] && "$here/stop-overlay.sh" "$vm"
  done
  rm -rf "$OMARCHY_VM_ROOT"
}
trap stop_vms EXIT

started=$(date +%s)
cd -- "$project"
mkdir -p .attest
# Written empty first: if this script dies, an earlier test's runs must not
# be taken for this one's.
echo '{"runs": []}' >.attest/last-test.json
echo "run-omarchy: attest exec $*" >&2
# attest's output is copied to a file to read this run's id from. That makes
# its stdout a pipe, and attest skips its live dashboard without a terminal,
# so ask for the dashboard when a person is watching.
serve=
[[ -t 1 && " $* " != *" --serve "* && " $* " != *" --no-serve "* ]] && serve=1
status=0
# TMPDIR: Attest keeps each session's captured screens there, so they are swept with the VMs.
# shellcheck disable=SC2086 # ${serve:+--serve} is one word or none
"$attest" compile --strict >&2 && TMPDIR=$OMARCHY_VM_ROOT "$attest" exec "$@" ${serve:+--serve} | tee "$OMARCHY_VM_ROOT/exec.out" || status=$?

# The id attest printed, not the newest directory under .attest/runs: another
# test running beside this one writes its run there too.
latest=$(sed -n 's/^run \(run_[A-Za-z0-9_-]*\): started$/\1/p' "$OMARCHY_VM_ROOT/exec.out" 2>/dev/null | head -1 || true)
if [[ -n $latest ]]; then
  echo "{\"runs\": [\"$latest\"]}" >.attest/last-test.json
  echo "run-omarchy: run at $project/.attest/runs/$latest ($(( $(date +%s) - started )) s)" >&2
  echo "run-omarchy: open it with: npm run report -- $latest" >&2
else
  echo "run-omarchy: attest wrote no run directory" >&2
fi
exit "$status"
