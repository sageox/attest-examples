# UI: /config/tools/yaml, /config/helpers, /config/automation, /profile/security, /config/lovelace/dashboards, the notification drawer
@surface-config-access @docs
Feature: Configuration files, access and recovery, as the docs describe them
  Home Assistant's own documentation promises how hand-edited YAML, secrets,
  packages, reloads, alerts and password changes behave. These scenarios hold
  Home Assistant to those promises, in the words of someone following the docs.

  # configuration.yaml and friends are written the way a person's editor
  # writes them: outside the browser. This fixture has no file editor, so the
  # Downloader integration saves synthetic variants of the fixture's own files
  # (fixtures/blueprints/config-*.yaml), and every scenario puts the originals
  # back and removes Downloader before it ends.

  # https://www.home-assistant.io/docs/configuration/packages/
  # "need to have unique 'keys' between packages and the main configuration
  # file". On 2026.11.0 the check passes such a configuration with a warning,
  # and the package is left out when the helpers load.
  @intent-docs-packages-unique-keys
  Scenario: Jordan adds a package whose toggle helper reuses a key from configuration.yaml
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan keeps a toggle helper "Night mode" in configuration.yaml
    When Jordan adds a package "garage" to configuration.yaml whose toggle helper reuses the key of "Night mode"
    And Jordan checks the configuration
    Then Jordan should be warned that the package "garage" clashes with a key already in configuration.yaml
    When Jordan reloads the toggle helpers from the YAML configuration
    Then Jordan should not see the helper "Garage night mode" among the helpers
    When Jordan gives the toggle helper in the package "garage" a key of its own
    And Jordan checks the configuration
    Then Jordan should be told the configuration is valid
    When Jordan reloads the toggle helpers from the YAML configuration
    Then Jordan should see the helpers "Night mode" and "Garage night mode" among the helpers
    When Jordan puts the original configuration.yaml back and reloads the toggle helpers
    Then Jordan should not see the helper "Night mode" among the helpers

  # https://www.home-assistant.io/docs/configuration/secrets/
  # "you will not be able to edit or view **any** YAML automations or scripts
  # in the UI": the porch automation never touches the secret, and it is the
  # one checked. The fix the docs advise is a file of its own.
  @intent-docs-secrets-in-automations
  Scenario: Jordan uses !secret in automations.yaml and then moves that automation to a file of its own
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has two hand-written automations in automations.yaml, "Porch light at dusk" and "Garage code reminder"
    Then Jordan should be able to open "Porch light at dusk" in the automation editor
    When Jordan moves the garage code of "Garage code reminder" into secrets.yaml and points to it with !secret
    Then Jordan should not be able to open "Porch light at dusk" in the automation editor
    When Jordan moves "Garage code reminder" into a file of its own, included from configuration.yaml
    Then Jordan should be able to open "Porch light at dusk" in the automation editor
    And Jordan should see "Garage code reminder" in the automation editor as read-only
    When Jordan takes the hand-written automations and the secret out again
    Then Jordan should no longer see "Porch light at dusk" or "Garage code reminder" in the automation list

  # https://www.home-assistant.io/common-tasks/general/restarting/
  # "If a person without administrator rights starts it, for example from a
  # dashboard, it fails." An automation started by its trigger may. Proof of
  # a reload: a toggle in configuration.yaml that only a reload brings in.
  @intent-docs-reload-from-dashboard
  Scenario: Casey presses a dashboard button that reloads all configuration
    Given Jordan is signed in to a Home Assistant with demo devices
    And Casey is signed in as a household member without admin rights
    And Jordan has a dashboard "Reload panel" with a button that reloads all configuration and a button that asks an automation to do it
    And Jordan adds the toggle "Reload proof one" to configuration.yaml
    When Jordan presses "Reload all configuration" on the reload dashboard
    Then the toggle "Reload proof one" should be in Home Assistant
    When Jordan adds the toggle "Reload proof two" to configuration.yaml
    And Casey presses "Reload all configuration" on the reload dashboard
    Then Casey should be told the reload failed because they are not an administrator
    And the toggle "Reload proof two" should not be in Home Assistant
    When Casey presses "Ask the automation to reload" on the reload dashboard
    Then the toggle "Reload proof two" should be in Home Assistant
    When Jordan puts the original configuration.yaml back and reloads all YAML configuration
    Then the toggle "Reload proof two" should not be in Home Assistant

  # https://www.home-assistant.io/docs/authentication/#changing-your-account-password
  # The docs: "Select Yes to force every other device to sign in again". On
  # 2026.11.0 Home Assistant's own question says "including this one", and
  # Yes signs this device out too. The kitchen tablet is a second browser on
  # the same account; Riley is at it. Casey is one shared account, so the
  # scenario makes its own.
  @intent-docs-password-sessions
  Scenario: Casey changes her password and decides whether her other devices stay signed in
    Given Casey is signed in to a new household account named "Casey Newman" on her laptop
    And Riley is using the kitchen tablet, signed in to that account
    When Casey changes her password and answers Yes when asked about logging out of all devices
    Then Riley should be asked to sign in again on the kitchen tablet
    And Casey should be asked to sign in again on her own laptop too
    When Casey signs in with their username and password
    And Riley signs the kitchen tablet in to that account with the new password
    And Casey changes her password and answers No when asked about logging out of all devices
    Then Riley should still be signed in on the kitchen tablet
    When Casey deletes the kitchen tablet's sign-in from her profile
    Then Riley should be asked to sign in again on the kitchen tablet
    And Casey should still be signed in on her laptop

  # https://www.home-assistant.io/integrations/alert/
  # "Number of minutes before the notification should be repeated." The alert
  # repeats every 0.1 minutes (six seconds), Home Assistant's shortest
  # practical repeat, so two repeats fit in a step without waiting minutes.
  # Alerts load only at startup: Home Assistant restarts to add and remove it.
  @intent-docs-alert-repeats @restart
  Scenario: Jordan is nagged while the garage door is open until someone acknowledges the alert
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an alert "Garage door is open" in configuration.yaml that repeats every six seconds while the toggle "Garage door" is on
    When Jordan switches "Garage door" on on the garage dashboard
    Then Jordan should get the notification "Garage door is open" again and again
    And the "Garage door is open" should be on in Home Assistant
    When Jordan switches "Garage door is open" off on the garage dashboard
    Then the "Garage door is open" should be off in Home Assistant
    And Jordan should get no more "Garage door is open" notifications
    When Jordan switches "Garage door" off on the garage dashboard
    Then the "Garage door is open" should be idle in Home Assistant
    And Jordan should get the notification "Garage door is closed"
    When Jordan takes the alert out of configuration.yaml again

  # https://www.home-assistant.io/common-tasks/general/restarting/
  # https://www.home-assistant.io/docs/troubleshooting_general/#home-assistant-went-into-recovery-mode
  # "If the configuration isn't valid, Home Assistant doesn't restart, and
  # shows a notification that links to the logs." A YAML typo is refused, so
  # a restart from the UI never reaches recovery mode with one; the scenario
  # reaches it with a misspelled auth provider, which the check accepts on
  # 2026.11.0. The way back is the docs' other remedy, the backup from before
  # the problem.
  # Known failure on Home Assistant 2026.11.0, container (@finding, expected to
  # fail at its last step): in recovery mode the logs the card points to do
  # not say what went wrong. The step runs last so the home is back to normal
  # first.
  @intent-docs-config-error-restart @restart @finding
  Scenario: Jordan breaks configuration.yaml: the restart is refused, and a backup brings the home back from recovery mode
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a backup named "Before the edit"
    When Jordan makes a typo in configuration.yaml
    And Jordan picks Quick reload in the restart menu
    Then Jordan should be told the reload failed because the configuration is not valid
    When Jordan tries to restart Home Assistant from the restart menu
    Then Jordan should be told Home Assistant did not restart because the configuration is not valid
    And Jordan should get the notification "Config validating" that links to the logs
    And the logs should name configuration.yaml and the line of the typo
    When Jordan fixes the typo and starts the script "Night watch"
    And Jordan restarts Home Assistant, reading what the restart will interrupt
    Then the restart should have listed "Night watch" as running
    When Jordan misspells an auth provider in configuration.yaml
    And Home Assistant restarts
    Then Jordan should see that Home Assistant started in recovery mode
    And Jordan should get the notification "Recovery mode" that links to the logs
    And the device "Ceiling Lights" should be missing from Home Assistant
    When Jordan reads the logs to find out what went wrong
    And Jordan restores the backup "Before the edit" from Settings > System > Backups
    Then Home Assistant should be running normally, not in recovery mode
    And the device "Ceiling Lights" should be back in Home Assistant
    And the logs read in recovery mode should have said what went wrong

  # https://www.home-assistant.io/docs/authentication/providers/#trusted-networks
  # "To enable skip login as intended, the `trusted_networks` provider must be
  # listed before the `homeassistant` provider." The home network is every
  # private range, so the browser counts as at home whatever address the
  # container sees it from. A new install has one user, the owner; the skip
  # only applies with one. Auth providers load at startup: restarts.
  @intent-docs-trusted-networks-order @restart
  Scenario: Morgan wants the home network to skip the login page
    Given Morgan has just installed Home Assistant and set it up as "Morgan Example"
    And Morgan lets the home network sign in without a password, listing trusted networks after the homeassistant provider
    When Morgan logs out and opens Home Assistant again from the home network
    Then Morgan should be asked for a username and password, with signing in from the home network offered as another way
    When Morgan signs in from the home network as "Morgan Example"
    And Morgan lets the home network sign in without a password, listing trusted networks before the homeassistant provider
    And Morgan logs out and opens Home Assistant again from the home network
    Then Morgan should land on the dashboard without signing in
    When Morgan adds a second user who can sign in, named "Sam Example"
    And Morgan logs out and opens Home Assistant again from the home network
    Then Morgan should be asked which user to sign in as, without a password
    When Morgan signs in from the home network as "Morgan Example"
    And Morgan puts the original configuration.yaml back

  # https://www.home-assistant.io/common-tasks/general/backups/
  # "The history is only included if you select it." The old home is a
  # set-up instance whose meter "Total energy 1" has 14 seeded days (12 kWh
  # each); the new hardware is a never-set-up instance, restored from the
  # backup the browser downloaded. The second restore brings the history.
  # The old home restarts before its backup, so the energy settings it just
  # saved are in the backup.
  @intent-docs-backup-history @restart
  Scenario: Jordan moves to new hardware with a backup and finds out whether his energy history came along
    Given Jordan is signed in to a Home Assistant with demo devices
    And the home's grid consumption is measured by "Total energy 1"
    And Home Assistant restarts
    And Jordan has a backup named "Settings only" without its history
    And Jordan downloads the backup
    And Jordan has just installed Home Assistant
    When Jordan opens Home Assistant
    And Jordan chooses to restore from a backup instead of creating a new smart home
    And Jordan uploads the backup of the old home that the browser downloaded
    And Jordan restores the old home from the uploaded backup
    And Jordan waits for Home Assistant to start again from the old home's backup
    And Jordan signs in with the owner account from the old home
    Then Jordan should find "Total energy 1" as the grid consumption in the energy settings
    And Jordan should see no energy from "Total energy 1" for yesterday on the Energy dashboard
    When Jordan goes back to the old home, makes a backup named "With history" with its history and downloads it
    And Jordan uploads that backup to the new hardware
    And Jordan restores it on the new hardware
    Then Jordan should see the 12 kWh of yesterday from "Total energy 1" on the Energy dashboard
    When Jordan clears the old home's energy settings and deletes the backups "Settings only" and "With history"

  # https://www.home-assistant.io/common-tasks/general/backups/
  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail): a
  # backup made seconds after saving the energy settings is restored without
  # them, so the restored home shows no grid meter. "Total energy 2" is a
  # meter no other scenario sets as the grid. It runs last, alone: the old
  # home keeps the grid meter and the backup, which the energy scenarios
  # clear first.
  @intent-docs-backup-history @restart @finding
  Scenario: Jordan backs up right after changing the energy settings and looks for them in the restored home
    Given Jordan is signed in to a Home Assistant with demo devices
    And the home's grid consumption is measured by "Total energy 2"
    And Jordan has a backup named "Right after" without its history
    And Jordan downloads the backup
    And Jordan has just installed Home Assistant
    When Jordan opens Home Assistant
    And Jordan chooses to restore from a backup instead of creating a new smart home
    And Jordan uploads the backup of the old home that the browser downloaded
    And Jordan restores the old home from the uploaded backup
    And Jordan waits for Home Assistant to start again from the old home's backup
    And Jordan signs in with the owner account from the old home
    Then Jordan should find "Total energy 2" as the grid consumption in the energy settings
