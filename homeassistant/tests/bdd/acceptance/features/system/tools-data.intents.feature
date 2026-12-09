# UI: /config/tools/statistics, /config/tools/action-history (Settings > Tools > Statistics, Action history)
@surface-tools-data @P3
Feature: Tools for history and diagnostics
  Home Assistant keeps long-term numbers and a record of every action. The
  owner wants to repair bad numbers and find out who did what.

  # The problem is made the way it happens at home: a sensor is disabled while
  # its statistics are kept, so they have no state. The sensor is a template
  # sensor made for this run; the recorder compiles statistics every five
  # minutes, so the setup waits up to that long for the first. The last step
  # deletes the sensor.
  @intent-tools-data/fix-statistics
  Scenario: Jordan finds and fixes a long-term statistics problem
    Given Jordan is signed in to a Home Assistant with demo devices
    And the long-term statistics for "Outdoor temperature" have a problem
    When Jordan opens Statistics in Tools
    And Jordan groups Statistics by issue
    Then Jordan should see "Outdoor temperature" among the statistics with issues
    When Jordan fixes the statistics issue for "Outdoor temperature"
    Then Jordan should not see "Outdoor temperature" among the statistics with issues
    When Jordan deletes the sensor "Outdoor temperature" with its statistics

  # A container started minutes ago has no week of history, so the spike is
  # made today: a template sensor made for this run reads 12 °C, then 300 °C
  # for a moment. The recorder compiles every five minutes and the first five
  # minutes gets no reading, so the setup waits up to about fifteen minutes.
  # Adjusting a total needs hourly statistics, which only an older sensor has,
  # so that uses the fixture's seeded "Total energy 1" and puts it back.
  @intent-tools-data/remove-bad @touted-2026.11
  Scenario: Jordan removes one bad reading from a range and adjusts a total
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Outdoor temperature" statistics have one spike to 300 °C
    When Jordan picks the five minutes of the spike in "Outdoor temperature" to delete in Tools
    Then Jordan should see the readings that would be deleted before anything is deleted
    When Jordan deletes that range of statistics
    Then the rest of the "Outdoor temperature" history should still be there
    When Jordan adjusts the total of the "Total energy 1" statistic down by 5 kilowatt hours
    Then Jordan should see the corrected total for "Total energy 1"
    When Jordan puts the total of the "Total energy 1" statistic back up by 5 kilowatt hours
    Then Jordan should see the total of "Total energy 1" back to what it was
    When Jordan deletes the sensor "Outdoor temperature" with its statistics

  # A fan no other scenario touches stands in for the light: Jordan switches it
  # on, so Casey's switching it off is Casey's only call on it.
  @intent-tools-data/action-history @touted-2026.11
  Scenario: Jordan finds out who turned off a fan and how
    Given Jordan is signed in to a Home Assistant with demo devices
    And the fan "Percentage Limited Fan" is on
    And Casey is signed in as a household member without admin rights
    When Casey switches off the fan "Percentage Limited Fan"
    And Jordan opens Action history in Tools
    Then Jordan should see the turn-off of the fan "Percentage Limited Fan" listed with its target, cause and time
    When Jordan opens that entry
    Then Jordan should see Casey as the user and the data the action was called with
