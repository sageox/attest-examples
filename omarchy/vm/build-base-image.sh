#!/usr/bin/env bash
#
# Builds the Omarchy base image this example's scenarios boot from: the
# official aarch64 ISO installed unattended into a qcow2 on an Apple Silicon
# Mac. Every run later boots a throwaway overlay of it, so this runs once per
# Omarchy version.
#
#   build-base-image.sh <omarchy-<version>-aarch64.iso> [out_dir]
#
# Adapted from Omarchy's own unattended install test (omacom/omarchy-iso,
# test/arm64-install and build_cidata in test/integration.d/base-test.sh):
# the same cidata answers and the same unlock-the-disk-by-OCR loop, changed
# for macOS: HVF instead of KVM, Homebrew's edk2 firmware, BSD userland.
#
# Needs: brew install qemu tesseract mtools dosfstools (jq and openssl too).
# Env: STOP_AFTER=install leaves the installed VM running, unprovisioned, and
#      prints how to reach it. SMP (6), MEM (8G), DISK_GB (40),
#      TIMEOUT (install + first boot, seconds, 2400).
set -euo pipefail
[[ $# -ge 1 && $# -le 2 ]] || { sed -n '2,19p' "$0" >&2; exit 2; }
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo "build-base-image: needs an Apple Silicon Mac" >&2; exit 1; }
for tool in qemu-system-aarch64 qemu-img tesseract mcopy mkfs.vfat jq openssl ssh-keygen; do
  command -v "$tool" >/dev/null || { echo "build-base-image: $tool is missing (see the header)" >&2; exit 1; }
done

iso=$(cd -- "$(dirname -- "$1")" && pwd)/$(basename -- "$1")
[[ -f $iso ]] || { echo "build-base-image: no ISO at $iso" >&2; exit 1; }
out=${2:-$HOME/.cache/attest-omarchy/$(basename -- "$iso" .iso)}
if [[ -e $out/base.qcow2 ]]; then
  echo "build-base-image: $out/base.qcow2 exists; remove $out to rebuild" >&2; exit 1
fi
mkdir -p "$out/shots"
qemu_share=$(cd -- "$(dirname -- "$(command -v qemu-system-aarch64)")/../share/qemu" && pwd)
firmware_code=$qemu_share/edk2-aarch64-code.fd
firmware_vars=$qemu_share/edk2-arm-vars.fd

# Short and under /tmp: macOS caps a unix socket path at 104 bytes, and the
# QMP socket lives here.
state=$(mktemp -d /tmp/omarchy-base.XXXXXX)
keep_running=false
cleanup() {
  local status=$? pid
  if [[ $keep_running == false && -f $state/qemu.pid ]]; then
    pid=$(cat "$state/qemu.pid")
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
  fi
  [[ $keep_running == true ]] || rm -rf "$state"
  exit "$status"
}
trap cleanup EXIT

# --- answers ---------------------------------------------------------------
# A throwaway test machine's fixture, not a secret: Omarchy encrypts every
# install, so the disk needs a password, and provisioning turns on
# passwordless boot so runs never type it. Lowercase letters only, because the
# unlock loop types it as one QEMU key code per character.
GUEST_USER=omarchy GUEST_PASSWORD=omarchy GUEST_HOSTNAME=omarchy-attest
DISK_GB=${DISK_GB:-40}
ssh_key=$out/id_ed25519
ssh-keygen -q -t ed25519 -N '' -C attest-omarchy -f "$ssh_key"

cidata=$state/cidata
mkdir -p "$cidata"
hash=$(openssl passwd -6 "$GUEST_PASSWORD")
password_json=$(jq -Rn --arg v "$GUEST_PASSWORD" '$v')
hash_json=$(jq -Rn --arg v "$hash" '$v')
mib=$((1024 * 1024)) gib=$((1024 * 1024 * 1024))
boot_start=$mib boot_size=$((2 * gib))
main_start=$((boot_start + boot_size))
main_size=$((DISK_GB * gib - main_start - mib))

# The encryption password sits at the top level of the credentials because
# that is where the installer reads it; without it the install stops before
# touching the disk (Omarchy manual, "Unattended Installs").
cat >"$cidata/user_credentials.json" <<EOF
{
    "encryption_password": $password_json,
    "root_enc_password": $hash_json,
    "users": [
        { "enc_password": $hash_json, "groups": [], "sudo": true, "username": "$GUEST_USER" }
    ]
}
EOF

# The obj_id of the main partition is repeated in disk_encryption: archinstall
# encrypts partitions by identity, not by path.
cat >"$cidata/user_configuration.json" <<EOF
{
    "app_config": null,
    "archinstall-language": "English",
    "auth_config": {},
    "audio_config": { "audio": "pipewire" },
    "bootloader_config": { "bootloader": "Limine", "uki": false, "removable": false },
    "custom_commands": [],
    "omarchy_install": {
        "mode": "full_disk",
        "defer_provisioning": false,
        "target_mount": "/mnt",
        "boot": { "esp_mount": "/boot", "esp_path": "/EFI/limine", "efi_binary": "limine_aa64.efi", "enable_fallback": true },
        "storage": { "kernel": "linux-omarchy" }
    },
    "disk_config": {
        "config_type": "default_layout",
        "device_modifications": [
            {
                "device": "/dev/vda",
                "partitions": [
                    {
                        "btrfs": [], "dev_path": null, "flags": [ "boot", "esp" ], "fs_type": "fat32",
                        "mount_options": [], "mountpoint": "/boot",
                        "obj_id": "ea21d3f2-82bb-49cc-ab5d-6f81ae94e18d",
                        "size": { "sector_size": { "unit": "B", "value": 512 }, "unit": "B", "value": $boot_size },
                        "start": { "sector_size": { "unit": "B", "value": 512 }, "unit": "B", "value": $boot_start },
                        "status": "create", "type": "primary"
                    },
                    {
                        "btrfs": [
                            { "mountpoint": "/", "name": "@" },
                            { "mountpoint": "/home", "name": "@home" },
                            { "mountpoint": "/var/log", "name": "@log" },
                            { "mountpoint": "/var/cache/pacman/pkg", "name": "@pkg" }
                        ],
                        "dev_path": null, "flags": [], "fs_type": "btrfs",
                        "mount_options": [ "noatime", "compress=zstd:1" ], "mountpoint": null,
                        "obj_id": "8c2c2b92-1070-455d-b76a-56263bab24aa",
                        "size": { "sector_size": { "unit": "B", "value": 512 }, "unit": "B", "value": $main_size },
                        "start": { "sector_size": { "unit": "B", "value": 512 }, "unit": "B", "value": $main_start },
                        "status": "create", "type": "primary"
                    }
                ],
                "wipe": true
            }
        ],
        "disk_encryption": {
            "encryption_type": "luks", "lvm_volumes": [], "iter_time": 2000,
            "partitions": [ "8c2c2b92-1070-455d-b76a-56263bab24aa" ],
            "encryption_password": $password_json
        }
    },
    "hostname": "$GUEST_HOSTNAME",
    "kernels": [ "linux-omarchy" ],
    "network_config": { "type": "iso" },
    "ntp": true,
    "parallel_downloads": 8,
    "script": null,
    "services": [],
    "swap": true,
    "timezone": "UTC",
    "locale_config": { "kb_layout": "us", "sys_enc": "UTF-8", "sys_lang": "en_US.UTF-8" },
    "mirror_config": {
        "custom_repositories": [],
        "custom_servers": [ { "url": "https://arm-mirror.omarchy.org/\$arch/\$repo" } ],
        "mirror_regions": {},
        "optional_repositories": []
    },
    "packages": [ "base-devel", "git", "omarchy-keyring", "omarchy-settings", "omarchy" ],
    "profile_config": { "gfx_driver": null, "greeter": null, "profile": {} },
    "version": "3.0.9"
}
EOF
echo true >"$cidata/user_encrypt_installation.txt"
cp "$ssh_key.pub" "$cidata/authorized_keys"
# The live ISO's own cloud-init reads the same drive; these keep it from
# creating a default user (omarchy-iso's cidata_cloud_init says why).
printf 'instance-id: attest-omarchy\n' >"$cidata/meta-data"
printf '#cloud-config\nusers: []\ndisable_root: false\nssh_authorized_keys:\n  - %s\n' "$(cat "$ssh_key.pub")" >"$cidata/user-data"
dd if=/dev/zero of="$state/cidata.img" bs=1m count=4 2>/dev/null
mkfs.vfat -n CIDATA "$state/cidata.img" >/dev/null
mcopy -i "$state/cidata.img" "$cidata"/* ::/

# --- machine ---------------------------------------------------------------
qemu-img create -q -f qcow2 "$out/base.qcow2" "${DISK_GB}G"
# The firmware's variables travel with the disk: the installer writes its boot
# entry there. (It also writes the fallback EFI/BOOT path, so fresh variables
# would still boot.)
cp "$firmware_vars" "$out/vars.fd"
port=$((20000 + RANDOM % 10000))
echo "$port" >"$state/ssh.port"
: >"$out/serial.log"
# The empty disk is first in the boot order: the firmware falls through to the
# ISO now and finds Limine there after the install. virtio-gpu has no 3D: the
# desktop renders in software, as it does in Omarchy's own CI.
qemu-system-aarch64 -machine virt,gic-version=3,acpi=on -accel hvf -cpu host \
  -smp "${SMP:-6}" -m "${MEM:-8G}" \
  -drive "if=pflash,format=raw,readonly=on,file=$firmware_code" -drive "if=pflash,format=raw,file=$out/vars.fd" \
  -drive "file=$out/base.qcow2,format=qcow2,if=none,id=target" -device virtio-blk-pci,drive=target,bootindex=0 \
  -device virtio-scsi-pci -drive "file=$iso,format=raw,if=none,id=iso,media=cdrom,readonly=on" \
  -device scsi-cd,drive=iso,bootindex=1 \
  -device qemu-xhci -device usb-kbd -device usb-tablet \
  -drive "file=$state/cidata.img,format=raw,if=none,id=cidata" -device usb-storage,drive=cidata \
  -device virtio-gpu-pci,xres=1920,yres=1080 -device virtio-rng-pci \
  -netdev "user,id=net,hostfwd=tcp:127.0.0.1:$port-:22" -device virtio-net-pci,netdev=net \
  -serial "file:$out/serial.log" -display none \
  -qmp "unix:$state/qmp.sock,server,nowait" -pidfile "$state/qemu.pid" -daemonize

qmp() { # one QMP command, as JSON
  python3 -I - "$state/qmp.sock" "$1" <<'PY'
import json, socket, sys
s = socket.socket(socket.AF_UNIX); s.settimeout(20); s.connect(sys.argv[1]); f = s.makefile("rw")
f.readline()
for command in ({"execute": "qmp_capabilities"}, json.loads(sys.argv[2])):
    f.write(json.dumps(command) + "\n"); f.flush()
    while "return" not in (reply := json.loads(f.readline())):
        if "error" in reply: sys.exit(reply["error"]["desc"])
PY
}
screen() { # file -> the text on the screen
  qmp "{\"execute\":\"screendump\",\"arguments\":{\"filename\":\"$1\",\"format\":\"png\"}}" 2>/dev/null || return 0
  tesseract "$1" - 2>/dev/null | grep -v '^[[:space:]]*$' || true
}
# Every boot of the installed system asks for the disk passphrase until
# provisioning turns on passwordless boot. Types it on the prompt's own words,
# or on the logo alone twice running (OCR reads it as OMARCHS and the like),
# since the splash before the prompt drops keys. As omarchy-iso does.
logo_ticks=0
unlock_disk() { # the text on the screen; returns 0 when it typed the passphrase
  local key words=${1//[^[:alpha:]]/}
  if (( ${#words} <= 10 )) && ! grep -qiE 'login|reboot|install|error|panic|shell|grub|limine|boot|root|archiso' <<<"$1"; then
    local needed=2
    [[ -n $words ]] || needed=4
    (( ++logo_ticks >= needed )) || return 1
  elif ! grep -qiE 'password is required|enter passphrase|unlocking' <<<"$1"; then
    logo_ticks=0
    return 1
  fi
  logo_ticks=0
  echo "  unlocking the disk"
  for key in $(grep -o . <<<"$GUEST_PASSWORD") ret; do
    qmp "{\"execute\":\"send-key\",\"arguments\":{\"keys\":[{\"type\":\"qcode\",\"data\":\"$key\"}]}}"
  done
  return 0
}
guest() { # a command, run on the installed system as its user
  ssh -n -i "$ssh_key" -p "$port" -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null -o ConnectTimeout=3 -o LogLevel=ERROR "$GUEST_USER@127.0.0.1" "$@"
}

# --- install and first boot ------------------------------------------------
echo "build-base-image: installing $(basename -- "$iso") into $out (SSH port $port)"
start=$(date +%s) timeout=${TIMEOUT:-2400} boot_timeout=300
tick=0 greeter_ticks=0 unlock_attempts=0 next_unlock=0 first_boot_at=""
until guest true 2>/dev/null; do
  elapsed=$(( $(date +%s) - start ))
  kill -0 "$(cat "$state/qemu.pid")" 2>/dev/null || { echo "build-base-image: qemu exited after $elapsed s" >&2; exit 1; }
  if [[ -z $first_boot_at ]] && grep -aqE 'starting Boot.*"(Limine|Omarchy Boot)"' "$out/serial.log" 2>/dev/null; then
    first_boot_at=$elapsed
    echo "  $elapsed s: installed system started; waiting for first boot"
  fi
  if [[ -n $first_boot_at ]] && (( elapsed - first_boot_at > boot_timeout )); then
    screen "$out/shots/timeout.png" | tail -n 12 >&2
    echo "build-base-image: installed system did not reach SSH within $boot_timeout s of reboot" >&2; exit 1
  fi
  if (( elapsed > timeout )); then
    screen "$out/shots/timeout.png" | tail -n 12 >&2
    echo "build-base-image: no installed system on SSH after $timeout s" >&2; exit 1
  fi
  if [[ -n $first_boot_at ]] || (( ++tick % 2 == 0 )); then
    shot=$out/shots/$(printf '%04d' "$elapsed").png
    text=$(screen "$shot")
    echo "  $elapsed s: $(tail -n 2 <<<"$text" | tr '\n' ' ' | cut -c1-120)"
    if grep -qiE 'installation stopped|exited with status|^[1-9][0-9]* root@' <<<"$text"; then
      cp "$shot" "$out/shots/halted.png"
      echo "$text" >&2
      echo "build-base-image: the installer stopped after $elapsed s (shots/halted.png)" >&2; exit 1
    fi
    if [[ -z $first_boot_at ]] && grep -qiE 'Press Return to Start Install|Start Install|Select keyboard layout' <<<"$text"; then
      if (( ++greeter_ticks >= 2 )); then
        cp "$shot" "$out/shots/greeter.png"
        echo "build-base-image: the interactive installer came up, so the cidata drive was missed (shots/greeter.png)" >&2; exit 1
      fi
    else
      greeter_ticks=0
    fi
    if grep -qi 'Reboot Now' <<<"$text"; then
      echo "  $elapsed s: the installer is done; rebooting"
      qmp '{"execute":"send-key","arguments":{"keys":[{"type":"qcode","data":"ret"}]}}'
    fi
    if [[ -n $first_boot_at ]] && (( elapsed >= next_unlock )); then
      (( unlock_attempts < 5 )) || { cp "$shot" "$out/shots/luks-stuck.png"; echo "build-base-image: the disk did not unlock after 5 attempts" >&2; exit 1; }
      if unlock_disk "$text"; then
        (( ++unlock_attempts ))
        next_unlock=$(( elapsed + 15 ))
      fi
    fi
  fi
  if [[ -n $first_boot_at ]]; then sleep 3; else sleep 10; fi
done
echo "build-base-image: installed and on SSH after $(( $(date +%s) - start )) s"

if [[ ${STOP_AFTER:-} == install ]]; then
  keep_running=true
  echo "build-base-image: left running. QMP: $state/qmp.sock  PID: $(cat "$state/qemu.pid")"
  echo "  ssh -i $ssh_key -p $port -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null $GUEST_USER@127.0.0.1"
  exit 0
fi

# --- provisioning ----------------------------------------------------------
guest 'timeout 180 systemctl is-system-running --wait' >/dev/null || true
ssh -i "$ssh_key" -p "$port" -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=no \
  -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR "$GUEST_USER@127.0.0.1" bash -s -- "$GUEST_PASSWORD" \
  <"$(dirname -- "$0")/provision-guest.sh" | tee "$out/packages.txt"
echo "build-base-image: provisioned"

# A clean poweroff, so the image is not a disk caught mid-write.
guest 'sudo systemctl poweroff' >/dev/null 2>&1 || true
pid=$(cat "$state/qemu.pid")
for _ in $(seq 1 120); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
kill -0 "$pid" 2>/dev/null && { echo "build-base-image: the VM did not power off" >&2; exit 1; }
# Runs boot overlays on it; read-only so nothing writes the base by mistake.
chmod a-w "$out/base.qcow2"
echo "build-base-image: done: $out/base.qcow2"
