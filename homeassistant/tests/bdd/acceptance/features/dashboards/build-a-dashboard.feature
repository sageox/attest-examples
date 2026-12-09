Feature: Building a dashboard of your own
  Owners make dashboards for a purpose, like a wall tablet in the hallway,
  and fill them with the few controls that matter there. What they add has to
  be saved, and the controls have to work.

  # Picking the device first and choosing from live card previews is the card
  # picker introduced in 2026.6.
  Scenario: An owner builds a hallway tablet dashboard with a switch for the office light
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a dashboard named "Hallway tablet"
    And Jordan adds the "Office RGBW Lights" to it by picking the light and then the "Tile - Toggle" card it suggests
    Then the dashboard should still show the "Office RGBW Lights" card after a reload
    When Jordan flips the "Office RGBW Lights" with the switch on that card
    Then the "Office RGBW Lights" should stay the way Jordan switched it after a reload

  # The shortcut card was introduced in 2026.5. It names itself after the page
  # it goes to.
  Scenario: An owner adds a one-tap shortcut to the Energy dashboard
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a dashboard named "Kitchen tablet"
    And Jordan adds a shortcut card that goes to "Energy"
    Then the dashboard should still show the "Energy" card after a reload
    When Jordan taps the "Energy" shortcut
    Then the "Energy" page should open
