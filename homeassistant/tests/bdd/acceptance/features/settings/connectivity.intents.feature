# UI: /config/connectivity, /config/zha, /config/zwave_js, /config/matter, /config/thread, /config/bluetooth, /config/serial, /config/modbus, /config/infrared, /config/radio-frequency, /config/lorawan, /knx, /insteon (Settings > Connectivity)
@surface-connectivity @P2
Feature: Connectivity
  My home talks over several networks: Zigbee, Z-Wave, Matter, Thread,
  Bluetooth, LoRaWAN and more. I want one place to find each network, add
  devices to it, see how healthy it is, and fix a device that misbehaves.

  # The radios are mocks beside Home Assistant (ha/sidecars/README.md): an
  # emulated Zigbee coordinator, and a Z-Wave controller with a lock, a sensor,
  # plugs and switches. Each Home Assistant instance has its own. Thread needs
  # no radio to be set up.
  @sidecar @intent-connectivity/find-protocol @touted-2026.1
  Scenario: Jordan finds the settings for each of the home's networks in one place
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up the networks "Zigbee", "Z-Wave" and "Thread"
    When Jordan opens Connectivity in Settings
    Then Jordan should see an entry for each of the networks "Zigbee", "Z-Wave" and "Thread"
    When Jordan opens the entry for the network "Zigbee"
    Then Jordan should land on the settings of the network "Zigbee"

  # The same story applies to Z-Wave, Matter and LoRaWAN; only the network and the pairing step change.
  # The new device is a light waiting in pairing mode on the mock Zigbee network.
  @sidecar @intent-connectivity/pair @touted-2026.11
  Scenario: Jordan adds a new device to a Zigbee network
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up the network "Zigbee" and it is ready for new devices
    When Jordan adds a new device named "Hall switch" to the network "Zigbee"
    Then Jordan should see the new device "Hall switch" in the devices list
    And Jordan should see the device "Hall switch" on the page of the network "Zigbee"

  # The mock Z-Wave network starts as on its first day: the porch switch is
  # reached only through the kitchen plug, on a weak link, and the garden light
  # is out of range.
  @sidecar @intent-connectivity/health-map @touted-2026.9
  Scenario: Jordan sees the health and map of a mesh network
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up the network "Z-Wave" with several devices
    When Jordan opens the map of the network "Z-Wave"
    Then Jordan should see how the devices of the network "Z-Wave" connect to each other
    And Jordan should see which devices have a weak or lost connection

  # The Hall sensor is a mock Z-Wave sensor, unplugged on the mock-hardware page
  # so Home Assistant sees it stop answering. Removing it holds its button, as a
  # person does when Home Assistant asks. Z-Wave, because Zigbee has no
  # separate re-interview.
  @sidecar @intent-connectivity/manage-device @touted-2026.7
  Scenario: Jordan re-interviews, reconfigures and removes a misbehaving device
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a device named "Hall sensor" on the network "Z-Wave" that has stopped reporting
    When Jordan re-interviews the device "Hall sensor"
    Then the "Hall sensor" should report its readings again in Home Assistant
    When Jordan reconfigures the device "Hall sensor"
    Then Jordan should still see the device "Hall sensor" reporting in the devices list
    When Jordan removes the device "Hall sensor" from the network "Z-Wave"
    Then Jordan should not see the removed device "Hall sensor" in the devices list

  # The PIN codes themselves never appear in the scenario; the driver makes one up per run.
  # The lock is a mock Z-Wave lock that keeps users and codes, reset to none first.
  @sidecar @intent-connectivity/locks @touted-2026.4 @touted-2026.6
  Scenario: Jordan manages the users and codes on a smart lock
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a smart lock named "Front door lock"
    When Jordan adds a user named "Sam Example" with a PIN code to the lock "Front door lock"
    Then Jordan should see the user "Sam Example" in the users of the lock "Front door lock"
    When Jordan removes the user "Sam Example" from the lock "Front door lock"
    Then Jordan should not see the user "Sam Example" in the users of the lock "Front door lock"
    And the PIN code of "Sam Example" should no longer be listed for the lock "Front door lock"

  # Radio, serial and Modbus equipment follow the same pattern: set up the link, teach or map it, then use it.
  # The transmitter and receiver are a mock ESPHome IR blaster (ha/sidecars/ir_blaster.py) in front of an
  # LG TV, which Home Assistant drives through LG Infrared. Home Assistant 2026.11 stores no arbitrary
  # codes: it knows the LG remote's commands, and recognizes the one the original remote sends.
  # Known failure on Home Assistant 2026.11.0, frontend 20261028.4 (@finding, expected to fail):
  # the infrared devices panel shows no label for an emitter; the blaster's type reads
  # ", Infrared receiver". Every step before the last passes.
  @finding @sidecar @intent-connectivity/ir-rf-serial @touted-2026.4 @touted-2026.5 @touted-2026.6 @touted-2026.7 @touted-2026.9 @touted-2026.10
  Scenario: Jordan teaches and sends infrared commands from Home Assistant
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an infrared transmitter and receiver set up
    And Jordan has an infrared TV named "Living room TV"
    When Jordan presses "Power" on the original remote of the infrared TV "Living room TV"
    Then Jordan should see the command "Power" among the commands of the "Living room TV"
    When Jordan sends the command "Power" to the "Living room TV"
    Then the "Living room TV" should turn on
    When Jordan opens the panel that lists infrared and radio devices
    Then Jordan should see the infrared transmitter that serves the "Living room TV"
