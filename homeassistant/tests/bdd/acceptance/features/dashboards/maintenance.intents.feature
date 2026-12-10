# UI: /maintenance (Maintenance)
@surface-maintenance @P3
Feature: Maintenance
  The Maintenance dashboard is my housekeeping list: which batteries are
  running low and which devices have dropped off or need attention, so I fix
  them before they fail.

  # @intent-maintenance/batteries is executable in features/dashboards/overview-summaries.feature

  # Nothing in the demo drops off, so the "Garage sensor" is this run's own: a
  # Template sensor (a battery at 80 %) available only while its "online"
  # Toggle helper is on, both tagged per run and removed at the end. Switching
  # the toggle stands in for the device dropping off and coming back.
  @intent-maintenance/attention
  Scenario: Jordan sees devices that are unavailable or need attention
    Given Jordan is signed in to a Home Assistant with demo devices
    And the battery sensor "Garage sensor" has dropped off and is unavailable
    When Jordan opens Maintenance
    Then Jordan should see the battery sensor "Garage sensor" listed as unavailable on Maintenance
    When the battery sensor "Garage sensor" comes back online
    Then Jordan should see the battery sensor "Garage sensor" with its battery level instead of unavailable on Maintenance
    When Jordan removes the battery sensor "Garage sensor" again
