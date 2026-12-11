#!/usr/bin/env bash
# A disposable Home Assistant OS virtual machine for the BDD suite's
# `supervised` slot: the scenarios that need the Supervisor (apps, storage,
# hardware, OS backups and updates), which the Docker containers do not have.
#
#   scripts/haos.sh up      boot the VM and its sidecars; the first run downloads HA OS,
#                           onboards an owner and keeps a snapshot (idempotent)
#   scripts/haos.sh down    stop the VM and sidecars and DELETE the VM's state
#   scripts/haos.sh reset   stop, revert every disk to the onboarded snapshot, boot
#   scripts/haos.sh status  whether it runs, on which Core version, at which URL
#
# Environment (all optional):
#   HA_PROJECT     names this VM's state dir and sidecar project, like scripts/ha.sh
#   HAOS_PORT      first of a band of host ports (default 8300):
#                    +0 Home Assistant (all interfaces: the BDD session VM dials the LAN address)
#                    +5 the NAS sidecar's SMB port (127.0.0.1 only; the VM sees it as 10.0.2.100:445)
#                    +6 the app-forge sidecar (all interfaces: Supervisor clones from it, the
#                       session's browser publishes releases on it)
#                    +9 QEMU's own forward to Core (127.0.0.1 only; see ha/haos/relay.mjs)
#   HAOS_CPUS / HAOS_MEMORY_MB   VM size (default 4 / 4096)
#   DOCKER_CONTEXT which Docker daemon runs the sidecars
#
# Exit codes: 0 ok, 1 failure, 2 usage error.
set -euo pipefail

# Pinned like scripts/ha.sh pins the containers. HA OS 18.4 is the stable
# channel's generic-aarch64 release; its digest is GitHub's for the asset.
readonly HAOS_VERSION='18.4'
readonly HAOS_SHA256='1616dd368542591f7b144fc4b21fae51c8d1d23b4545a5b3904011d11ed724a3'
readonly CORE_VERSION="${HA_VERSION:-2026.11.0}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
readonly SCRIPT_DIR REPO_ROOT
readonly FIXTURE="${REPO_ROOT}/ha/haos/haos-fixture.mjs"
readonly COMPOSE_FILE="${REPO_ROOT}/ha/haos/compose.yaml"
readonly PROJECT="${HA_PROJECT:-attest-example-homeassistant}"
# Not .ha/<project>/: `scripts/ha.sh down` deletes that dir, and a container
# reset must never pull the disk out from under a running VM.
readonly STATE_DIR="${REPO_ROOT}/.ha/haos/${PROJECT}"
# QEMU's control socket must fit a Unix socket path (104 bytes on macOS). A deep
# checkout under .ha/haos/<project>/ does not, so it lives in /tmp, keyed to the
# state dir so two projects never share one.
readonly QMP_SOCK="/tmp/haos-$(printf '%s' "${STATE_DIR}" | shasum | cut -c1-10).qmp"
readonly CACHE_DIR="${REPO_ROOT}/.ha/cache"
readonly IMAGE_NAME="haos_generic-aarch64-${HAOS_VERSION}.qcow2"
readonly IMAGE="${CACHE_DIR}/${IMAGE_NAME}"

readonly PORT="${HAOS_PORT:-8300}"
readonly NAS_PORT=$((PORT + 5))
readonly FORGE_PORT=$((PORT + 6))
readonly VM_PORT=$((PORT + 9))
readonly CPUS="${HAOS_CPUS:-4}"
readonly MEMORY_MB="${HAOS_MEMORY_MB:-4096}"
# Host-side origin for this script's own REST calls: QEMU's forward itself,
# so onboarding never depends on the relay.
readonly LOCAL_ORIGIN="http://127.0.0.1:${VM_PORT}"

readonly QEMU='/opt/homebrew/bin/qemu-system-aarch64'
readonly QEMU_SHARE='/opt/homebrew/share/qemu'
export HAOS_PORT="${PORT}" HAOS_NAS_PORT="${NAS_PORT}" HAOS_FORGE_PORT="${FORGE_PORT}"

