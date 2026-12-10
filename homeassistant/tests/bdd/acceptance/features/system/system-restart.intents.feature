# UI: /config/system (Settings > System, restart menu)
@surface-system-restart @P1
Feature: Restart Home Assistant
  Sometimes an owner has to restart Home Assistant, from the normal menu or
  in safe mode when something broke. They expect a working page afterward,
  not a stuck screen.

  # "Unable to connect to Home Assistant." is the screen the 2026.11 frontend
  # draws when it cannot load.
  # Restarts take the shared instance offline, so this runs in the
  # one-at-a-time pass (scripts/bdd.mjs).
  @intent-system-restart/restart @restart
  Scenario: Jordan restarts Home Assistant and gets back to a working page
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan restarts Home Assistant from the system menu
    Then Jordan should see Home Assistant reconnecting
    And Jordan should be back on a working Home Assistant page without an "Unable to connect to Home Assistant" error
    And the reconnecting message should be gone

  # "Broken example" is synthetic test data, not a change to Home Assistant: a
  # custom integration whose setup always raises. This fixture has no file
  # editor, so the Downloader integration saves its files into
  # custom_components from the corpus (fixtures/blueprints/custom-broken-example-*).
  # The scenario leaves safe mode and deletes it, which removes its files too.
  # Restarts take the shared instance offline, so this runs in the
  # one-at-a-time pass.
  @intent-system-restart/safe-mode @restart
  Scenario: Jordan restarts in safe mode to get past a broken custom integration
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a custom integration named "Broken example" that fails every time Home Assistant starts
    When Jordan restarts Home Assistant in safe mode
    Then Jordan should be back on a working Home Assistant page without an "Unable to connect to Home Assistant" error
    And Jordan should be told Home Assistant is running in safe mode
    And the custom integration "Broken example" should not be running
    When Jordan restarts Home Assistant to leave safe mode
    And Jordan deletes the custom integration "Broken example"
    Then Jordan should no longer see the custom integration "Broken example"
    And Home Assistant should no longer be running in safe mode
