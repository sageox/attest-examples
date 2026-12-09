# UI: /config/areas/dashboard, /config/areas/area/<id> (Settings > Areas, labels & zones > Areas)
@surface-areas @P2
Feature: Areas
  Areas are the rooms and floors of my house. I set them up once so Home
  Assistant understands where things are, then use them to find devices, group
  lights and order my dashboards the way I walk through the house.

  # Draws on the 2024.4 "Floors" headline: turning off the lights on a floor.
  @intent-areas/create-assign @touted-2024.4
  Scenario: Jordan creates a floor and a room and puts a device in it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned on the "Ceiling Lights"
    When Jordan creates a floor named "Upstairs"
    And Jordan creates an area named "Guest bedroom" on the floor "Upstairs"
    And Jordan puts the device "Ceiling Lights" in the area "Guest bedroom"
    Then Jordan should see the area "Guest bedroom" on the floor "Upstairs" in the areas list
    And Jordan should see the device "Ceiling Lights" in the area "Guest bedroom" in the devices list
    When Jordan turns off the lights on the floor "Upstairs"
    Then the "Ceiling Lights" should be off in Home Assistant

  # The order is global and Save writes the whole list, so this runs alone
  # (@restart: the serial pass) and reorders only floors and areas it makes.
  # Each floor gets a room of its own: the Overview leaves out an empty floor.
  @intent-areas/reorder @touted-2025.12 @restart
  Scenario: Jordan puts the rooms and floors in the order the house is laid out
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has floors named "Downstairs" and "Upstairs", each with a room, listed with "Downstairs" first
    And Jordan has areas named "Attic" and "Living room" listed with "Attic" first
    When Jordan moves the area "Living room" above the area "Attic" in the reorder menu
    And Jordan moves the floor "Upstairs" above the floor "Downstairs" in the reorder menu
    Then the Overview should list the area "Living room" before the area "Attic"
    And the Overview should list the floor "Upstairs" before the floor "Downstairs"
    When Jordan reloads the page
    Then the area "Living room" should still come before the area "Attic" after the reload
    And the floor "Upstairs" should still come before the floor "Downstairs" after the reload

  # Each scenario moves its own demo devices, so concurrent scenarios never
  # move each other's. Both devices here have several entities, so their
  # entities' names differ from the device names. Home Assistant 2026.11's area
  # page lists the devices; its Entities section holds only entities linked to
  # the area directly, so the devices' own entities are checked in the
  # Entities list, where they show the area they inherit.
  @intent-areas/area-page
  Scenario: Jordan opens a room and sees everything in it
    Given Jordan is signed in to a Home Assistant with demo devices
    And the devices "Outside Temperature" and "Push" are in the area "Guest bedroom"
    When Jordan opens the area "Guest bedroom"
    Then Jordan should see the device "Outside Temperature" and the device "Push" on the page for the area "Guest bedroom"
    And Jordan should see every entity of those devices in the area "Guest bedroom" in the entities list

  @intent-areas/rename-delete
  Scenario: Jordan renames and then deletes a room without breaking what uses it
    Given Jordan is signed in to a Home Assistant with demo devices
    And the device "Entrance Color + White Lights" is in the area "Guest bedroom"
    And Jordan has an automation named "Evening glow" that turns on the lights in the area "Guest bedroom"
    When Jordan renames the area "Guest bedroom" to "Spare room"
    Then the automation "Evening glow" should still turn on the lights in the area "Spare room"
    When Jordan deletes the area "Spare room"
    Then Jordan should not see the area "Spare room" in the areas list
    And Jordan should still see the device "Entrance Color + White Lights" in the devices list, without an area
