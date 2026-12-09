# UI: /config/energy (Settings > Dashboards > Energy) and /energy
@surface-energy-accounting @P1
Feature: Energy accounting from the documentation
  I tell Energy how my meters relate so every kilowatt-hour is counted once.
  The docs call out what goes wrong when I do not; these scenarios hold the
  numbers to it. The workshop meters are statistics the fixture seeds with
  whole-day totals: "Workshop breaker" 12.0 kWh and "Table saw" 4.8 kWh a day.

  # https://www.home-assistant.io/docs/energy/individual-devices/
  # "Without setting the device hierarchies, Home Assistant might double-count this usage."
  # The settings are one per home; the scenario clears them at the end.
  @intent-docs-energy-nested-devices
  Scenario: Jordan adds a breaker and the saw on it, and the saw is counted once
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan adds the grid connection "Grid import" for the energy imported by "Total energy 1"
    And Jordan adds the solar production "Rooftop solar" from "Total energy 2"
    Then Jordan should find nothing to choose as the upstream device while adding "Table saw" to an empty list of devices
    When Jordan adds the device "Workshop breaker" to the energy settings
    Then Jordan should be offered "Workshop breaker" as the upstream device while adding "Table saw"
    When Jordan adds the device "Table saw" to the energy settings with "Workshop breaker" as its upstream device
    And Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see the individual devices chart show "Table saw" at 4.8 kWh and "Workshop breaker" at 7.2 kWh, 12 kWh together
    And Jordan should see "Workshop breaker" as the upstream device of "Table saw" when reopening the energy settings
    When Jordan removes the device "Workshop breaker" from the energy settings
    Then Jordan should see that "Table saw" no longer has "Workshop breaker" as its upstream device
    When Jordan clears the energy settings again

  # https://www.home-assistant.io/docs/energy/home-consumption/
  # "The meter replaces the calculated total consumption of your home."
  # "Whole-home meter" reads 30 kWh a day, 1.25 an hour, against the 20 kWh the
  # grid and solar add up to; "Low home meter" reads 4.8, below the sources.
  @intent-docs-energy-home-meter
  Scenario: Jordan's whole-home meter replaces the calculated total and the devices explain part of it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan adds the grid connection "Grid import" for the energy imported by "Total energy 1"
    And Jordan adds the solar production "Rooftop solar" from "Total energy 2"
    When Jordan adds the home meter "Whole-home meter" with no display name
    And Jordan adds the device "Workshop breaker" to the energy settings
    And Jordan adds the device "Table saw" to the energy settings with "Workshop breaker" as its upstream device
    And Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see the home use at 30 kWh with 18 kWh untracked, the grid at 12 kWh and the solar panels at 8 kWh
    And Jordan should see the home meter listed under the name of the home
    When Jordan points the home meter at "Low home meter" instead
    And Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see the grid still at 12 kWh and the solar panels at 8 kWh as measured
    And Jordan should not be offered a second home meter
    When Jordan clears the energy settings again

  # https://www.home-assistant.io/docs/energy/faq/
  # "Configure Energy exported to grid and leave Energy imported from grid empty, as this connection never imports."
  # "Inverter export" is a statistic the fixture seeds at 2 kWh a day, inside the solar hours.
  # Choosing Inverted makes Home Assistant register a derived power sensor
  # (platform energy, "Power consumption Power Consumption Inverted"); the
  # last step clears it through the entity registry so the next run starts
  # clean.
  @intent-docs-energy-export-only-grid
  Scenario: Jordan's inverter has its own export-only connection and its production shows going to the grid
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan adds the grid connection "Grid import" for the energy imported by "Total energy 1"
    And Jordan adds the solar production "Rooftop solar" from "Total energy 2"
    When Jordan adds a second grid connection that only exports "Inverter export", with the power sensor "Power consumption" measured inverted
    And Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see 2 kWh going to the grid through "Inverter export" and 12 kWh coming from it through "Grid import", the export-only connection importing nothing
    When Jordan clears the energy settings again
    And Jordan lets Home Assistant forget the derived power sensor "sensor.power_consumption_inverted" again

  # https://www.home-assistant.io/docs/energy/faq/
  # "If a sensor that calculates the total from the same sensor already exists, the dialog lists that one instead, so you don't get a duplicate."
  # The "Dehumidifier" is a Template power sensor of this run's own (120 W);
  # its energy sensor and the power sensor are removed at the end.
  @intent-docs-energy-same-watt-sensor
  Scenario: Jordan tracks two things from one watt sensor and gets one energy sensor that counts from now
    Given Jordan is signed in to a Home Assistant with demo devices
    And the device "Dehumidifier" only reports power
    And Jordan adds the grid connection "Grid import" for the energy imported by "Total energy 1"
    When Jordan adds the "Dehumidifier" as an individual device and saves
    Then Jordan should be offered to have its energy worked out from its power
    When Jordan accepts the offer of an energy sensor
    And Jordan adds the solar production from the same watt sensor as the device "Dehumidifier"
    Then Jordan should be offered to use the existing sensor "Dehumidifier energy" instead of creating another
    When Jordan uses the existing sensor
    Then Jordan should find a single energy sensor "Dehumidifier energy" and no duplicate
    When Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see that "Dehumidifier" is credited with nothing for yesterday, before its sensor existed
    When Jordan clears the energy settings again
    And Jordan removes the sensors of the "Dehumidifier" again

  # https://www.home-assistant.io/docs/energy/
  # "Your card selection applies to the Energy dashboard for the whole Home Assistant system, not only to your browser or user account."
  # The Summary tab only exists once there is more than one kind of energy,
  # so the scenario adds gas too. The card selection is one per home; the
  # scenario turns the Overview cards back on and clears the settings at the end.
  @intent-docs-energy-hide-cards
  Scenario: Jordan hides the Summary cards and everyone sees the Energy dashboard without that tab
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan adds the grid connection "Grid import" for the energy imported by "Total energy 1"
    And Jordan adds the solar production "Rooftop solar" from "Total energy 2"
    And Jordan adds the gas source "Gas meter" from "Total gas 1"
    Then Jordan should see the Energy dashboard tabs "Summary" and "Electricity"
    When Jordan opens Customize cards in the energy settings
    Then Jordan should not be offered a "Water" section in Customize cards
    And Jordan should find the card "Grid energy balance" switched off and unavailable in Customize cards
    When Jordan turns off every card in the "Overview" section and saves
    Then Jordan should see the Energy dashboard tab "Electricity" and no tab "Summary"
    Given Casey is signed in as a household member without admin rights
    Then Casey should see the Energy dashboard tab "Electricity" and no tab "Summary"
    When Jordan opens Customize cards in the energy settings
    And Jordan turns every card in the "Overview" section back on and saves
    Then Jordan should see the Energy dashboard tabs "Summary" and "Electricity"
    When Jordan clears the energy settings again

  # https://www.home-assistant.io/docs/energy/faq/
  # "add each cumulative sensor to the Energy dashboard as its own separate source, instead of combining them into one summed sensor first."
  # Not runnable here: the spike comes from the recorder compiling a summed
  # sensor's own readings. A new sensor's statistics reach the hourly table
  # only when its hour ends (up to an hour, never minutes), so the Energy
  # dashboard shows nothing for it inside a scenario; importing statistics
  # that already contain the spike would assert our own data, not Home
  # Assistant's behavior.
  @intent-docs-energy-summed-meters @pending
  Scenario: Jordan sums two resetting utility meters into one sensor and gets a spike nobody used
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has two utility meters that reset at slightly different moments and a sensor that adds them
    When Jordan adds the summed sensor as one energy source and both meters reset
    Then Jordan should see the day's total inflated by the reset
    When Jordan replaces it with the two meters as separate sources
    Then Jordan should see the true total
