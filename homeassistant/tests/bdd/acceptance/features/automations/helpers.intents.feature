# UI: /config/helpers (Settings > Devices & services > Helpers)
@surface-helpers @P1
Feature: Helpers
  Helpers are the little pieces I add myself: a switch for guest mode, a
  number, a timer, a sensor that adds things up. I create them here, find them
  again, and use them in my automations and dashboards.

  @intent-helpers/simple
  Scenario: Jordan creates a simple helper: a toggle, a number and a dropdown
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a toggle helper named "Guest mode" from the Helpers page
    And Jordan creates a number helper named "Target offset" that goes from -10 to 10
    And Jordan creates a dropdown helper named "House mode" with the options "Home", "Away" and "Sleep"
    Then Jordan should see the helper "Guest mode" in the helper list
    And Jordan should see the helper "Target offset" in the helper list
    And Jordan should see the helper "House mode" in the helper list
    When Jordan turns on the helper "Guest mode"
    And Jordan sets the helper "Target offset" to -5
    And Jordan chooses "Away" for the helper "House mode"
    Then the helper "Guest mode" should be on in Home Assistant
    And the helper "Target offset" should be -5 in Home Assistant
    And the helper "House mode" should be "Away" in Home Assistant

  # frontend#53392: broken in 2026.7.4, fixed by frontend#53401 (2026.8).
  # The block is drawn up to noon on Wednesday, the middle of the week grid:
  # where a drag grabs the grid on this release and on the broken one, which
  # draws the grid differently, with both ends of every drag on screen.
  @intent-helpers/time-based @regression @frontend-53392
  Scenario: Jordan creates a timer and a schedule and uses them
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Bed Light"
    When Jordan creates a timer helper named "Tea timer" that lasts 10 seconds
    And Jordan creates an automation named "Tea ready" that turns on the "Bed Light" when the timer "Tea timer" finishes
    And Jordan starts the timer "Tea timer"
    Then the "Bed Light" should be on in Home Assistant once the timer "Tea timer" has finished
    When Jordan creates a schedule helper named "Heating hours" with a block of time on Wednesday from 10:00 to 12:00
    And Jordan moves that block to start at 11:00
    Then Jordan should be able to save the change to the schedule "Heating hours"
    And the schedule "Heating hours" should still show the block starting at 11:00 after Jordan reloads the page

  # Casey switches the light off from her own session while Jordan keeps the
  # form open. Other scenarios share the lights, so the preview is compared
  # with the number of lights on in the same instant rather than "one less".
  @intent-helpers/template
  Scenario: Jordan creates a template sensor and sees a live preview of its value
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Kitchen Lights" are on at 100% brightness
    And Casey is signed in as a household member without admin rights
    When Jordan starts creating a template sensor helper named "Lights on"
    And Jordan writes a template that counts the lights that are on
    Then Jordan should see a live preview of the sensor's value matching the number of lights on right now
    When Casey turns off the "Kitchen Lights"
    Then Jordan should see the preview drop to the new number of lights on, without leaving the form, once the "Kitchen Lights" is off
    When Jordan finishes creating the helper
    Then Jordan should see the helper "Lights on" in the helper list
    And the helper "Lights on" should show the number of lights on in Home Assistant

  # The demo has one power sensor, and it never changes, so the scenario makes
  # two of its own: template sensors that read 120 W and 80 W. An integral of
  # a steady reading grows only when Home Assistant also integrates over time:
  # the integral's "Max sub-interval", set here to 5 seconds.
  @intent-helpers/derived
  Scenario: Jordan combines and derives sensors with a group and an integral
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has two power sensors, "Desk power" reading 120 W and "Heater power" reading 80 W
    When Jordan creates a group helper named "Total power" that adds up the power sensors "Desk power" and "Heater power"
    And Jordan creates an integral helper named "Energy used" from the "Total power" that integrates every 5 seconds
    Then Jordan should see the helper "Total power" in the helper list
    And Jordan should see the helper "Energy used" in the helper list
    And the helper "Total power" should equal the sum of the power sensors "Desk power" and "Heater power" in Home Assistant
    And the helper "Energy used" should keep growing while the power stays on

  # Every device here is the scenario's own (template switches and a
  # template temperature sensor), and it deletes them at the end: the demo's
  # "Decorative Lights" and "AC" are shared with other features, and showing
  # one as a light hides it, while a thermostat keeps switching the other.
  # Whether the light keeps the switch's room is the pending scenario below.
  @intent-helpers/device-like
  Scenario: Jordan makes existing things act like a device: a switch as a light and a generic thermostat
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a template switch named "Fairy lights"
    And Jordan has a template switch named "Heater" and a template temperature sensor named "Room temperature" that reads 18
    When Jordan makes the template switch "Fairy lights" show up as a light
    Then Jordan should see the light made from the template switch "Fairy lights" in the helper list
    When Jordan turns on the light made from the template switch "Fairy lights"
    Then the template switch "Fairy lights" should be on in Home Assistant
    When Jordan turns off the light made from the template switch "Fairy lights"
    Then the template switch "Fairy lights" should be off in Home Assistant
    When Jordan creates a generic thermostat helper named "Room heating" that switches the "Heater" based on the "Room temperature"
    And Jordan sets the thermostat "Room heating" to heat to 22 degrees
    Then the template switch "Heater" should be on in Home Assistant
    When Jordan deletes the helpers this scenario made
    Then none of the helpers this scenario made should be left in Home Assistant

  # The light takes its room from the switch's device: Home Assistant copies
  # the device, the name and the voice settings, not a room set on the switch
  # itself (a template switch put in a room on its own has no device, and its
  # light lands in no room). So the switch here is on a device of its own: an
  # MQTT plug that announced itself in its room, not kept by the broker.
  @intent-helpers/device-like @sidecar
  Scenario: Jordan's switch shown as a light stays in the switch's room
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a switch on a device of its own in the room "Bedroom"
    When Jordan makes that switch show up as a light
    Then Jordan should see the light in the room "Bedroom" like the switch

  @intent-helpers/kit-create @kit-create
  Scenario: Jordan creates a helper from Helpers or from Add device and finds it in the list
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a toggle helper named "Guest mode" from the Helpers page
    Then Jordan should see the helper "Guest mode" in the helper list
    When Jordan creates a toggle helper named "Vacation mode" from Add device
    Then Jordan should see the helper "Vacation mode" in the helper list

  @intent-helpers/kit-edit @kit-edit
  Scenario: Jordan changes an existing helper and the change takes effect
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a number helper named "Target offset" that goes from -10 to 10
    When Jordan changes the helper "Target offset" so it goes from -10 to 20
    And Jordan sets the helper "Target offset" to 15
    Then the helper "Target offset" should be 15 in Home Assistant

  @intent-helpers/kit-rename @kit-rename
  Scenario: Jordan renames a helper
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Guest mode" that is on
    When Jordan renames the helper "Guest mode" to "Visitor mode"
    Then Jordan should see the helper "Visitor mode" in the helper list
    And Jordan should not see the helper "Guest mode" in the helper list
    And the helper "Visitor mode" should be on in Home Assistant

  @restart @intent-helpers/kit-delete @kit-delete
  Scenario: Jordan deletes a helper and knows it is really gone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Guest mode"
    When Jordan deletes the helper "Guest mode"
    Then Jordan should not see the helper "Guest mode" in the helper list
    And the helper "Guest mode" should no longer exist in Home Assistant
    When Home Assistant restarts
    Then Jordan should not see the helper "Guest mode" in the helper list

  # The demo has one power sensor, so the group adds up its two gas meters.
  @restart @intent-helpers/kit-persists @kit-persists
  Scenario: Jordan's helpers and their values are still there after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Guest mode" that is on
    And Jordan has a group helper named "Total gas" that adds up the "Total gas 1" and "Total gas 2" sensors
    When Jordan opens Helpers
    And Jordan reloads the page
    Then the helper "Guest mode" should still be in the helper list after the reload
    When Home Assistant restarts
    Then the helper "Guest mode" should still be on after the restart
    And the helper "Total gas" should still equal the sum of the "Total gas 1" and "Total gas 2" sensors after the restart

  # Jordan makes the helper; Casey, signed in alongside, opens Helpers.
  @intent-helpers/kit-non-admin @kit-non-admin
  Scenario: Casey cannot open or change helpers
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Guest mode"
    And Casey is signed in as a household member without admin rights
    When Casey opens Helpers
    Then Casey should be kept out of Helpers and returned to their dashboard
