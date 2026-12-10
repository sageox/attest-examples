# UI: /light (Lights)
@surface-light @P2
Feature: Lights
  The Lights dashboard answers "what's on right now?" room by room, and lets
  me switch off, dim or recolor a whole room without opening each lamp.

  @intent-light/which-on
  Scenario: Jordan sees which lights are on, room by room, and switches them off
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Entrance Color + White Lights" in the room "Kitchen" and the "Ceiling Lights" in the room "Living Room" are on
    When Jordan opens Lights
    Then Jordan should see the "Entrance Color + White Lights" on under the room "Kitchen"
    And Jordan should see the "Ceiling Lights" on under the room "Living Room"
    When Jordan switches off the lights in the room "Kitchen"
    Then the "Entrance Color + White Lights" should be off in Home Assistant
    And the "Ceiling Lights" should be on in Home Assistant
    # Rooms on the shared demo lights are state other scenarios read.
    When Jordan puts the "Entrance Color + White Lights" and the "Ceiling Lights" back in the rooms they were in

  # HA 2026.11's Lights dashboard switches a room's lights on or off together,
  # but dims and recolors one light at a time. A light group (Settings >
  # Helpers > Group) is how a room is dimmed and recolored from one place: its
  # details set every light in it at once, and it shows on the Lights
  # dashboard like any light. The group is made for the run and deleted again.
  @intent-light/adjust-room
  Scenario: Jordan dims and recolors a room of lights from one place
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Kitchen Lights" are on
    And the "Ceiling Lights" are on
    And Jordan has a light group named "Living room lights" holding the "Kitchen Lights" and the "Ceiling Lights"
    When Jordan opens Lights
    And Jordan opens the light "Living room lights" from the Lights dashboard
    And Jordan dims the "Living room lights" to 30 percent from its details
    And Jordan sets the color of the "Living room lights" to blue from its details
    Then the "Kitchen Lights" should be blue at 30 percent in Home Assistant
    And the "Ceiling Lights" should be blue at 30 percent in Home Assistant
    When Jordan deletes the light group "Living room lights"
