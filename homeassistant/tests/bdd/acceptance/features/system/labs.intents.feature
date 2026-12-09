# UI: /config/labs (Settings > System > Labs)
@surface-labs @P3
Feature: Labs
  Labs offers early previews of new features. The owner can try one, take a
  backup first if they like, turn it off again, and trust that their choice
  sticks.

  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail):
  # with automatic backups never set up, choosing "Create manual backup before
  # enabling" in Labs ends with "Enabling preview feature failed: Error
  # creating backup: At least one available backup agent must be selected,
  # got []", and the feature stays off. Upstream: home-assistant/core#166043.
  @finding @intent-labs/try-preview @touted-2025.12 @touted-2026.2 @touted-2026.9
  Scenario: Jordan tries a preview feature safely and turns it off again
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens Labs in Settings
    And Jordan turns on the preview feature "Winter mode" in Labs, choosing to make a backup first
    Then Jordan should see a new backup, made before the preview feature turned on, in the backup list
    And the preview feature "Winter mode" should be working without a restart
    When Jordan turns the preview feature "Winter mode" off again in Labs
    Then Home Assistant should be back to how it was before "Winter mode", without a restart

  # The last step turns Winter mode off again, leaving Labs as it was found.
  @restart @intent-labs/stays-on
  Scenario: Jordan's preview feature is still on after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan turns on the preview feature "Winter mode" in Labs
    And Home Assistant restarts
    Then the preview feature "Winter mode" should still be turned on after the restart
    When Jordan turns the preview feature "Winter mode" off again in Labs
