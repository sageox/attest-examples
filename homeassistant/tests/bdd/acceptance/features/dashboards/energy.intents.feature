# UI: /energy (Energy)
@surface-energy @P2
Feature: Energy dashboard
  The Energy dashboard shows what my home used and made: today, this week or
  any stretch I pick, where it flowed, and which devices used the most.

  # The meters' past is seeded by scripts/ha.sh up: "Total energy 1" uses 12 kWh
  # and "Total energy 2" produces 8 kWh every whole day (UTC, the fixture's
  # time zone). Today holds the hours up to when the instance was seeded, so
  # today is checked against the dashboard's own bars and the week against
  # today plus whole days. The energy settings are one per home and start
  # empty: each scenario picks its sources and clears them at the end.
  @intent-energy/usage
  Scenario: Jordan sees how much energy the home used and produced over a period
    Given Jordan is signed in to a Home Assistant with demo devices
    And the home's energy sources are grid consumption from "Total energy 1" and solar production from "Total energy 2"
    When Jordan opens the Energy dashboard
    Then Jordan should see how much energy the home used from "Total energy 1" and produced with "Total energy 2" today
    When Jordan switches the Energy dashboard to this week
    Then Jordan should see the totals of "Total energy 1" and "Total energy 2" for this week
    When Jordan picks a custom range from three days ago to yesterday on the Energy dashboard
    Then Jordan should see the totals of "Total energy 1" and "Total energy 2" for exactly that range
    When Jordan leaves the Energy dashboard and comes back
    Then the Energy dashboard should still show the totals of "Total energy 1" and "Total energy 2" for that range after Jordan comes back
    When Jordan clears the energy settings again

  # Replays home-assistant/frontend#53197: with grid consumption and solar
  # production but no battery, the solar the home used was drawn above the
  # grid energy instead of below it. Broken in Core 2026.7.2; fixed in 2026.8.0
  # (frontend 20260729.0, PR #53230). The regression also replays on 2026.7.2.
  # Yesterday is a whole seeded day with both grid use and solar production.
  @intent-energy/flows @regression @frontend-53197
  Scenario: Jordan sees where energy flowed between grid, solar and home
    Given Jordan is signed in to a Home Assistant with demo devices
    And the home's energy sources are grid consumption from "Total energy 1" and solar production from "Total energy 2", with no battery
    When Jordan opens the Energy dashboard for yesterday, a day with both grid use and solar production
    Then Jordan should see where the energy flowed between the grid, the solar panels and the home
    And Jordan should see the solar the home used drawn below the energy taken from the grid
    And the flow totals should add up to the totals of the energy sources
    When Jordan clears the energy settings again

  # The fixture seeds two energy meters, so two stand in for the household's
  # devices (it has no third). Yesterday, a whole seeded day, makes the totals
  # exact: 12 kWh and 8 kWh.
  @intent-energy/devices @touted-2025.11
  Scenario: Jordan sees which devices used the most energy
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan tracks "Total energy 1" as the device "Dishwasher" and "Total energy 2" as the device "Dryer" on the Energy dashboard
    When Jordan opens the Energy dashboard for yesterday
    Then Jordan should see that "Dishwasher" ("Total energy 1") used more energy than "Dryer" ("Total energy 2") yesterday, each with its own total
    When Jordan switches the individual devices chart to the pie layout
    Then Jordan should see each of the two devices as a slice of the pie
    When Jordan clears the energy settings again

  # The flow sensors and the three water meters are the fixture's
  # (ha/config/ready/configuration.yaml; the meters' past is seeded by
  # scripts/ha.sh up): the house uses 400 L a whole day, the garden 120 L and
  # the pool 80 L of it. Yesterday is a whole day, so the split is exact at
  # any hour; the power graph is the recorder's since the instance started.
  @intent-energy/now-water-gas @touted-2025.12 @touted-2026.3
  Scenario: Jordan sees power right now, plus gas and water use
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan's energy settings include a power sensor, a gas flow sensor and a water flow sensor
    And Jordan's water meters for the house, the garden and the pool are set up with the garden and the pool downstream of the house
    When Jordan opens the Now view of the Energy dashboard
    Then Jordan should see the current power, gas flow and water flow
    When Jordan opens the Energy dashboard overview for today
    Then Jordan should see a power graph for today
    When Jordan opens the water use of the Energy dashboard for yesterday
    Then Jordan should see the house water split into the garden, the pool and the rest
    When Jordan clears the energy settings again

  # The week before is seven whole seeded days (fourteen days are seeded).
  @intent-energy/compare
  Scenario: Jordan compares this week with the week before
    Given Jordan is signed in to a Home Assistant with demo devices
    And the home's energy sources are grid consumption from "Total energy 1" and solar production from "Total energy 2"
    When Jordan opens the Energy dashboard for this week
    And Jordan compares it with the week before
    Then Jordan should see this week's energy next to the energy of the week before
    When Jordan clears the energy settings again
