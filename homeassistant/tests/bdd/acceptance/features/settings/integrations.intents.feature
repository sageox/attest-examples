# UI: /config/integrations/dashboard, /config/integrations/integration/<domain> (Settings > Devices & services > Integrations)
@surface-integrations @P1
Feature: Integrations
  An integration is how Home Assistant talks to a brand, a service or a kind of
  device. I add them here, change them later, switch them off when something
  misbehaves, and read their logs when I need to know why.

  @restart @intent-integrations/add
  Scenario: Jordan adds an integration and gets through its setup steps
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan starts adding the integration "Local calendar" and submits the form without a calendar name
    Then Jordan should be told which answer is missing
    And the setup of the integration "Local calendar" should not finish
    When Jordan names the calendar "Family calendar" and submits again
    Then Jordan should see the integration "Local calendar" in the integrations list
    And Jordan should see the calendar "Family calendar" in the entities list
    When Home Assistant restarts
    Then the integration "Local calendar" should still be set up after the restart

  # The "Garden hub" announcer is offered for setup too, but finishing it needs
  # a HomeKit accessory that answers its pairing code, which the announcer is
  # not. A Tasmota plug is found through the MQTT broker (its discovery
  # message) and needs only a confirmation. Its message is not kept by the
  # broker, so only the instance listening now hears it; Tasmota allows one
  # setup, so the scenario removes it again at the end.
  @intent-integrations/discovered @touted-2026.2 @container-partial @sidecar
  Scenario: Jordan sets up a device that Home Assistant found on the network
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And a Tasmota plug on the home network announces itself to Home Assistant
    When Jordan opens the discovered "Tasmota" from the list of devices waiting to be set up
    And Jordan completes the setup steps of the discovered "Tasmota"
    Then Jordan should see the integration "Tasmota" in the integrations list
    And the discovered "Tasmota" should no longer be waiting to be set up
    When Jordan removes the integration "Tasmota" again

  # Workday sets up offline. HA refuses a second identical Workday entry, so
  # the scenario removes its own at the end.
  @intent-integrations/reconfigure
  Scenario: Jordan changes an integration's options after it is set up
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up the integration "Workday" with the name "Office days"
    When Jordan changes the options of the integration "Workday" to treat "Friday" as a day off
    Then the integration "Workday" should reload with its entities still in place
    And the integration "Workday" should treat "Friday" as a day off
    When Jordan reloads the page
    Then the options of the integration "Workday" should still treat "Friday" as a day off after the reload
    When Jordan removes the entry "Office days" from the integration "Workday"
    Then the entry "Office days" should be gone from the integration "Workday"

  # Other scenarios keep Local calendar entries of their own on the shared
  # instance, so "removed cleanly" is checked on this scenario's entry.
  @intent-integrations/disable-delete
  Scenario: Jordan disables, re-enables and then removes an integration cleanly
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up the integration "Local calendar" with the calendar name "Spare calendar"
    When Jordan disables the integration "Local calendar"
    Then the calendar "Spare calendar" should no longer be available in Home Assistant
    When Jordan re-enables the integration "Local calendar"
    Then the calendar "Spare calendar" should be available again in Home Assistant
    When Jordan deletes the integration "Local calendar"
    Then Jordan should not see the entry "Spare calendar" under the integration "Local calendar"
    And Jordan should not see the calendar "Spare calendar" in the entities list

  # Demo's geolocation events change every minute, and with debug logging on
  # Demo logs each change, so lines arrive on their own while the logs are
  # open. Debug logging stays on until turned off, so the scenario turns it
  # off again at the end (Home Assistant then downloads the full log).
  @intent-integrations/diagnose @touted-2026.11
  Scenario: Jordan watches one integration's logs while reproducing a problem
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned on debug logging for the integration "Demo"
    When Jordan shows the logs for the integration "Demo"
    Then Jordan should see only log lines from the integration "Demo", with new lines arriving
    And Jordan should be able to download the log lines the integration logs captured
    When Jordan turns debug logging for the integration "Demo" off again
