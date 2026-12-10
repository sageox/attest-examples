# UI: /config/tools/yaml, /config/tools/state, /config/tools/action, /config/tools/template, /config/tools/event, /config/tools/assist (Settings > Tools)
@surface-tools @P2
Feature: Tools
  Tools is the owner's workbench: check the configuration, look at what
  Home Assistant thinks a device is doing, try an action, test a template,
  fire an event and see how Assist reads a sentence.

  # The automation is written into automations.yaml outside the UI, the way a
  # person's editor writes it (the Downloader integration saves it from the
  # corpus; this fixture has no file editor), so the reload is what loads it.
  # The broken file is a typo, an unclosed bracket. The last step puts
  # automations.yaml and Downloader back, so the next scenario on this
  # instance finds a valid configuration.
  @intent-tools/yaml-reload
  Scenario: Jordan checks the configuration and reloads YAML without restarting
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has added an automation named "Hallway light at dusk" to the YAML configuration
    When Jordan checks the configuration
    Then Jordan should be told the configuration is valid
    When Jordan reloads automations without restarting Home Assistant
    Then Jordan should see the automation "Hallway light at dusk" in the automation list
    When Jordan breaks the YAML configuration
    And Jordan checks the configuration
    Then Jordan should be told what is wrong with the configuration
    When Jordan takes the automation "Hallway light at dusk" out of the YAML configuration again
    And Jordan checks the configuration
    Then Jordan should be told the configuration is valid
    And Jordan should no longer see the automation "Hallway light at dusk" in the automation list

  # Tools left the sidebar in 2026.8; it lives under Settings now. Setting a
  # state changes it for everyone until something writes it again, so this
  # uses a sensor no other scenario reads, and sets it back before it ends.
  @intent-tools/state @touted-2026.8
  Scenario: Jordan looks up a device's state and sets one temporarily to test
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens Tools from Settings
    Then Jordan should find an entry called Tools, not Developer tools
    When Jordan looks up the state of the "Outside Humidity"
    Then Jordan should see the current state of the "Outside Humidity", with its attributes
    When Jordan temporarily sets the state of the "Outside Humidity" to "99" for testing
    Then Jordan should see the state of the "Outside Humidity" shown as "99" in Tools
    And the "Outside Humidity" should be 99 in Home Assistant
    When Jordan sets the state of the "Outside Humidity" back to what it was
    Then Jordan should see the "Outside Humidity" back to what it was in Tools

  # A fan no other scenario touches, set off first and left off: the instance
  # is shared.
  @intent-tools/action
  Scenario: Jordan calls an action with fields and sees it run
    Given Jordan is signed in to a Home Assistant with demo devices
    And the fan "Percentage Full Fan" is off
    When Jordan picks the action that turns on a fan
    And Jordan chooses the fan "Percentage Full Fan" as the target
    And Jordan sets the speed to 50 percent
    And Jordan performs the action
    Then Jordan should see that the action ran
    And the "Percentage Full Fan" should be on in Home Assistant
    When Jordan switches the action editor to YAML
    Then Jordan should see the fan "Percentage Full Fan" and the speed of 50 percent in the YAML
    When Jordan switches off the fan "Percentage Full Fan"
    Then the "Percentage Full Fan" should be off in Home Assistant

  # Someone else in the household switches the fan off while Jordan watches
  # the template, so the result has to change with nobody touching Tools.
  @intent-tools/template
  Scenario: Jordan tests a template and sees the result update live
    Given Jordan is signed in to a Home Assistant with demo devices
    And Casey is signed in as a household member without admin rights
    And the fan "Living Room Fan" is on
    When Jordan types a template that reports the state of the fan "Living Room Fan"
    Then Jordan should see the template result "on"
    When Casey switches off the fan "Living Room Fan"
    Then Jordan should see the template result change to "off" without doing anything

  @intent-tools/event
  Scenario: Jordan fires an event and watches it arrive
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan starts listening to events named "example_event"
    And Jordan fires an event named "example_event"
    Then Jordan should see the event "example_event" in the events heard

  @intent-tools/assist
  Scenario: Jordan tests how Assist understands a sentence
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan checks how Assist understands "turn on the kitchen lights"
    Then Jordan should see that Assist would turn on the "Kitchen Lights"
    When Jordan checks how Assist understands "make me a sandwich"
    Then Jordan should be told Assist does not understand that sentence
