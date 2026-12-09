# UI: /config/entity-id-format (Settings > System > Entity ID format)
@surface-entity-id-format @P3
Feature: Entity ID format
  Every entity has an ID that automations and dashboards refer to. I would
  rather those IDs follow my own naming pattern than whatever Home Assistant
  picks, both for new devices and for the ones I already have.

  # Home Assistant 2026.11 already puts the area name first by default, so the
  # choice Jordan makes here is to leave the area out. The device is an MQTT one
  # that announces which room it is in. The format applies to every new entity
  # on the shared instance, so the scenario runs alone (a restart proves the
  # choice sticks) and resets it at the end.
  @intent-entity-id-format/choose @touted-2026.8 @restart @sidecar
  Scenario: Jordan chooses how new entity IDs are built
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    When Jordan chooses to leave the area name out of new entity IDs
    And a device named "Hall Sensor" in the area "Hallway" announces a sensor "Temperature" over MQTT
    Then the entity ID of the "Hall Sensor Temperature" should leave out the area "Hallway"
    When Home Assistant restarts
    Then the choice to leave the area name out should still be selected after the restart
    When Jordan resets the entity ID format to the default

  # Reworded to what Home Assistant 2026.11 does, by design: bringing existing
  # IDs in line is the entities list's "Recreate entity IDs", and that very
  # dialog says automations, scripts, scenes and dashboards keep the old IDs.
  # So the scenario checks that warning instead of an automation following the
  # new ID. The device is the scenario's own MQTT one, put in its area after
  # its ID was made: the demo devices' IDs are used by other scenarios.
  # 2026.11 already puts the area first by default.
  @intent-entity-id-format/apply-existing @sidecar
  Scenario: Jordan brings existing entity IDs in line with the chosen format
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has chosen to put the area name before the device name in new entity IDs
    And the device "Guest Lamp" is in the area "Guest bedroom" with an entity ID that does not follow that choice
    When Jordan applies the chosen format to the existing entity IDs of the device "Guest Lamp"
    Then Home Assistant should warn that automations and dashboards keep the old entity IDs
    When Jordan confirms the new entity IDs
    Then Jordan should see the entity ID of the device "Guest Lamp" changed to follow the chosen format
