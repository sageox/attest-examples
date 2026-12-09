# UI: /config/updates (Settings > System > Updates)
@surface-updates @P2
Feature: Updates
  Updates lists everything that has a newer version. The owner wants to read
  what changed, install an update and watch it finish, skip one they do not
  want, or update everything at once.

  # The demo integration's updates stand in for real ones: in a container, Home
  # Assistant itself is updated by pulling a new image, not from this page.
  # Installing changes the demo update for everyone until Home Assistant
  # restarts (the demo builds its updates afresh on start), so the scenario
  # restarts to put it back, in the one-at-a-time pass.
  @intent-updates/install @touted-2025.11 @restart
  Scenario: Jordan sees what is out of date and installs an update with progress
    Given Jordan is signed in to a Home Assistant with demo devices
    And an update with release notes is waiting to be installed
    When Jordan opens Updates
    Then Jordan should see the update in the list of updates
    When Jordan opens the update
    Then Jordan should be able to read the release notes
    When Jordan installs the update
    Then Jordan should see how far along the update is
    And Jordan should see the update installed
    When Home Assistant restarts
    Then the updates should be waiting to be installed again

  # A skip outlives restarts, so the scenario stops skipping before it ends.
  @intent-updates/skip
  Scenario: Jordan skips an update they do not want
    Given Jordan is signed in to a Home Assistant with demo devices
    And an update is waiting to be installed
    When Jordan skips the update
    Then Jordan should not see the update among the updates waiting to be installed
    When Jordan shows the skipped updates
    Then Jordan should see the skipped update in the list of updates
    When Jordan stops skipping the update
    Then Jordan should see the update among the updates waiting to be installed again

  # Installs every demo update, which only a restart undoes, so this runs alone
  # and ends by stopping the skip and restarting.
  @intent-updates/update-all @touted-2026.7 @restart
  Scenario: Jordan installs every pending update of one integration in one go
    Given Jordan is signed in to a Home Assistant with demo devices
    And several device updates are waiting for one integration
    And Jordan has skipped one of those updates
    When Jordan opens Updates
    Then Jordan should see those updates grouped in one card for that integration
    When Jordan chooses Update all on that card
    Then every update in the card that was not skipped should be installed without further prompts
    And the skipped update should not be installed
    When Jordan stops skipping the update
    And Home Assistant restarts
    Then the updates should be waiting to be installed again

  # Not runnable here: Home Assistant OS rolls Core back only when the new
  # release fails its start-up health check after the update (Supervisor
  # 2026.10.5, homeassistant/core.py update()). The UI installs only the
  # channel's latest Core, and on 2026-11-09 that is 2026.11.0, the pinned
  # version, on both the stable and beta channels, so no Core update is even
  # offered; and no published release fails to start on this VM. Making one
  # fail means modifying Home Assistant or breaking its machine mid-update.
  # App updates have no rollback. Checked on the HA OS VM and the channels.
  @pending @intent-updates/rollback @supervised
  Scenario: Jordan is rolled back when an update breaks Home Assistant
    Given Jordan is signed in to Home Assistant OS
    And a Home Assistant update is waiting that will fail to start
    When Jordan installs the Home Assistant update
    Then Jordan should be told the update failed
    And Home Assistant should be back on the version it was running before
    And Jordan should be back on a working Home Assistant page
