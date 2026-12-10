#!/usr/bin/env bash
#
# Boots a throwaway copy of the Omarchy base image and waits until its
# desktop is up and reachable over SSH. The base image is never written: the
# run's disk is a qcow2 overlay on it, deleted with the run directory.
#
#   boot-overlay.sh <base_dir> <run_dir>
#
# Leaves the VM running and writes into run_dir: qemu.pid, qmp.sock,
# ssh.port, ssh (a wrapper: `ssh <command> [args...]` runs that argv in the
# guest's graphical session), and serial.log. SSH is forwarded on 127.0.0.1
# only. Stop it and delete run_dir with: stop-overlay.sh <run_dir>.
#
# Env: SMP (4), MEM (8G), BOOT_TIMEOUT (seconds, 300).
set -euo pipefail
[[ $# -eq 2 ]] || { sed -n '2,14p' "$0" >&2; exit 2; }
base=$(cd -- "$1" && pwd)
mkdir -p "$2"
run=$(cd -- "$2" && pwd)
[[ -f $base/base.qcow2 && -f $base/vars.fd && -f $base/id_ed25519 ]] || { echo "boot-overlay: $base is not a base image directory" >&2; exit 1; }
# The build makes the disk read-only as its last step (see up.sh).
[[ ! -w $base/base.qcow2 ]] || { echo "boot-overlay: the base image build in $base did not finish" >&2; exit 1; }
qemu_share=$(cd -- "$(dirname -- "$(command -v qemu-system-aarch64)")/../share/qemu" && pwd)

# QMP's socket path must stay under macOS's 104-byte unix socket limit, so it
# lives in a short /tmp directory and run_dir gets a symlink to it.
sock_dir=$(mktemp -d /tmp/omarchy-run.XXXXXX)
ln -sfn "$sock_dir/qmp.sock" "$run/qmp.sock"
qemu-img create -q -f qcow2 -b "$base/base.qcow2" -F qcow2 "$run/disk.qcow2"
cp "$base/vars.fd" "$run/vars.fd"
: >"$run/serial.log"
# Several of these boot at once, so the port is claimed by QEMU itself: its
# bind on the forwarded port is atomic, and a taken port makes it exit before
# it daemonizes. Probing for a free port first would race the other boots.
port=
for _ in 1 2 3 4 5 6 7 8 9 10; do
  try=$((20000 + RANDOM % 10000))
  # 4 CPUs: the desktop renders in software, and four VMs (attest exec's
  # default session count) at 4 each still fit an 18-core Mac.
  if qemu-system-aarch64 -machine virt,gic-version=3,acpi=on -accel hvf -cpu host \
    -smp "${SMP:-4}" -m "${MEM:-8G}" \
    -drive "if=pflash,format=raw,readonly=on,file=$qemu_share/edk2-aarch64-code.fd" -drive "if=pflash,format=raw,file=$run/vars.fd" \
    -drive "file=$run/disk.qcow2,format=qcow2,if=none,id=disk" -device virtio-blk-pci,drive=disk,bootindex=0 \
    -device qemu-xhci -device usb-kbd -device usb-tablet \
    -device virtio-gpu-pci,xres=1920,yres=1080 -device virtio-rng-pci \
    -netdev "user,id=net,hostfwd=tcp:127.0.0.1:$try-:22" -device virtio-net-pci,netdev=net \
    -serial "file:$run/serial.log" -display none \
    -qmp "unix:$sock_dir/qmp.sock,server,nowait" -pidfile "$run/qemu.pid" -daemonize 2>"$run/qemu.err"; then
    port=$try
    break
  fi
  grep -q 'host forwarding rule' "$run/qemu.err" || break
done
[[ -n $port ]] || { echo "boot-overlay: qemu did not start: $(cat "$run/qemu.err")" >&2; exit 1; }
echo "$port" >"$run/ssh.port"

# Runs an argv in the guest inside the user's graphical session: SSH alone
# lands outside it, without the Wayland and Hyprland variables hyprctl and
# grim need. sshd hands the guest's shell one string, so each argument is
# single-quoted here and arrives intact, spaces and quotes included.
#
# Every command rides one long-lived connection (the control socket, opened
# below). QEMU's user-mode network resets some of several connections opened
# at once, and a state read alone runs five tools in parallel. sshd allows 10
# sessions per connection; ssh opens a connection of its own beyond that.
printf '#!/usr/bin/env bash\nkey=%q port=%q ctl=%q\n' "$base/id_ed25519" "$port" "$sock_dir/ssh.ctl" >"$run/ssh"
cat >>"$run/ssh" <<'EOF'
[[ $# -gt 0 || -n ${master:-} ]] || { echo "usage: ssh <command> [args...]" >&2; exit 2; }
argv=
for arg in "$@"; do argv+=" '${arg//\'/\'\\\'\'}'"; done
exec ssh -i "$key" -p "$port" -o ControlPath="$ctl" ${master:+-o ControlMaster=yes -N -f} -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=no \
  -o UserKnownHostsFile=/dev/null -o ConnectTimeout=3 -o LogLevel=ERROR omarchy@127.0.0.1 \
  'export XDG_RUNTIME_DIR=/run/user/$(id -u)
   export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus
   export HYPRLAND_INSTANCE_SIGNATURE=$(ls -t $XDG_RUNTIME_DIR/hypr 2>/dev/null | head -1)
   export WAYLAND_DISPLAY=$(cd $XDG_RUNTIME_DIR && ls -d wayland-* 2>/dev/null | grep -v lock | head -1)
   export YDOTOOL_SOCKET=/run/ydotoold/socket
   export OMARCHY_PATH=/usr/share/omarchy PATH=/usr/share/omarchy/bin:$PATH
   '"${argv:+exec$argv}"
EOF
chmod +x "$run/ssh"

start=$(date +%s)
# Up means Omarchy's bar is drawn, not merely that Hyprland answers: the bar
# starts a moment later, and a session begins the instant this returns.
# `master=1` opens the shared connection instead of running a command; it
# succeeds once sshd answers. Detached from this script's output so a caller
# reading it is not kept waiting by the connection.
until { [[ -S $sock_dir/ssh.ctl ]] || master=1 "$run/ssh" >/dev/null 2>&1 </dev/null; } &&
  "$run/ssh" hyprctl -j layers 2>/dev/null | grep -q '"omarchy-bar"'; do
  kill -0 "$(cat "$run/qemu.pid")" 2>/dev/null || { echo "boot-overlay: qemu exited" >&2; exit 1; }
  (( $(date +%s) - start < ${BOOT_TIMEOUT:-300} )) || { echo "boot-overlay: no desktop after ${BOOT_TIMEOUT:-300} s" >&2; exit 1; }
  sleep 2
done
echo "boot-overlay: desktop up after $(( $(date +%s) - start )) s (SSH port $port)"
