#!/usr/bin/env bash
#
# Readies this machine for a run: checks the host tools, and builds the
# Omarchy base image when there is none yet. Does nothing when the image
# exists, so it is safe to repeat. No VM is left running: each session boots
# its own.
#
#   up.sh
#
# Env: BASE_DIR (the base image directory, default
# ~/.cache/attest-omarchy/omarchy-4.6.0-aarch64); OMARCHY_ISO (an ISO already
# on disk; otherwise the 6 GB ISO is downloaded next to the image and checked
# against its published SHA-256). build-base-image.sh lists what a build needs.
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
version=omarchy-4.6.0-aarch64
cache=$HOME/.cache/attest-omarchy
base=${BASE_DIR:-$cache/$version}

[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo "up: needs an Apple Silicon Mac (the VMs run on QEMU with HVF)" >&2; exit 1; }
for tool in qemu-system-aarch64 qemu-img ssh; do
  command -v "$tool" >/dev/null || { echo "up: $tool is missing: brew install qemu" >&2; exit 1; }
done
if [[ -e $base/base.qcow2 ]]; then
  # build-base-image.sh makes the disk read-only as its last step, after
  # provisioning and a clean poweroff. A writable disk is a build that stopped
  # part-way, and must not be booted as if it were the image.
  if [[ -w $base/base.qcow2 ]]; then
    echo "up: $base holds a build that did not finish (its shots/ show where it stopped); remove it and run up again" >&2
    exit 1
  fi
  echo "up: base image ready at $base"
  exit 0
fi

iso=${OMARCHY_ISO:-$cache/$version.iso}
if [[ ! -f $iso ]]; then
  mkdir -p "$(dirname -- "$iso")"
  echo "up: downloading $version.iso (6 GB)" >&2
  # .part, so an interrupted download is never taken for the ISO.
  curl -fL --progress-bar -o "$iso.part" "https://iso.omarchy.org/$version.iso"
  want=$(curl -fsSL "https://iso.omarchy.org/$version.iso.sha256" | cut -d' ' -f1)
  got=$(shasum -a 256 "$iso.part" | cut -d' ' -f1)
  [[ -n $want && $got == "$want" ]] || { rm -f "$iso.part"; echo "up: the downloaded ISO does not match its published SHA-256" >&2; exit 1; }
  mv -f "$iso.part" "$iso"
fi
exec "$here/build-base-image.sh" "$iso" "$base"
