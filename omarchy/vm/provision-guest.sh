#!/usr/bin/env bash
#
# Readies a freshly installed Omarchy for Attest. Runs inside the guest, as
# the desktop user, once, while build-base-image.sh builds the base image:
#
#   ssh ... bash -s -- <user password> < provision-guest.sh
#
# Everything here is for a throwaway test machine and would be wrong on a
# real one: passwordless sudo, and the disk key in the boot image.
set -euo pipefail
password=$1

# Passwordless sudo first, so nothing below has to feed the password through
# stdin alongside its own input.
printf '%s\n' "$password" | sudo -S -p '' sh -c \
  "printf '%s ALL=(ALL) NOPASSWD: ALL\n' '$(id -un)' >/etc/sudoers.d/90-attest && chmod 440 /etc/sudoers.d/90-attest"

# ydotool drives the keyboard and mouse for the hyprland executor (it is not
# in Omarchy's base set). npm installs Attest; Omarchy ships Node without it.
sudo pacman -S --noconfirm --needed ydotool npm >/dev/null

# ydotoold needs /dev/uinput, which only root may open, so it runs as a system
# service and hands its socket to the desktop user. The executor finds the
# socket through YDOTOOL_SOCKET.
sudo tee /etc/systemd/system/ydotoold.service >/dev/null <<UNIT
[Unit]
Description=ydotool daemon: synthetic input for the Attest hyprland executor

[Service]
ExecStart=/usr/bin/ydotoold --socket-path=/run/ydotoold/socket --socket-own=$(id -u):$(id -g)
RuntimeDirectory=ydotoold
RuntimeDirectoryMode=0755

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now ydotoold >/dev/null 2>&1

# Omarchy encrypts every install; this puts the disk key in the boot image so
# each run boots straight to the desktop instead of waiting at the passphrase
# prompt. __enable is the non-interactive half of the menu command, reading
# the passphrase from stdin.
printf '%s' "$password" | sudo /usr/share/omarchy/bin/omarchy-setup-security-passwordless-login __enable always >/dev/null
sync

# The first boot pins onboarding notices to the top right of the screen; left
# there they sit in every screenshot of every run. They are posted a few
# seconds into the session, and the shell rewrites live.json a moment after
# each dismiss, so this dismisses whatever is live until the list has stayed
# empty for 5 seconds after the notices showed up (or for a minute if none do).
XDG_RUNTIME_DIR=/run/user/$(id -u)
export XDG_RUNTIME_DIR OMARCHY_PATH=/usr/share/omarchy
export PATH=$OMARCHY_PATH/bin:$PATH
live=$HOME/.local/state/omarchy/notifications/live.json
live_count() { jq length "$live" 2>/dev/null || echo 0; }
seen=false quiet=0
for _ in $(seq 1 60); do
  if (( $(live_count) > 0 )); then
    seen=true quiet=0
    jq -r '.[].summary' "$live" | while IFS= read -r summary; do
      omarchy-shell notifications dismiss "$summary" >/dev/null || true
    done
  elif [[ $seen == true ]] && (( ++quiet >= 5 )); then
    break
  fi
  sleep 1
done
(( $(live_count) == 0 )) || { echo "provision-guest: onboarding notices are still showing" >&2; exit 1; }

pacman -Q omarchy hyprland linux-omarchy nodejs ydotool
