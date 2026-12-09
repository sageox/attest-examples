# UI: (global shortcuts: Ctrl+K, "e", "c") (Search)
@surface-quick-search @P2
Feature: Quick search
  One shortcut opens a search box that jumps to any device, area,
  automation, setting or common command. It is the fastest way to anywhere
  in Home Assistant without hunting through menus.

  @intent-quick-search/find @touted-2026.2
  Scenario: Jordan jumps to a device or an automation by typing its name
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    When Jordan opens quick search and types "kitchen"
    Then Jordan should see matching entities, devices and areas in the results
    When Jordan narrows the results to Devices and opens the first result
    Then that device's page should open
    When Jordan opens quick search and types "porch"
    Then Jordan should see the automation "Porch light at sunset" in the results
    When Jordan opens the result "Porch light at sunset"
    Then the automation "Porch light at sunset" should open

  # The automation is written into automations.yaml the way a person's editor
  # writes it, outside the UI, so only a reload can bring it in. This fixture
  # has no file editor, so the Downloader integration saves the file from the
  # corpus (see business-actions/tools-yaml-add-automation-by-hand.md), and the
  # last step puts automations.yaml and Downloader back.
  @intent-quick-search/command
  Scenario: Jordan runs a common command from quick search
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has added an automation named "Hallway light at dusk" to the YAML configuration
    When Jordan opens quick search for commands and runs the command to reload automations
    Then Jordan should see the automation "Hallway light at dusk" in the automation list
    When Jordan types "logs" in quick search and goes to Logs
    Then Jordan should land on the logs
    When Jordan takes the automation "Hallway light at dusk" out of the YAML configuration again
    Then Jordan should no longer see the automation "Hallway light at dusk" in the automation list
