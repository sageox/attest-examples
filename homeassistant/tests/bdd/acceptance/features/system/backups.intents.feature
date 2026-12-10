# UI: /config/backup/overview, /config/backup/backups, /config/backup/settings (Settings > System > Backups)
@surface-backups @P1
Feature: Backups
  A backup is the owner's way back after a bad update, a dead disk or a new
  machine. Owners want to make one now, have them made automatically, keep
  copies elsewhere and restore from one.

  @intent-backups/manual @container-partial
  Scenario: Jordan makes a backup now and downloads it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan makes a backup now
    Then Jordan should see the new backup in the backup list
    When Jordan downloads the backup
    Then Jordan should have a backup file that is not empty
    And Jordan should see what the backup contains

  # Backup settings are global; this sets what Home Assistant's own Recommended
  # setup sets, and no other scenario depends on the schedule.
  @intent-backups/automatic @container-partial
  Scenario: Jordan sets up automatic backups with a schedule, retention and an encryption key
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan sets automatic backups to run every day and keep the latest 3
    And Jordan turns on encryption and saves the encryption key
    Then Jordan should see automatic backups scheduled every day, keeping the latest 3
    When Jordan reloads the page
    Then the automatic backup schedule should still be every day, keeping the latest 3, after the reload

  # A restore replaces every account and setting with the backup's, so this
  # restores only the backup it made itself: the owner, Casey and the observer
  # token existed when it was taken. Home Assistant restarts to restore, so
  # this runs in the one-at-a-time pass.
  @intent-backups/restore @restart @container-partial
  Scenario: Jordan restores the home from a backup after deleting an automation
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    When Jordan makes a backup now
    And Jordan downloads the backup
    Then Jordan should have a backup file that is not empty
    When Jordan opens the automation
    And Jordan deletes the automation
    Then Jordan should see that the automation is gone before restoring the backup
    When Jordan restores the backup
    Then Jordan should see the saved automation in the automation list

  # Replays home-assistant/core#180502: uploading a backup over 16 MB failed
  # with a maximum request body size error. Broken in Core 2026.8.3; fixed in
  # 2026.9.1 (core PR #181012).
  # A container's backup holds /config, a few MB, so Home Assistant's own
  # Downloader saves a 16 MiB firmware image (random bytes from the suite's
  # download site, ha/sidecars/mock_control.py) into it first: no binary is
  # committed, and the scenario empties the file and removes the Downloader
  # at the end, so later backups stay small. The automation goes before the
  # download, and the backup is deleted from its own page right after it: a
  # page load would cancel the browser's download while it is still arriving.
  # The upload then
  # really brings the backup back, as on a new machine. The restore restarts
  # Home Assistant, so this runs in the one-at-a-time pass.
  @intent-backups/upload-restore @regression @core-180502 @container-partial @restart @sidecar
  Scenario: Jordan uploads a large backup and restores the home from it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    And Jordan keeps a "16" MB firmware file that Home Assistant downloaded into its configuration folder
    And Jordan has a backup named "Before the move"
    When Jordan opens the automation
    And Jordan deletes the automation
    Then Jordan should see that the automation is gone before restoring the backup
    When Jordan downloads the backup
    And Jordan deletes that backup from Home Assistant, keeping the downloaded file
    And Jordan uploads the downloaded backup file of more than "16" MB
    Then Jordan should see the new backup in the backup list
    When Jordan restores the backup
    Then Jordan should see the saved automation in the automation list
    When Jordan empties the downloaded firmware file and removes the Downloader again

  # Home Assistant OS: the network storage is a share on the suite's NAS
  # sidecar (ha/haos/nas). Each run adds its own, named Family_NAS plus a tag.
  @intent-backups/off-site @touted-2026.11 @supervised
  Scenario: Jordan keeps a copy of each backup somewhere other than this machine
    Given Jordan is signed in to Home Assistant OS
    And Jordan has a network storage location for backups
    When Jordan chooses the network storage as a place to keep backups
    And Jordan makes a backup now
    Then Jordan should see the new backup stored on this machine
    And Jordan should see the new backup stored on the network storage

  # Home Assistant OS: "back up first" is carried out by the Supervisor (a
  # container's demo updates make no backup). The waiting update is the
  # suite's forge app's next version.
  @intent-backups/before-update @supervised
  Scenario: Jordan gets a backup automatically before an update
    Given Jordan is signed in to Home Assistant OS
    And an update is waiting to be installed
    When Jordan installs the update, choosing to back up first
    Then Jordan should see a new backup, made just before the update, in the backup list
    And Jordan should see the update installed

  @intent-backups/delete @container-partial
  Scenario: Jordan deletes an old backup they do not need
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a backup named "Before the move"
    When Jordan deletes the backup "Before the move"
    Then Jordan should not see the backup "Before the move" in the backup list
    When Jordan reloads the page
    Then Jordan should still not see the backup "Before the move" in the backup list after the reload
