# UI: the details dialog opened from any device (more info)
@surface-more-info @P1
Feature: Device details dialog
  Tapping a device opens its details: the one place to control it properly,
  see what it did lately, tidy its name and room, and find what depends on it.

  # Every device's state is set inside the scenario: the thermostat is
  # stepped to the target from wherever it is, and the vacuum is sent home
  # first if a previous run left it cleaning.
  @intent-more-info/control @touted-2026.5
  Scenario: Jordan controls a light, a thermostat and a vacuum from their details
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a light named "Living Room RGBWW Lights", a thermostat named "Hvac" and a robot vacuum named "Demo vacuum 0 ground floor" that is docked
    When Jordan turns on the "Living Room RGBWW Lights" from its details
    And Jordan dims the "Living Room RGBWW Lights" to 30 percent from its details
    And Jordan sets the color of the "Living Room RGBWW Lights" to blue from its details
    Then the "Living Room RGBWW Lights" should be blue at 30 percent in Home Assistant
    When Jordan sets the thermostat "Hvac" to 23 degrees from its details
    Then the "Hvac" should be set to 23 degrees in Home Assistant
    When Jordan opens the details of the "Demo vacuum 0 ground floor"
    Then Jordan should see start, pause and return home together in one row
    When Jordan starts the "Demo vacuum 0 ground floor" cleaning
    Then the "Demo vacuum 0 ground floor" should be cleaning in Home Assistant

  # The details show a vacuum's battery from a battery sensor on the vacuum's
  # device. The demo's vacuums come without one, so a template sensor linked
  # to the device stands in for the reading a vacuum's own integration brings,
  # and is removed again at the end. The third-floor vacuum is driven by no
  # other feature and stays docked.
  @intent-more-info/control @touted-2026.5
  Scenario: Jordan checks a vacuum's battery from its details
    Given Jordan is signed in to a Home Assistant with demo devices
    And the robot vacuum "Demo vacuum 3 third floor" reports its battery at 87 percent
    When Jordan opens the details of the "Demo vacuum 3 third floor"
    Then Jordan should see the battery at 87 percent at the top of the details
    When Jordan removes the battery reading of the "Demo vacuum 3 third floor" again

  # A switch made for this run (a Toggle helper), deleted at the end: the demo
  # lights are switched by many other scenarios, whose changes would land
  # among this one's.
  @intent-more-info/recent-history
  Scenario: Jordan sees what a device did recently
    Given Jordan is signed in to a Home Assistant with demo devices
    And the switch "Bedside lamp" was turned on and then turned off earlier today
    When Jordan opens the history in the details of the "Bedside lamp"
    Then Jordan should see the "Bedside lamp" turned on and then turned off, with the times, in its history
    When Jordan opens the full history from the details
    Then Jordan should see the history of the "Bedside lamp"
    When Jordan deletes the switch "Bedside lamp" again

  # A switch made for this run (a Toggle helper) stands in for the lamp:
  # renaming a demo light would rename it under every other scenario. The
  # switch is deleted at the end. Icon, room and name changes stay unsaved
  # while Jordan looks at Voice assistants, then are saved together.
  @intent-more-info/settings
  Scenario: Jordan renames a device and changes its icon and room from its settings
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a switch named "Bedroom lamp" in the room "Bedroom"
    When Jordan opens the settings of the "Bedroom lamp" from its details
    And Jordan renames the switch "Bedroom lamp" to "Reading lamp"
    And Jordan picks the icon "mdi:desk-lamp" for the switch
    And Jordan moves the switch to the room "Living Room"
    And Jordan visits the voice assistants tab of its settings and comes back
    And Jordan saves the settings
    Then Jordan should see the switch "Reading lamp" with its new icon in the room "Living Room"
    When Jordan reloads the page
    Then the switch "Reading lamp" should still be in the room "Living Room" after the reload
    When Jordan deletes the switch "Reading lamp" again

  # Related in HA 2026.11 lists the automations, scripts and scenes that use
  # a device (and its area, device and groups); dashboards are not among the
  # things it looks through, so this scenario does not ask for one. Choosing
  # an item opens that item's own details.
  @intent-more-info/related
  Scenario: Jordan finds what uses a device
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a light named "Office RGBW Lights"
    And Jordan has an automation named "Porch light at sunset" that uses the "Office RGBW Lights"
    And Jordan has a script named "Goodnight" that uses the "Office RGBW Lights"
    And Jordan has a scene named "Movie night" that uses the "Office RGBW Lights"
    When Jordan opens the details of the "Office RGBW Lights"
    And Jordan looks at what is related to it
    Then Jordan should see the automation "Porch light at sunset" listed as related
    And Jordan should see the script "Goodnight" listed as related
    And Jordan should see the scene "Movie night" listed as related
    When Jordan chooses the related automation "Porch light at sunset"
    Then Jordan should see the details of the automation "Porch light at sunset"
    # The automation would switch the shared light on every sunset.
    When Jordan cleans up the automation "Porch light at sunset"

  # A device's details lead to its device page (Device info, in their menu),
  # whose "Add to…" offers "Add to a dashboard": Home Assistant adds a section
  # with the device's cards. The details' own "Add to…" lists automations and
  # scripts only. Adding a card changes nothing about the light itself.
  @intent-more-info/add-to
  Scenario: Jordan adds a device to a dashboard from its details
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel"
    When Jordan opens the details of the "Office RGBW Lights"
    And Jordan adds the device to the dashboard "Home panel" from its details
    Then Jordan should see a card for the "Office RGBW Lights" on the dashboard "Home panel"

  # Not in Home Assistant 2026.11.0: a device's details cannot add it to the
  # Overview's favorites. Checked in frontend 20261028.4: the details menu
  # offers Add to… (automations and scripts), Device info, Related, Settings
  # and, for lights, covers, valves and timers, their own favorite colors or
  # positions; Overview favorites (favorite_entities) are written only by the
  # Overview's own editor (Edit Overview page).
  @pending @not-in-release @intent-more-info/add-to
  Scenario: Jordan adds a device to favorites from its details
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the details of the "Office RGBW Lights"
    And Jordan adds the "Office RGBW Lights" to their favorites from its details
    Then Jordan should see the favorite "Office RGBW Lights" among the favorites on the Overview
