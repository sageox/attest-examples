Feature: Changing an automation that is already saved
  Owners come back to automations: they check the YAML, rename them, and
  delete the ones they no longer need. Whatever they change has to stick,
  and nothing should be left behind under an old name.

  # Cross-step flows around Save and Rename: a switch between YAML and the
  # visual editor, or a dialog, in between (home-assistant/frontend#52987,
  # #54932, #53082).
  Scenario: An owner renames an automation after checking it in YAML, and only the new name remains
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    When Jordan opens the automation
    And Jordan switches the automation editor to YAML
    And Jordan switches the automation editor back to the visual editor
    And Jordan renames the automation to "Porch light after dark"
    And Jordan saves the changes
    Then Jordan should see only the new name in the automation list

  Scenario: An owner deletes an automation they no longer need
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Old holiday lights"
    When Jordan opens the automation
    And Jordan deletes the automation
    Then Jordan should no longer see the automation in the automation list