log() { printf 'haos: %s\n' "$*" >&2; }
die() { log "error: $*"; exit 1; }

sidecars() { docker compose --project-name "${PROJECT}-haos" --file "${COMPOSE_FILE}" "$@"; }

relay_pid() {
  [ -f "${STATE_DIR}/relay.pid" ] || return 1
  local pid
  pid="$(cat "${STATE_DIR}/relay.pid")"
  kill -0 "${pid}" 2>/dev/null && printf '%s' "${pid}"
}

# The LAN side of the VM's web port (ha/haos/relay.mjs explains why).
start_relay() {
  relay_pid >/dev/null && return 0
  nohup node "${REPO_ROOT}/ha/haos/relay.mjs" "${PORT}" "${VM_PORT}" >>"${STATE_DIR}/relay.log" 2>&1 &
  printf '%s' "$!" >"${STATE_DIR}/relay.pid"
  disown || true
}

stop_relay() {
  local pid
  if pid="$(relay_pid)"; then kill "${pid}" 2>/dev/null || true; fi
  rm -f "${STATE_DIR}/relay.pid"
}

vm_pid() {
  [ -f "${STATE_DIR}/qemu.pid" ] || return 1
  local pid
  pid="$(cat "${STATE_DIR}/qemu.pid")"
  kill -0 "${pid}" 2>/dev/null && printf '%s' "${pid}"
}

ensure_image() {
  [ -f "${IMAGE}" ] && return 0
  mkdir -p "${CACHE_DIR}"
  local url="https://github.com/home-assistant/operating-system/releases/download/${HAOS_VERSION}/${IMAGE_NAME}.xz"
  log "downloading: ${url}"
  curl -fL --retry 3 -o "${IMAGE}.xz.part" "${url}"
  printf '%s  %s\n' "${HAOS_SHA256}" "${IMAGE}.xz.part" | shasum -a 256 -c - >/dev/null || die "checksum mismatch for ${IMAGE_NAME}.xz"
  mv "${IMAGE}.xz.part" "${IMAGE}.xz"
  xz -dk -T0 "${IMAGE}.xz"
  log "cached: ${IMAGE}"
}

# Fresh per-run disks: the working system disk (an overlay on the onboarded
# snapshot, so a reset is a file swap) and two blank extras a person would
# plug in. Sizes: the data partition fills the 32 GiB system disk, and HA OS
# only moves data to a disk at least that big; the stick is deliberately small
# so it is never mistaken for one.
fresh_disks() {
  local base="$1" system="${2:-${STATE_DIR}/disk.qcow2}"
  rm -f "${system}" "${STATE_DIR}/bigdisk.qcow2" "${STATE_DIR}/usbstick.qcow2"
  qemu-img create -q -f qcow2 -F qcow2 -b "${base}" "${system}"
  qemu-img create -q -f qcow2 "${STATE_DIR}/bigdisk.qcow2" 64G
  qemu-img create -q -f qcow2 "${STATE_DIR}/usbstick.qcow2" 256M
}

