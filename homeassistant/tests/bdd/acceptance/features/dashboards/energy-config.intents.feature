# UI: /config/energy (Settings > Dashboards > Energy)
@surface-energy-config @P2
Feature: Energy settings
  Before the Energy dashboard shows anything I tell Home Assistant where my
  energy comes from and which devices to track. When a sensor will not work I
  want to be told why, not left guessing.

  # The energy settings are one per home and start empty; the scenario clears
  # them at the end. The fixture seeds two energy meters ("Total energy 1",
  # "Total energy 2") and a gas meter ("Total gas 1"); a meter serves one
  # source only, so the battery gets two Template meters of this run's own,
  # made today and without a past: the dashboard draws the battery, with no
  # energy to show yet.
  @intent-energy-config/sources
  Scenario: Jordan sets up grid, solar, battery and gas sources
    Given Jordan is signed in to a Home Assistant with demo devices
    And the battery "House battery" has meters of its own for the energy charged and discharged
    When Jordan adds the grid consumption "Grid import" from "Total energy 1" with a fixed price of "0.30" per kilowatt-hour
    And Jordan adds the solar production "Rooftop solar" from "Total energy 2"
    And Jordan adds the battery "House battery"
    And Jordan adds the gas source "Gas meter" from "Total gas 1"
    Then Jordan should see the grid "Grid import", the solar "Rooftop solar", the battery "House battery" and the gas "Gas meter" in the energy settings
    When Jordan opens the Energy dashboard
    Then Jordan should see the grid, the solar panels, the battery and the gas on the Energy dashboard, with yesterday's energy from the grid, the solar panels and the gas
    When Jordan clears the energy settings again
    And Jordan removes the meters of the battery "House battery" again

  # The "Dehumidifier" is a Template power sensor of this run's own (W only).
  # Accepting the offer makes an Integral helper ("Dehumidifier energy"); the
  # chart counts the device from it, with nothing recorded yet. Both sensors
  # are removed at the end.
  @intent-energy-config/devices @touted-2026.11
  Scenario: Jordan tracks a device that only reports watts
    Given Jordan is signed in to a Home Assistant with demo devices
    And the device "Dehumidifier" only reports power
    When Jordan adds the "Dehumidifier" as an individual device and saves
    Then Jordan should be offered to have its energy worked out from its power
    When Jordan accepts the offer of an energy sensor
    Then Jordan should see "Dehumidifier" among the tracked individual devices
    And Jordan should see "Dehumidifier" in the devices chart on the Energy dashboard
    When Jordan clears the energy settings again
    And Jordan removes the sensors of the "Dehumidifier" again

  # "Garage meter" is a Template energy meter of this run's own reading -5 kWh,
  # which the energy settings flag; the fix is a reading above zero. A meter
  # made minutes ago is also flagged until the recorder's next five-minute
  # statistics pass, so the last check may wait for it.
  @intent-energy-config/validate
  Scenario: Jordan is told why a sensor cannot be used and fixes it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a sensor named "Garage meter" that the Energy dashboard cannot use yet
    When Jordan tries to add "Garage meter" as the grid consumption
    Then Jordan should be told why "Garage meter" cannot be used
    When Jordan fixes "Garage meter" as the message explains
    Then Jordan should see "Garage meter" among the grid sources in the energy settings, with nothing reported about it
    When Jordan clears the energy settings again
    And Jordan removes the sensor "Garage meter" again
