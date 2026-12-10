# UI: /security (Security)
@surface-security @P2
Feature: Security
  The Security dashboard tells me at a glance whether the house is locked up,
  puts anything alarming first, and shows what happened at the doors lately.

  @intent-security/status @touted-2026.9
  Scenario: Jordan sees whether doors are locked and the garage closed
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Front Door" lock is locked and the "Garage Door" is closed
    When Jordan opens Security
    Then Jordan should see the "Front Door" shown as locked
    And Jordan should see the "Garage Door" shown as closed
    When the "Front Door" lock is unlocked
    Then Jordan should see the "Front Door" shown as unlocked
    When Jordan locks the "Front Door" again

  # The demo has no smoke detector or back window: its water sensor is the
  # alert and the "Openable Lock" the warning. Its locks other than the Front
  # Door are used here, so the favorite never doubles a tile other scenarios
  # read. The Security page's settings are put back at the end.
  @intent-security/alerts @touted-2026.9
  Scenario: Jordan sees active alerts first
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set the "Basement Floor Wet" as an alert and the "Openable Lock" as a warning on Security
    And Jordan has pinned the "Poorly Installed Door" lock as a favorite on Security
    And the "Openable Lock" lock is locked, so nothing is open or alarming
    When Jordan opens Security
    Then Jordan should see no active alerts
    And Jordan should see the "Poorly Installed Door" lock at the top
    When the "Openable Lock" lock is unlocked
    Then Jordan should see an active alerts section showing the "Openable Lock" as a warning
    When Jordan locks the "Openable Lock" again and takes "Basement Floor Wet", "Openable Lock" and "Poorly Installed Door" off Security

  # @intent-security/activity is executable in features/dashboards/overview-summaries.feature
