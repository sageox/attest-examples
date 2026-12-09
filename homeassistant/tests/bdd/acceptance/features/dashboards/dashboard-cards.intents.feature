# UI: card and badge editors in the dashboard editor
@surface-dashboard-cards @P1
Feature: Cards and badges
  Cards and badges are the building blocks of my dashboards: charts, tiles,
  lists, forecasts, pictures and maps. I want each one to show readable
  names, respond to my taps and keep working as Home Assistant gets new ones.

  # The demo's outside sensors stand in; a fresh instance holds less than a
  # day of history, so the zoom takes part of what there is rather than the
  # morning. On 2026.11 the history graph card zooms each chart on its own
  # (its charts are not linked); History links its charts, so the zoom
  # together is checked there.
  @intent-dashboard-cards/charts @touted-2026.9 @touted-2026.11
  Scenario: Jordan charts two sensors with readable names, units and zoom
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Climate panel" open for editing
    When Jordan adds a history graph card for the sensors "Outside Temperature" and "Outside Humidity" to the dashboard "Climate panel"
    Then Jordan should see a chart for "Outside Temperature" and one for "Outside Humidity" on the dashboard "Climate panel"
    And each chart should show the sensor's name and unit
    When Jordan zooms into one of the charts of the sensors "Outside Temperature" and "Outside Humidity" in History
    Then both charts should zoom to the same stretch of time together

  # Home Assistant reads a chart's points out (Chart2Music) once the keyboard
  # reaches it: the steps tab in from the card's History link, then step with
  # the right arrow.
  @intent-dashboard-cards/charts @touted-2026.9
  Scenario: Jordan steps through a chart with the keyboard
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Climate panel" open for editing
    When Jordan adds a history graph card for the sensors "Outside Temperature" and "Outside Humidity" to the dashboard "Climate panel"
    And Jordan steps through a chart with the keyboard
    Then each step should announce the time and value of the next point

  # Demo devices stand in: "Bed Light" is the demo's only light with effects,
  # "Living Room Window" opens and closes, and "Lounge room" is the player
  # with sources (dvd and youtube). The window starts closed.
  @intent-dashboard-cards/tile-controls @touted-2026.5 @touted-2026.9 @touted-2026.11
  Scenario: Jordan controls a light, a cover and a media player from tile cards
    Given Jordan is signed in to a Home Assistant with demo devices
    And the window "Living Room Window" is closed
    And Jordan has a dashboard named "Home panel" with tile cards for the light "Bed Light", the window "Living Room Window" and the media player "Lounge room"
    When Jordan dims the "Bed Light" to 40 percent from its tile
    And Jordan picks a blue color for the "Bed Light" on its tile
    Then the "Bed Light" should be blue at 40 percent in Home Assistant
    When Jordan picks the effect "Rainbow" for the "Bed Light" on its tile
    Then the "Bed Light" should be running the effect "Rainbow" in Home Assistant
    When Jordan opens the "Living Room Window" from its tile
    Then the "Living Room Window" should be open in Home Assistant
    When Jordan picks the source "youtube" for the "Lounge room" on its tile
    Then the "Lounge room" should be playing from "youtube" in Home Assistant

  # No demo thermostat has a reading with a name of its own. The Sun device
  # and its "Next dawn" reading show the same naming: the card puts the
  # device's name in front of the reading's. The scenario gives the device its
  # own name back at the end, so it is left as it was found.
  @intent-dashboard-cards/entities-names @touted-2025.11 @touted-2026.11
  Scenario: Jordan's entities card keeps readable names when a device is renamed
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with an entities card listing the "Next dawn" reading of the device "Sun" without a custom name
    When Jordan opens the dashboard "Home panel"
    Then Jordan should see the entities card on the dashboard "Home panel" read "Sun Next dawn"
    When Jordan renames the device "Sun" to "Daylight"
    Then Jordan should see the entities card on the dashboard "Home panel" read "Daylight Next dawn" without editing the card
    When Jordan removes the custom name from the device "Daylight"
    Then Jordan should see the entities card on the dashboard "Home panel" read "Sun Next dawn"

  # Replays home-assistant/frontend#53829: choosing the Hourly tab in a weather
  # entity's details still showed the daily forecast. Broken in Core 2026.9.0b0
  # (beta only); fixed in 2026.9.0 (frontend 20260826.2, PR #53841).
  @intent-dashboard-cards/weather-thermostat @touted-2026.6 @regression @frontend-53829
  Scenario: Jordan reads the hourly forecast and sets the thermostat from cards
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with a weather card for "Home weather" and a thermostat card for "Hvac"
    When Jordan opens the dashboard "Home panel"
    Then Jordan should see the highs and lows for the coming days on the weather card
    When Jordan opens the details of the weather card "Home weather"
    And Jordan switches to the hourly forecast
    Then Jordan should see the hourly forecast, not the daily one
    When Jordan sets the thermostat card "Hvac" to 22 degrees
    Then the "Hvac" should be set to 22 degrees in Home Assistant

  # The photo is a synthetic image shipped with the corpus
  # (tests/bdd/acceptance/fixtures/house-front.png). The scenario removes its
  # copy from My media again at the end.
  @intent-dashboard-cards/pictures-maps @restart
  Scenario: Jordan shows a house photo as the background and on a picture card
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan sets the photo "house-front.png" from their computer as the background of the dashboard "Home panel"
    And Jordan adds a picture card showing the photo "house-front.png" from their computer
    Then Jordan should see the photo as the background of the dashboard "Home panel"
    And the dashboard "Home panel" should show the photo "house-front.png"
    When Home Assistant restarts
    Then the photo should still be the background of the dashboard "Home panel" after the restart
    And the dashboard "Home panel" should show the photo "house-front.png"
    When Jordan deletes the photo "house-front.png" from their media

  # "Taylor Example" is the household member every set-up instance has, at
  # home (scripts/ha.sh seeds the phone that tracks them). The scenario only
  # reads where Taylor is; it never moves them.
  @intent-dashboard-cards/pictures-maps
  Scenario: Jordan shows the household on a map card
    Given Jordan is signed in to a Home Assistant with demo devices
    And the household member "Taylor Example" is at home
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan adds a map card showing the person "Taylor Example" and the zone "Home" to the dashboard "Home panel"
    Then Jordan should see "Taylor Example" on the map card at the zone "Home"

  # The power sensors are template helpers made per run. The demo has no door
  # anyone can open, so the kitchen window stands in for the back door, and
  # the scenario closes it again at the end.
  @intent-dashboard-cards/newer-cards @touted-2026.2 @touted-2026.5 @touted-2026.11
  Scenario: Jordan adds a distribution card, a shortcut card and an alert badge
    Given Jordan is signed in to a Home Assistant with demo devices
    And the power sensors "Washer", "Oven" and "Dryer" report 100 W, 300 W and 600 W
    And the window "Kitchen Window" is closed
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan adds a distribution card for the power of "Washer", "Oven" and "Dryer"
    Then Jordan should see one bar split into three parts, with "Dryer" the largest
    When Jordan adds a shortcut card that opens the Energy dashboard
    Then the shortcut card should show the title and icon of the Energy dashboard
    When Jordan adds an alert badge for the window "Kitchen Window"
    And Jordan opens the window "Kitchen Window"
    Then the badge should show the "Kitchen Window" as open on a colored background
    When Jordan closes the window "Kitchen Window" again
    Then the badge should show the "Kitchen Window" as closed on a plain background