boot() {
  local system="${1:-${STATE_DIR}/disk.qcow2}"
  log "booting: cpus=${CPUS} memory_mb=${MEMORY_MB} port=${VM_PORT} disk=$(basename "${system}")"
  rm -f "${QMP_SOCK}"
  # - hostfwd: Core listens on guest port 80 on HA OS 18 (8123 only redirects).
  # - guestfwd: the VM's own UI has no port field for network storage, so the
  #   NAS sidecar appears at 10.0.2.100:445 inside the VM; each connection is
  #   relayed to its host port by nc.
  # - The VM reaches the host's loopback (the app forge) at 10.0.2.2.
  # - nvme + usb-storage: the bigger disk and the USB stick, as HA OS sees
  #   real ones (UDisks2 drives with a vendor, model and serial).
  "${QEMU}" -name "haos-${PROJECT}" \
    -machine virt,highmem=on -accel hvf -cpu host -smp "${CPUS}" -m "${MEMORY_MB}" \
    -drive "if=pflash,format=raw,readonly=on,file=${QEMU_SHARE}/edk2-aarch64-code.fd" \
    -drive "if=pflash,format=raw,file=${STATE_DIR}/efivars.fd" \
    -drive "if=none,id=system,file=${system},format=qcow2,discard=unmap" \
    -device virtio-blk-pci,drive=system,bootindex=0 \
    -drive "if=none,id=bigdisk,file=${STATE_DIR}/bigdisk.qcow2,format=qcow2,discard=unmap" \
    -device nvme,drive=bigdisk,serial=ATTEST-NVME-64G \
    -device qemu-xhci,id=xhci \
    -drive "if=none,id=usbstick,file=${STATE_DIR}/usbstick.qcow2,format=qcow2" \
    -device usb-storage,bus=xhci.0,drive=usbstick,serial=ATTEST-USB-STICK \
    -netdev "user,id=net0,hostfwd=tcp:127.0.0.1:${VM_PORT}-:80,guestfwd=tcp:10.0.2.100:445-cmd:nc 127.0.0.1 ${NAS_PORT}" \
    -device virtio-net-pci,netdev=net0 \
    -device virtio-rng-pci \
    -display none \
    -serial "file:${STATE_DIR}/serial.log" \
    -qmp "unix:${QMP_SOCK},server=on,wait=off" \
    -daemonize -pidfile "${STATE_DIR}/qemu.pid"
}

qmp() {
  printf '{"execute":"qmp_capabilities"}\n{"execute":"%s"}\n' "$1" | nc -U -w 2 "${QMP_SOCK}" >/dev/null 2>&1 || true
}

# Stop the VM at once. Every caller throws the working disks away right after
# (reset, down), so there is nothing a clean shutdown would save.
stop_vm() {
  local pid waited=0
  pid="$(vm_pid)" || return 0
  log "stopping: pid=${pid}"
  qmp quit
  while kill -0 "${pid}" 2>/dev/null && [ "${waited}" -lt 10 ]; do
    sleep 1
    waited=$((waited + 1))
  done
  kill "${pid}" 2>/dev/null || true
  rm -f "${STATE_DIR}/qemu.pid" "${QMP_SOCK}"
}

wait_stopped() {
  local pid waited=0
  pid="$(vm_pid)" || return 0
  while kill -0 "${pid}" 2>/dev/null && [ "${waited}" -lt 180 ]; do
    sleep 2
    waited=$((waited + 2))
  done
  kill -0 "${pid}" 2>/dev/null && die "the VM did not power off within ${waited}s"
  rm -f "${STATE_DIR}/qemu.pid" "${QMP_SOCK}"
}

write_instance() {
  local version
  version="$(node "${FIXTURE}" version "${LOCAL_ORIGIN}" "${STATE_DIR}/owner.json")"
  [ "${version}" = "${CORE_VERSION}" ] || die "Core runs ${version}, not the pinned ${CORE_VERSION}; run scripts/haos.sh reset"
  cat >"${STATE_DIR}/instance.json" <<EOF
{
  "os": "${HAOS_VERSION}",
  "version": "${version}",
  "project": "${PROJECT}",
  "ports": { "supervised": ${PORT}, "nas": ${NAS_PORT}, "forge": ${FORGE_PORT} }
}
EOF
}

# First boot: HA OS installs Core, we onboard and pin it, then power off. That
# disk is golden.qcow2 from then on and is never written again: every later
# boot runs on a fresh overlay of it, so a reset is a file swap.
make_golden() {
  log "first boot: HA OS ${HAOS_VERSION} installs Core (several minutes on a cold cache)"
  rm -f "${STATE_DIR}/golden.ok" "${STATE_DIR}/golden.qcow2" "${STATE_DIR}/owner.json" "${STATE_DIR}/disk.qcow2"
  cp "${QEMU_SHARE}/edk2-arm-vars.fd" "${STATE_DIR}/efivars.fd"
  fresh_disks "${IMAGE}" "${STATE_DIR}/golden.qcow2"
  boot "${STATE_DIR}/golden.qcow2"
  node "${FIXTURE}" wait-core "${LOCAL_ORIGIN}" 1200
  node "${FIXTURE}" onboard "${LOCAL_ORIGIN}" "${STATE_DIR}/owner.json"
  node "${FIXTURE}" pin "${LOCAL_ORIGIN}" "${STATE_DIR}/owner.json" "${CORE_VERSION}"
  node "${FIXTURE}" shutdown "${LOCAL_ORIGIN}" "${STATE_DIR}/owner.json"
  wait_stopped
  cp "${STATE_DIR}/efivars.fd" "${STATE_DIR}/efivars.golden.fd"
  # Written last: a first boot interrupted before this point starts over.
  touch "${STATE_DIR}/golden.ok"
  log "snapshot: golden disk ready"
}

