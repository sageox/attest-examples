Feature: Rooms
  Owners model the house as rooms and put each device where it really is, so
  the device, its controls and the room all agree.

  Scenario: An owner creates a room and moves a device into it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates the room "Sunroom"
    And Jordan moves the "Hall Window" device into that room
    Then Jordan should see the device listed in the room, the room on the device, and the device's controls in the room too
