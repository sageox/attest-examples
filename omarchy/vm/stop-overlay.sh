#!/usr/bin/env bash
#
# Stops the VM boot-overlay.sh started in a run directory and deletes the
# directory, its disk overlay and its socket directory. Safe to repeat, and
# safe on a directory whose boot failed part-way.
#
#   stop-overlay.sh <run_dir>
set -euo pipefail
[[ $# -eq 1 ]] || { sed -n '2,7p' "$0" >&2; exit 2; }
run=$1
[[ -d $run ]] || exit 0
if [[ -s $run/qemu.pid ]]; then
  pid=$(cat "$run/qemu.pid")
  # The disk is thrown away, so there is nothing to shut down cleanly. SIGKILL
  # after 5 s: a QEMU that ignores SIGTERM must not outlive the run.
  kill "$pid" 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  kill -9 "$pid" 2>/dev/null || true
fi
if [[ -L $run/qmp.sock ]]; then
  sock_dir=$(dirname -- "$(readlink "$run/qmp.sock")")
  # The shared SSH connection usually ends with the VM; make sure of it.
  ssh -o ControlPath="$sock_dir/ssh.ctl" -O exit attest-omarchy 2>/dev/null || true
  rm -rf "$sock_dir"
fi
rm -rf "$run"
