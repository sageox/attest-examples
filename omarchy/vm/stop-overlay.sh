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
  # A directory left by a killed run can be old enough for its PID to belong
  # to another program by now. Only the QEMU started with this directory's
  # pidfile is signalled.
  if ps -ww -o command= -p "$pid" 2>/dev/null | grep -qF -- "$(basename -- "$run")/qemu.pid"; then
    # The disk is thrown away, so there is nothing to shut down cleanly. SIGKILL
    # after 5 s: a QEMU that ignores SIGTERM must not outlive the run.
    kill "$pid" 2>/dev/null || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
    kill -9 "$pid" 2>/dev/null || true
  fi
fi
if [[ -L $run/qmp.sock ]]; then
  sock_dir=$(dirname -- "$(readlink "$run/qmp.sock")")
  # The link's target is deleted, so it is trusted only when it is what
  # boot-overlay.sh makes: a directory of this user's, directly under /tmp.
  if [[ $sock_dir =~ ^/tmp/omarchy-run\.[A-Za-z0-9]+$ && -d $sock_dir && ! -L $sock_dir && -O $sock_dir ]]; then
    # The shared SSH connection usually ends with the VM; make sure of it.
    ssh -o ControlPath="$sock_dir/ssh.ctl" -O exit attest-omarchy 2>/dev/null || true
    rm -rf "$sock_dir"
  fi
fi
rm -rf "$run"
