Feature: Naming things once
  An entity keeps a short name of its own, and Home Assistant adds the device
  it belongs to wherever it is shown. Renaming the device renames everything on
  it. Entity IDs never change, so automations keep working.

  # Touted in 2026.11 as "Name it once, Home Assistant adds the context".
  Scenario: An owner renames a device once and its readings follow everywhere
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the demo carbon dioxide sensor, which also reports its battery
    When Jordan gives the battery reading the short name "Charge"
    And Jordan renames the sensor device to "Nursery air"
    Then Jordan should see the battery reading shown as the device name followed by its own name, on the device, in its history and in its details
    And Jordan should find the battery reading still has its original entity ID, so automations that use it keep working
