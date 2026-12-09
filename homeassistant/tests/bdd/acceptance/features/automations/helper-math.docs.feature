# UI: /config/helpers (Settings > Devices & services > Helpers)
# Helpers whose computed values people rely on, taken from Home Assistant's
# own documentation. Inputs are readings the scenario owns and moves, so no
# scenario waits on the clock except the one schedule handover (20 seconds).
@surface-helpers @P2
Feature: Helpers that compute values people rely on
  A schedule, a threshold flag, a meter with tariffs, a history count, a light
  group, a counter, a workday sensor, an average and a trend each turn a
  reading into a value that automations and dashboards trust. The values have
  to match what the documentation promises.

  # https://www.home-assistant.io/integrations/schedule/
  # "A time block cannot cross midnight. To keep a schedule active across
  # midnight, create two touching blocks on consecutive days."
  # Not covered: that the "block ended" and "state is off" automations stay
  # quiet at midnight itself. Within one day Home Assistant does not hide the
  # seam from next_event (only the midnight pair does), so the handover below
  # asserts the state and the brightness, not next_event.
  @intent-docs-schedule-over-midnight
  Scenario: Sam keeps the lights on from 22:00 to 05:00 with two touching blocks
    Given Jordan is signed in to a Home Assistant with demo devices
    # Not covered: Home Assistant refusing two overlapping blocks; the form could not be driven to that refusal reliably.
    When Jordan makes the schedule "Late lights" as two touching blocks on consecutive days: from now to midnight at brightness 80, and midnight to 05:00 at brightness 30
    Then the schedule "Late lights" should be on at brightness 80, with tomorrow's block touching it at midnight
    When Jordan makes the schedule "Doorstep" with a brightness 80 block that ends the moment its brightness 30 block starts, 20 seconds from now
    Then the schedule "Doorstep" should stay on through the handover and switch from brightness 80 to 30
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/threshold/
  # "The distance the observed value must be from the threshold before the
  # state is changed."
  # At exactly the limit with no margin the flag keeps the side it came from:
  # off when the reading rose to it, on when it fell to it.
  @intent-docs-threshold-hysteresis
  Scenario: Pat's "too hot" flag does not flicker around the limit
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a reading named "Greenhouse" at 20
    And Jordan has the flag "Too hot" that turns on above 25 with a margin of 2 on the reading "Greenhouse"
    Then the flag "Too hot" should be off
    When Jordan moves the reading "Greenhouse" to 24
    Then the flag "Too hot" should be off
    When Jordan moves the reading "Greenhouse" to 26
    Then the flag "Too hot" should be off
    When Jordan moves the reading "Greenhouse" to 27
    Then the flag "Too hot" should be off
    When Jordan moves the reading "Greenhouse" to 28
    Then the flag "Too hot" should be on
    When Jordan moves the reading "Greenhouse" to 24
    Then the flag "Too hot" should be on
    When Jordan moves the reading "Greenhouse" to 23
    Then the flag "Too hot" should be on
    When Jordan moves the reading "Greenhouse" to 22
    Then the flag "Too hot" should be off
    Given Jordan has the flag "Comfortable" that is on between 18 and 25 on the reading "Greenhouse"
    Then the flag "Comfortable" should be on
    When Jordan moves the reading "Greenhouse" to 30
    Then the flag "Comfortable" should be off
    When Jordan moves the reading "Greenhouse" to 22
    Then the flag "Comfortable" should be on
    When Jordan moves the reading "Greenhouse" to 17
    Then the flag "Comfortable" should be off
    When Jordan moves the reading "Greenhouse" to 19
    Then the flag "Comfortable" should be on
    Given Jordan has the flag "Exactly 25" that turns on above 25 with a margin of 0 on the reading "Greenhouse"
    When Jordan moves the reading "Greenhouse" to 25
    Then the flag "Exactly 25" should be off
    When Jordan moves the reading "Greenhouse" to 26
    Then the flag "Exactly 25" should be on
    When Jordan moves the reading "Greenhouse" to 25
    Then the flag "Exactly 25" should be on
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/utility_meter/
  # "Some utility providers have different tariffs according to time or
  # resource availability."
  @intent-docs-utility-meter-tariffs @restart
  Scenario: Robin's meter counts each tariff only while it is selected, and keeps its values through a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a reading named "Hall meter" at 0
    And Jordan has a daily meter "Energy" on the reading "Hall meter" with the tariffs peak and offpeak
    When Jordan moves the reading "Hall meter" to 5
    And Jordan selects the offpeak tariff of the meter "Energy"
    And Jordan moves the reading "Hall meter" to 8
    Then the meter "Energy" should offer the tariffs peak and offpeak
    And the meter "Energy" tariff peak should read 5
    And the meter "Energy" tariff offpeak should read 3
    And the tariffs of the meter "Energy" should add up to 8
    When Home Assistant restarts
    Then the meter "Energy" tariff peak should read 5
    And the meter "Energy" tariff offpeak should read 3
    And the meter "Energy" should still be on the offpeak tariff
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/utility_meter/
  # "Enable this if the source sensor can reset, for example, a smart plug
  # that resets on boot."
  @intent-docs-utility-meter-source-reset
  Scenario: Robin's monthly total does not go backwards when the smart plug resets
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a reading named "Smart plug" at 0
    And Jordan has a daily meter "Plug total" on the reading "Smart plug" that ignores a drop and goes unavailable with its source
    And Jordan has a daily meter "Plug net" on the reading "Smart plug" that counts a drop as negative consumption
    And Jordan has a daily meter "Plug steady" on the reading "Smart plug" that keeps its total when its source is unavailable
    When Jordan moves the reading "Smart plug" to 10
    And Jordan moves the reading "Smart plug" to 2
    Then the meter "Plug total" should read 10
    And the meter "Plug net" should read 2
    When Jordan moves the reading "Smart plug" to 5
    Then the meter "Plug total" should read 13
    And the meter "Plug net" should read 5
    When Jordan unplugs the reading "Smart plug"
    Then the meter "Plug total" should be unavailable
    And the meter "Plug steady" should read 13
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/history_stats/
  # "if the entity was already in the desired state at the start of the time
  # period, that scenario will be counted with this sensor type"
  @intent-docs-history-stats-lamp
  Scenario: Alex sees how long the lamp was on in the last hour, and how many times
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the lamp "Reading lamp" switched on
    And Jordan counts the lamp "Reading lamp" over the last hour: times on, time on and share of the hour
    Then the times the lamp "Reading lamp" was on should be 1
    When Jordan turns the lamp "Reading lamp" off
    Then the time the lamp "Reading lamp" was on should stand still while it is off
    When Jordan turns the lamp "Reading lamp" on
    Then the times the lamp "Reading lamp" was on should be 2
    And the time the lamp "Reading lamp" was on should be a share of the hour that matches its share reading
    # Not covered: Home Assistant refusing a window with start, end and duration all set; the form could not be driven to that refusal reliably.
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/docs/configuration/customizing-entities/
  # "Triggers, conditions, and actions that target an area, a device, or a label."
  # Not covered: a member that is unavailable (the demo lights cannot go
  # unavailable without changing Home Assistant).
  @intent-docs-light-group-hidden-members
  Scenario: Avery groups three lights, tucks the members away, and room actions skip them
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the Bed Light, Ceiling Lights and Kitchen Lights in a new room "Den", all off
    And Jordan groups the lights of "Den" as "Den any", on when any is on, hiding its members
    And Jordan groups the lights of "Den" as "Den all", on only when every light is on
    Then the three lights should be hidden
    When Jordan turns on the light "Bed Light"
    Then the group "Den any" should be on
    And the group "Den all" should be off
    When Jordan turns on every light
    Then the group "Den all" should be on
    When Jordan turns every light off
    And Jordan turns on everything in the room "Den"
    Then the light "Bed Light" should be off
    And the light "Ceiling Lights" should be off
    And the light "Kitchen Lights" should be off
    When Jordan turns on the light "Bed Light"
    Then the light "Bed Light" should be on
    And the group "Den any" should be on
    When Jordan turns off Hide members for the group "Den any"
    Then the three lights should be shown again
    When Jordan turns every light off
    And Jordan turns on everything in the room "Den"
    Then the light "Kitchen Lights" should be on
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/counter/
  # "Initial value when Home Assistant starts or the counter is reset."
  @intent-docs-counter-maximum-restart @restart
  Scenario: Quinn's chore counter stops at its maximum and survives a restart only when told to
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the counter "Missed chores" starting at 1, stepping by 2, stopping at 3, and remembers its value across restarts
    And Jordan has the counter "Missed chores forgetful" starting at 1, stepping by 2, stopping at 3, and forgets its value across restarts
    When Jordan adds 3 to the counter "Missed chores"
    And Jordan adds 3 to the counter "Missed chores forgetful"
    Then the counter "Missed chores" should be 3
    And the counter "Missed chores forgetful" should be 3
    When Home Assistant restarts
    Then the counter "Missed chores" should be 3
    And the counter "Missed chores forgetful" should be 1
    When Jordan resets the counter "Missed chores"
    Then the counter "Missed chores" should be 1
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/workday/
  # "that day does not count as workday"
  @intent-docs-workday-one-off-holiday
  Scenario: Nora's heater skips a one-off company holiday, and comes back without a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a Workday sensor where every day is a workday and holidays are excluded
    Then the Workday sensor should be on
    When Jordan lists today as a company holiday
    Then the Workday sensor should be off
    When Jordan removes today from the company holidays
    Then the Workday sensor should be on
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/statistics/
  # "historical sensor data is read from the database on startup and is
  # available immediately after a restart"
  # After the restart the scenario asserts a loaded buffer, then a window of
  # fresh readings, not the exact pre-restart mean.
  @intent-docs-statistics-after-restart @restart
  Scenario: Ira's humidity average is there right after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a reading named "Humidity" at 40
    And Jordan has the average "Humidity average" of the reading "Humidity" over its last 5 values
    When Jordan moves the reading "Humidity" through 10, 20, 30, 40, 50, 60 and 70
    Then the average "Humidity average" should be 50
    When Home Assistant restarts
    Then the average "Humidity average" should have a value straight away, read back from the database
    When Jordan moves the reading "Humidity" through 10, 20 and 30
    And Jordan changes the average "Humidity average" to its last 3 values
    Then the average "Humidity average" should be 20
    Then the helpers this scenario made should be cleared away

  # https://www.home-assistant.io/integrations/trend/
  # "Invert the result. A `true` value would mean descending rather than ascending."
  @intent-docs-trend-rising-flag
  Scenario: Lou's "temperature rising" flag needs two readings and can be inverted
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a reading named "Attic" at 10
    And Jordan has the trend "Attic rising" on the reading "Attic"
    Then the trend "Attic rising" should be unknown
    When Jordan moves the reading "Attic" to 20
    Then the trend "Attic rising" should be unknown
    When Jordan moves the reading "Attic" to 30
    Then the trend "Attic rising" should be on
    When Jordan moves the reading "Attic" to 25
    Then the trend "Attic rising" should be off
    When Jordan turns Invert on for the trend "Attic rising"
    And Jordan moves the reading "Attic" to 40
    And Jordan moves the reading "Attic" to 5
    Then the trend "Attic rising" should be on
    When Jordan moves the reading "Attic" to 30
    Then the trend "Attic rising" should be off
    Then the helpers this scenario made should be cleared away
