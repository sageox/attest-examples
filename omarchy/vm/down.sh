#!/usr/bin/env bash
#
# Stops every VM a run of this example left behind and deletes its temporary
# directories. A run that ends normally leaves nothing; this is for a run that
# was killed. It also stops the VMs of a run still in progress. The base image
# is kept: it is a cache, removed by deleting its directory.
#
#   down.sh
set -euo pipefail
# Keep the optional invocation identifier a single path component.
[[ ${ATTEST_EXAMPLE_INVOCATION:-} != *'/'* ]] || exit 2
here=$(cd -- "$(dirname -- "$0")" && pwd)
tmp=${TMPDIR:-/tmp}
tmp=${tmp%/}
shopt -s nullglob
# run-omarchy.sh keeps each run's VM directories under one attest-omarchy-run.*
# Automatic teardown belongs to one invocation. Only explicit down sweeps
# leftovers from other invocations, including manually started runs.
prefix="attest-omarchy-run.${ATTEST_EXAMPLE_INVOCATION:+$ATTEST_EXAMPLE_INVOCATION.}"
for root in "$tmp/$prefix"*/; do
  # The temporary directory can be shared (/tmp when TMPDIR is unset): leave
  # alone whatever another user put there under the same name.
  [[ -O $root && ! -L ${root%/} ]] || continue
  for vm in "$root"*/; do
    "$here/stop-overlay.sh" "$vm"
  done
  rm -rf "$root"
done
if [[ -n ${ATTEST_EXAMPLE_INVOCATION:-} ]]; then
  echo "down: cleaned up this Omarchy run"
  exit 0
fi
# Older and standalone sessions unpacked bundles directly in the temp dir.
for bundle in "$tmp"/attest-omarchy-session-*/; do
  [[ -O $bundle && ! -L ${bundle%/} ]] && rm -rf "$bundle"
done
echo "down: no Omarchy VM of this example is left"
