Feature: Everyday things every Home Assistant screen relies on
  People reload pages, restart Home Assistant after a change, share the home
  with family members who are not administrators, and expect the lights to be
  in the state Home Assistant says they are. These scenarios prove the shared
  steps the rest of the suite uses for each of those.

  Scenario: A household member without admin rights is kept out of the Users page and Scripts
    Given Casey is signed in as a household member without admin rights
    When Casey opens Users
    Then Casey should be kept out of Users and returned to their dashboard
    When Casey opens Scripts
    Then Casey should be kept out of Scripts and returned to their dashboard

  # Each "opens" step fails unless Home Assistant draws that screen for an
  # administrator, so this keeps every name in the shared screen table honest.
  Scenario: Jordan opens each screen by the name people use for it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens Settings
    And Jordan opens Automations
    And Jordan opens Dashboards
    And Jordan opens Integrations
    And Jordan opens Devices
    And Jordan opens Entities
    And Jordan opens Helpers
    And Jordan opens Areas
    And Jordan opens People
    And Jordan opens Users
    And Jordan opens Backups
    And Jordan opens System
    And Jordan opens Scripts
    And Jordan opens Scenes
    And Jordan opens Tools
    And Jordan opens Lights
    Then Jordan should see Lights

  Scenario: Jordan opens the Lights summary on the Overview by the name it shows
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the "Lights" card on the Overview
    Then Jordan should see Lights

  Scenario: The automation list comes back after Jordan reloads the page
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens Automations
    And Jordan reloads the page
    Then Jordan should see Automations

  # Restarts take the shared instance offline, so this runs in the
  # one-at-a-time pass (scripts/bdd.mjs).
  @restart
  Scenario: An automation Jordan saved is still there after Home Assistant restarts
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a new automation
    And Jordan switches the automation editor to YAML
    And Jordan pastes a complete automation named "Still here after a restart"
    And Jordan saves the automation, keeping the pasted name
    And Home Assistant restarts
    Then Jordan should see the pasted automation in the automation list

  # Scenarios share one instance, so this sets the light itself instead of
  # assuming the demo's starting state (another scenario may have changed it).
  Scenario: Home Assistant reports a light's state as it changes
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Entrance Color + White Lights" are on
    Then the "Entrance Color + White Lights" should be on in Home Assistant
    When Jordan turns off the "Entrance Color + White Lights"
    Then the "Entrance Color + White Lights" should be off in Home Assistant
