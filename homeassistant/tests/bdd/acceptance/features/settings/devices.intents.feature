# UI: /config/devices/dashboard, /config/devices/device/<id> (Settings > Devices & services > Devices)
@surface-devices @P1
Feature: Devices
  Every lamp, sensor and lock I have set up shows up here as a device. I come
  to find one, open it to use its controls, give it a name and a room, and
  clear out the ones I no longer own.

  # The scenario puts a device in an area of its own, so the search, the
  # filter and the area check see only this run's room.
  @intent-devices/find
  Scenario: Jordan finds a device by name, room or integration and the filters stay put
    Given Jordan is signed in to a Home Assistant with demo devices
    And the device "Speed" is in the area "Pantry"
    When Jordan searches the devices list for the area "Pantry"
    Then Jordan should see the device "Speed" in the devices list
    When Jordan clears the search and filters the devices list to the integration "Demo" and the area "Pantry"
    Then Jordan should see the device "Speed" in the devices list
    And Jordan should not see the device "Bed Light" in the devices list
    When Jordan goes to another page and comes back to the devices list
    Then the devices list should still be filtered to the integration "Demo" and the area "Pantry"

  # Replays home-assistant/frontend#53467: after a hard refresh the number and
  # select controls on a device page vanished until the next state change.
  # Broken in Core 2026.8.0b4 (beta only); fixed in 2026.8.0 by frontend PR #53471
  # (frontend 20260729.4). Last working release was 2026.7.4.
  # The demo has no one device with both a number and a select control, so the
  # scenario reloads the "Speed" (select) and "volume" (number) pages in turn.
  # It picks two options so a press that did nothing cannot pass, and ends on
  # the demo's own "Ridiculous speed".
  @intent-devices/device-page @touted-2026.8 @regression @frontend-53467
  Scenario: Jordan opens a device and its controls, sensors and related items are all there
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Frost warning" that watches the "Outside Temperature"
    When Jordan opens the device "Speed"
    And Jordan picks "Light speed" on the device's page
    Then Home Assistant should report "Light speed" for the "Speed"
    When Jordan picks "Ridiculous speed" on the device's page
    Then Home Assistant should report "Ridiculous speed" for the "Speed"
    When Jordan reloads the page
    Then Jordan should still see the select control on the device's page after the reload
    When Jordan opens the device "volume"
    And Jordan reloads the page
    Then Jordan should still see the number control on the device's page after the reload
    When Jordan opens the device "Outside Temperature"
    Then Jordan should see the sensor "Outside Temperature" and the automation "Frost warning" on the device's page

  # In 2026.11 a renamed device keeps its entity IDs, so automations keep
  # working; Recreate entity IDs then makes the IDs follow the new name, and
  # HA warns that automations and dashboards are not updated. The scenario
  # checks the automation before that, as HA intends. Renaming changes IDs
  # other scenarios use, so it runs alone (@restart: the serial pass) and puts
  # the name and ID back.
  @intent-devices/rename @touted-2026.11 @restart
  Scenario: Jordan renames a device and its entities and entity IDs follow
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Evening glow" that turns on the "Office RGBW Lights"
    When Jordan creates a dashboard named "Study"
    And Jordan adds the device "Office RGBW Lights" to that dashboard from the device's page
    And Jordan renames the device "Office RGBW Lights" to "Study Lights" in its device settings
    Then Jordan should see the device "Study Lights" in the devices list
    And Jordan should see the device "Study Lights" on that dashboard without refreshing the page
    And the automation "Evening glow" should still turn on the "Study Lights"
    When Jordan recreates the device's entity IDs from its new name
    Then Jordan should see the entity "Study Lights" in the entities list, with an entity ID that matches the new name
    When Jordan renames the device back to "Office RGBW Lights" and restores its entity ID
    Then the "Office RGBW Lights" should have its original entity ID again

  # @intent-devices/assign-area is executable in features/settings/rooms.feature

  # Demo fans have no device, so the scenario adds a window cover instead.
  @intent-devices/add-to-dashboard
  Scenario: Jordan adds a device to a dashboard from the device's own page
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a dashboard named "Upstairs"
    And Jordan adds the device "Living Room Window" to that dashboard from the device's page
    Then Jordan should see the device "Living Room Window" on that dashboard without refreshing the page
    When Jordan reloads the page
    Then the device "Living Room Window" should still be on that dashboard after the reload

  # The device is an MQTT one, the kind of integration that lets its devices
  # be deleted (Demo and the helpers do not): it announced itself once, then
  # went offline for good. Its announcement is not kept by the broker, so no
  # other instance on the shared broker picks it up later.
  @intent-devices/disable-delete @sidecar
  Scenario: Jordan disables and then deletes a device that no longer exists in the home
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a device named "Old Thermostat" that no longer exists in the home
    When Jordan disables the device "Old Thermostat"
    Then Jordan should see the device "Old Thermostat" marked as disabled in the devices list
    When Jordan deletes the device "Old Thermostat"
    Then Jordan should no longer find the device "Old Thermostat" in the devices list
    And Jordan should not see any entity of the device "Old Thermostat" in the entities list
