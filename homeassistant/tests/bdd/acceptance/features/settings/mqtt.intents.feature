# UI: /config/mqtt (Settings > Connectivity > MQTT)
@surface-mqtt @P2
Feature: MQTT
  Many of my sensors and switches talk to Home Assistant through an MQTT
  broker. I connect the broker once, let devices announce themselves, add the
  odd one by hand, and watch the messages when something does not behave.

  # The broker is a Mosquitto container in this instance's Docker project, which
  # Home Assistant reaches as "mosquitto". Home Assistant keeps one MQTT
  # connection, so this journey first removes the one other scenarios use; it
  # runs alone (a restart also proves the new setting sticks). The setting is the
  # client ID rather than the protocol version: Home Assistant's own help text
  # says it silently moves to protocol 5 whenever the broker supports it, and
  # Mosquitto 2 does, so 3.1.1 never sticks.
  @intent-mqtt/connect @restart @sidecar
  Scenario: Jordan connects Home Assistant to the MQTT broker
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is not connected to an MQTT broker yet
    When Jordan connects Home Assistant to the MQTT broker at "mosquitto"
    Then Jordan should see MQTT among the integrations
    And Jordan should see that the MQTT broker is connected
    When Jordan reconfigures the MQTT connection to call itself "porch-hub" at the broker
    And Home Assistant restarts
    Then the MQTT connection should still call itself "porch-hub" after the restart
    And Jordan should see that the MQTT broker is still connected

  # The device is played by the MQTT page's publish card, sending what a real
  # device sends (retained discovery messages, then its states). Home Assistant
  # names a device's entities after the device: "Porch controller Relay".
  @intent-mqtt/discovered @restart @sidecar
  Scenario: Jordan sees a device that announced itself over MQTT with the right entities and states
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    When a device named "Porch controller" announces a switch "Relay" and a sensor "Temperature" over MQTT
    Then Jordan should see the MQTT device "Porch controller" in the devices list
    And Jordan should see the entities "Relay" and "Temperature" on the MQTT device "Porch controller"
    When the switch "Relay" reports "ON" and the sensor "Temperature" reports "21.5" over MQTT
    Then the "Porch controller Relay" should be on in Home Assistant
    And the "Porch controller Temperature" should be 21.5 in Home Assistant
    When Home Assistant restarts
    Then the MQTT device "Porch controller" should still have both entities after the restart

  # Draws on the 2025.7 "Integration sub-entries" headline: no broker details asked twice.
  @intent-mqtt/add-manual @touted-2025.7 @sidecar
  Scenario: Jordan adds an MQTT device by hand under the existing broker connection
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    When Jordan adds an MQTT device named "Workshop fan" with a switch on the topic "workshop/fan/state" from the MQTT integration
    Then Jordan should not be asked for the MQTT broker details again
    And Jordan should see the MQTT device "Workshop fan" under the MQTT integration
    When the MQTT topic "workshop/fan/state" reports "ON"
    Then the "Workshop fan" should be on in Home Assistant
    And Jordan should see that the MQTT broker is still connected

  @intent-mqtt/publish-listen @touted-2026.9 @sidecar
  Scenario: Jordan checks the broker and sends a test message from the MQTT page
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    When Jordan opens the MQTT page under Connectivity
    Then Jordan should see that the MQTT broker is online
    When Jordan listens to the MQTT topic "test/porch" on the same page
    And Jordan publishes "on" to the MQTT topic "test/porch"
    Then Jordan should see the MQTT message "on" received on the topic "test/porch"
    When Jordan stops listening to the MQTT topic "test/porch"
    And Jordan publishes "off" to the MQTT topic "test/porch"
    Then Jordan should not see the MQTT message "off" on the MQTT page
