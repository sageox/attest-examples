# UI: /climate (Climate)
@surface-climate @P2
Feature: Climate
  The Climate dashboard puts every room's temperature and humidity in one
  place, with the thermostats right there so I can warm or cool a room
  without hunting for it.

  # Climate shows a room's temperature and humidity from the sensors chosen in
  # the room's settings. The demo has one temperature and one humidity sensor
  # and no room holding them, so both rooms are this run's own (tagged per
  # run), each with Template sensors of its own, and removed at the end.
  @intent-climate/temperatures
  Scenario: Jordan sees every room's temperature and humidity
    Given Jordan is signed in to a Home Assistant with demo devices
    And the rooms "Bedroom" and "Kitchen" each have a temperature sensor and a humidity sensor
    When Jordan opens Climate
    Then Jordan should see the temperature and humidity of the room "Bedroom"
    And Jordan should see the temperature and humidity of the room "Kitchen"
    When Jordan removes the rooms "Bedroom" and "Kitchen" and their sensors again

  # @intent-climate/adjust is executable in features/dashboards/overview-summaries.feature
