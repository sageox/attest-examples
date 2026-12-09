# UI: /config/analytics (Settings > System > Analytics)
@surface-analytics @P3
Feature: Analytics
  Home Assistant can share anonymous information about my installation to help
  improve it. I chose during setup, but I should be able to change my mind
  later and see exactly what would leave my home before I agree.

  # Turning sharing off again takes Basic analytics with it, so the installation
  # ends the scenario sharing nothing, the way it started.
  @intent-analytics/change @restart
  Scenario: Jordan changes what is shared after onboarding and it sticks
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has analytics sharing turned off
    When Jordan turns on sharing of usage statistics
    Then Jordan should see sharing of usage statistics turned on
    When Jordan reloads the page
    Then sharing of usage statistics should still be on after the reload
    When Jordan turns all analytics sharing off again
    And Home Assistant restarts
    Then sharing of usage statistics should still be off after the restart

  # Reworded to what Home Assistant 2026.11 offers. Its four switches have no
  # preview; the one place that shows exactly what would leave the home is the
  # device database card's "Preview device analytics" download, shown only
  # with the "Device database" preview on in Labs. Turning that preview on
  # opts in, by design, so Jordan switches the sharing straight back off
  # before looking, and the scenario turns the preview off again at the end.
  @intent-analytics/see-what
  Scenario: Jordan sees exactly what would be sent
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has analytics sharing turned off
    When Jordan turns on the preview feature "Device database" in Labs
    And Jordan stops sharing device info with the device database
    And Jordan downloads the device info the device database would receive
    Then Jordan should see the exact device info that would be shared, for this Home Assistant
    And analytics sharing should still be off after Jordan has looked
    When Jordan turns the preview feature "Device database" off again in Labs
