#!/usr/bin/env bash
#
# Stops every VM a run of this example left behind and deletes its temporary
# directories. A run that ends normally leaves nothing; this is for a run that
# was killed. It also stops the VMs of a run still in progress. The base image
# is kept: it is a cache, removed by deleting its directory.
#
#   down.sh
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
tmp=${TMPDIR:-/tmp}
tmp=${tmp%/}
shopt -s nullglob
# run-omarchy.sh keeps each run's VM directories under one attest-omarchy-run.*
for root in "$tmp"/attest-omarchy-run.*/; do
  # The temporary directory can be shared (/tmp when TMPDIR is unset): leave
  # alone whatever another user put there under the same name.
  [[ -O $root && ! -L ${root%/} ]] || continue
  for vm in "$root"*/; do
    "$here/stop-overlay.sh" "$vm"
  done
  rm -rf "$root"
done
# The session bundles the backend unpacked (vm-per-session-provider.ts).
for bundle in "$tmp"/attest-omarchy-session-*/; do
  [[ -O $bundle && ! -L ${bundle%/} ]] && rm -rf "$bundle"
done
echo "down: no Omarchy VM of this example is left"
