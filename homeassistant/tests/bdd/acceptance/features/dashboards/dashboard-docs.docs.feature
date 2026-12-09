# UI: dashboards (cards from the Home Assistant documentation)
@surface-dashboard-docs @P2
Feature: Dashboard cards from the documentation
  I put status on my dashboard that follows my home, and I wire each tap on
  a tile to its own job. The docs promise these cards behave a certain way;
  these scenarios hold them to it.

  # https://www.home-assistant.io/dashboards/entity-filter/
  # "Allows hiding of card when no entities returned by filter."
  # Both lists look at the same three demo lights. The scenario sets their
  # states first (other scenarios share the instance) and leaves them off.
  @intent-docs-entity-filter-lights-on
  Scenario: Jordan lists only the lights left on, and the list disappears when none are
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Lights left on" with two lists of the lights left on, one that hides when empty
    When Jordan switches the lights "Kitchen Lights", "Bed Light" and "Ceiling Lights" off from the dashboard "Lights left on"
    Then Jordan should see the list "Left on" still on the dashboard with no lights in it
    And Jordan should not see the list "Left on (hides)" on the dashboard
    When Jordan switches the light "Bed Light" on from the dashboard "Lights left on"
    Then Jordan should see only the light "Bed Light" in the list "Left on"
    And Jordan should see only the light "Bed Light" in the list "Left on (hides)"
    When Jordan switches the lights "Kitchen Lights", "Bed Light" and "Ceiling Lights" off from the dashboard "Lights left on"

  # https://www.home-assistant.io/dashboards/markdown/
  # "JavaScript in HTML blocks is not supported."
  # The page is marked once it is open and the light is switched from its own
  # tile on that same page, so the sentence can only have changed live.
  @intent-docs-markdown-status-sentence
  Scenario: Jordan puts a status sentence on his dashboard that follows his kitchen light
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Status board" with a Markdown card that says whether the kitchen light is on and an HTML block holding a script
    When Jordan switches the light "Kitchen Lights" off from the dashboard "Status board"
    Then Jordan should read "The kitchen light is off." on the dashboard
    When Jordan keeps the dashboard open without reloading it
    And Jordan switches the light "Kitchen Lights" on from the dashboard "Status board"
    Then Jordan should read "The kitchen light is on." on the dashboard without the page reloading
    When Jordan reloads the dashboard
    Then Jordan should see that the script in the HTML block did not run while the card still reads normally
    When Jordan switches the light "Kitchen Lights" off from the dashboard "Status board"

  # https://www.home-assistant.io/dashboards/tile/
  # "The circular background behind an icon indicates that there is a tap action."
  # A hold is a press kept still past 500 ms; the harness has no hold gesture,
  # so the press-drag-release by zero pixels stands in for it. Double tap is
  # not covered: the harness cannot click twice within HA's 250 ms window.
  @intent-docs-tile-three-actions
  Scenario: Jordan gives a tile its own tap, icon tap and hold actions and each does only its own job
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Light controls" whose tile for the kitchen light opens details on a tap, toggles from its icon and acts on hold
    When Jordan switches the lights "Kitchen Lights", "Bed Light" and "Ceiling Lights" off from the dashboard "Light controls"
    And Jordan taps the icon of the tile for "Kitchen Lights"
    Then Jordan should see the light "Kitchen Lights" on in Home Assistant
    And Jordan should see no details open
    When Jordan taps the name of the tile for "Kitchen Lights"
    Then Jordan should see the details of the light open
    And Jordan should see the light "Kitchen Lights" on in Home Assistant
    When Jordan closes the details
    And Jordan presses and holds the tile for "Kitchen Lights"
    Then Jordan should see the light "Bed Light" on in Home Assistant
    And Jordan should see the light "Kitchen Lights" on in Home Assistant
    And Jordan should see no details open
    When Jordan reloads the dashboard
    And Jordan taps the icon of the tile for "Kitchen Lights"
    Then Jordan should see the light "Kitchen Lights" off in Home Assistant
    When Jordan switches the lights "Kitchen Lights", "Bed Light" and "Ceiling Lights" off from the dashboard "Light controls"

  # https://www.home-assistant.io/dashboards/sections/
  # "An automatic section picks its cards itself, and stays up to date when you
  # add or remove devices and entities."
  # The demo keeps its lights out of the rooms; the scenario makes a floor and a
  # room (tagged per run), moves lights in, and takes them out again at the end.
  @intent-docs-sections-automatic-then-manual
  Scenario: Jordan's automatic section keeps up with his lights until he makes it manual
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Ground floor" has a room "Hall" holding the light "Office RGBW Lights"
    And Jordan has a dashboard named "Home panel" with the sections "Kitchen" and "Living room", each with a card, open for editing
    When Jordan adds an automatic section for the lights on the "Ground floor"
    And the light "Entrance Color + White Lights" is moved into the room "Hall"
    Then Jordan should see the new light in the automatic section without editing it
    When Jordan converts the automatic section to a manual one
    And the light "Living Room RGBWW Lights" is moved into the room "Hall"
    Then Jordan should see the manual section keep the lights "Office RGBW Lights" and "Entrance Color + White Lights" but not "Living Room RGBWW Lights"
    When Jordan takes the lights out of the room again