cmd_up() {
  [ -x "${QEMU}" ] || die "qemu not found at ${QEMU} (brew install qemu)"
  command -v docker >/dev/null || die 'docker not found (start colima: colima start)'
  docker info >/dev/null 2>&1 || die 'docker daemon unreachable (check DOCKER_CONTEXT)'
  mkdir -p "${STATE_DIR}"
  chmod 700 "${REPO_ROOT}/.ha" "${REPO_ROOT}/.ha/haos" "${STATE_DIR}"

  log "sidecars: project=${PROJECT}-haos nas=127.0.0.1:${NAS_PORT} forge=:${FORGE_PORT}"
  sidecars build --quiet || die 'sidecar images did not build'
  sidecars up --detach --wait --wait-timeout 120 || die 'sidecars did not become healthy (docker compose logs)'

  if vm_pid >/dev/null; then
    log "running: pid=$(vm_pid)"
  else
    ensure_image
    if [ ! -f "${STATE_DIR}/golden.ok" ]; then
      make_golden
    fi
    [ -f "${STATE_DIR}/disk.qcow2" ] || fresh_disks "${STATE_DIR}/golden.qcow2"
    boot
  fi
  node "${FIXTURE}" wait-core "${LOCAL_ORIGIN}" 600
  start_relay
  node "${FIXTURE}" wait-core "http://127.0.0.1:${PORT}" 30
  relay_pid >/dev/null || die "relay failed to start on port ${PORT}"
  write_instance
  log "up: os=${HAOS_VERSION} core=${CORE_VERSION} supervised=:${PORT} (credentials in .ha/haos/${PROJECT}/owner.json)"
}

cmd_down() {
  stop_relay
  stop_vm
  # The runner uses a unique project per invocation. Its two locally
  # built sidecar images would otherwise acquire a new tag on every run.
  if [ -n "${ATTEST_EXAMPLE_INVOCATION:-}" ]; then
    sidecars down --volumes --remove-orphans --rmi local
  else
    sidecars down --volumes --remove-orphans
  fi
  rm -rf "${STATE_DIR}"
  log "down: project=${PROJECT} VM state deleted (image cache kept in .ha/cache)"
}

cmd_reset() {
  if [ ! -f "${STATE_DIR}/golden.ok" ]; then
    cmd_up
    return
  fi
  stop_relay
  stop_vm
  cp "${STATE_DIR}/efivars.golden.fd" "${STATE_DIR}/efivars.fd"
  fresh_disks "${STATE_DIR}/golden.qcow2"
  sidecars down --volumes --remove-orphans
  cmd_up
}

cmd_status() {
  if pid="$(vm_pid)"; then log "vm: running pid=${pid}"; else log 'vm: stopped'; fi
  if pid="$(relay_pid)"; then log "relay: running pid=${pid} port=${PORT}"; else log 'relay: stopped'; fi
  sidecars ps --format 'table {{.Service}}\t{{.Status}}\t{{.Ports}}' || true
  if [ -f "${STATE_DIR}/instance.json" ]; then cat "${STATE_DIR}/instance.json"; else log 'no instance record (not up)'; fi
}

case "${1:-}" in
  up) cmd_up ;;
  down) cmd_down ;;
  reset) cmd_reset ;;
  status) cmd_status ;;
  *)
    sed -n '2,10p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' >&2
    exit 2
    ;;
esac
