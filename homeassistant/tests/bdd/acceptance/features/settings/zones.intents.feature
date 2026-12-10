# UI: /config/zone (Settings > Areas, labels & zones > Zones)
@surface-zones @P2
Feature: Zones
  Zones are places that matter to me, like home or work. When a phone enters or
  leaves one, Home Assistant knows who is home or away, so I draw each zone on
  the map and size it to fit the place.

  # The map's tiles come through Home Assistant from the internet; the zone's
  # name and radius are typed into its form, which works either way.
  @intent-zones/create-edit @container-partial
  Scenario: Jordan draws a Work zone on the map and adjusts its size
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a zone named "Work" with a radius of "200 meters"
    Then Jordan should see the zone "Work" in the zones list
    And Jordan should see the zone "Work" in the entities list
    When Jordan changes the radius of the zone "Work" to "350 meters"
    And Jordan reloads the page
    Then the zone "Work" should still have a radius of "350 meters" after the reload

  # Draws on the 2024.7 "Change the radius of your home zone" headline.
  # The home zone's dialog takes the place as a latitude and longitude as well
  # as on its map, so the scenario types it (a spot in open countryside, no
  # one's address). The phone starts away, so only the bigger home brings
  # Alex home. Home's place and size belong to the whole installation: the
  # scenario puts both back at the end.
  @intent-zones/home-zone @touted-2024.7 @container-partial
  Scenario: Jordan moves the home location and makes home bigger
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a person named "Alex Example" tracked by the device tracker "Pixel phone", which reports it is away
    When Jordan moves the home location to latitude "45.0" and longitude "-75.0"
    And Jordan changes the radius of the home zone to "300 meters"
    And Jordan reloads the page
    Then the home zone should still be at latitude "45.0" and longitude "-75.0" with a radius of "300 meters" after the reload
    When the device tracker "Pixel phone" reports it is "200 meters" from home
    Then the person "Alex Example" should be home in Home Assistant
    When Jordan puts the home location and the size of the home zone back the way they were
