# UI: /map (Map)
@surface-map @P2
Feature: Map
  The Map shows where everyone in the household is and the places Home
  Assistant knows about, such as home, the gym or school.

  # "Taylor Example" is the person the fixture seeds at home; the scenario
  # never moves Taylor. "Sam Example" is this run's own (tagged per run),
  # tracked by a phone of its own that reports with GPS the way a phone
  # integration does (device_tracker.see from Tools > Actions). Sam and the
  # "Gym" zone are removed at the end.
  # Known failure on Home Assistant 2026.11.0 (@finding, intermittent): in some
  # runs the Map opened without its overview (no People, Devices or Zones
  # tabs), so there was no Zones tab to open; a reload brought it back.
  @finding @intent-map/where-people @touted-2026.10 @container-partial
  Scenario: Jordan sees where everyone is on the map
    Given Jordan is signed in to a Home Assistant with demo devices
    And the persons "Taylor Example" and "Sam Example" are both in the zone "Home" and a zone named "Gym" exists
    When Jordan opens the Map
    Then Jordan should see "Taylor Example" and "Sam Example" together on the zone "Home"
    When Jordan opens the Zones tab of the overview and selects "Home"
    Then Jordan should see "Taylor Example" and "Sam Example" listed there
    When "Sam Example" moves to the zone "Gym"
    Then Jordan should see "Sam Example" on the zone "Gym" on the map
    When Jordan removes the person "Sam Example" and the zone "Gym" again

  # Map tiles come from the internet; the zones are drawn by Home Assistant
  # whether the tiles load or not. The zones this scenario makes are removed
  # at the end.
  @intent-map/zones @touted-2026.10 @container-partial
  Scenario: Jordan sees the zones drawn on the map
    Given Jordan is signed in to a Home Assistant with demo devices
    And the zones "Home", "Gym" and "School" exist
    When Jordan opens the Map
    Then Jordan should see the zones "Home", "Gym" and "School" drawn on the map with their names
    When Jordan removes the zones "Gym" and "School" again
