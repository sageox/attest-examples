Feature: How scripts, automations and scenes hand work to each other
  Home Assistant's documentation spells out what waits, what carries on and
  what stops when a call goes wrong. These scenarios prove each of those
  promises on a real instance.

  # https://www.home-assistant.io/docs/script/#starting-a-script-from-an-automation-or-another-script
  @intent-docs-call-script-waits
  Scenario: Calling a script directly waits for it, so its failure stops the automation
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "AC" switch and the lights "Bed Light" and "Office RGBW Lights" switched off
    And Jordan has a script named "Wind down" that turns on the "Bed Light", waits for the "AC" to be on and then fails
    And Jordan has an automation named "Call wind down" that calls the script "Wind down" and then turns on the "Office RGBW Lights"
    When Jordan starts the automation "Call wind down" from its editor
    And Jordan lets the script carry on by switching the "AC" on
    Then Jordan should see the "Office RGBW Lights" stayed off because the automation "Call wind down" stopped on the error in the script "Wind down"

  # https://www.home-assistant.io/docs/script/#starting-a-script-from-an-automation-or-another-script
  @intent-docs-turn-on-script-background
  Scenario: Turn on script starts the script in the background, so the automation carries on
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "AC" switch and the lights "Bed Light" and "Office RGBW Lights" switched off
    And Jordan has a script named "Wind down" that turns on the "Bed Light", waits for the "AC" to be on and then fails
    And Jordan has an automation named "Start wind down" that starts the script "Wind down" with Turn on script and then turns on the "Office RGBW Lights"
    When Jordan starts the automation "Start wind down" from its editor
    Then Jordan should see the "Office RGBW Lights" is on while the script "Wind down" is still waiting
    When Jordan lets the script carry on by switching the "AC" on
    Then Jordan should see the automation "Start wind down" finished without an error although the script "Wind down" failed

  # https://www.home-assistant.io/docs/automation/action/#required-and-optional-response-data
  @intent-docs-response-variable-refused
  Scenario: An action that returns no data fails when it is given a response variable
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the lights "Bed Light" and "Office RGBW Lights" switched off
    And Jordan has an automation named "Reply from a light" that turns on the "Bed Light" asking for a response variable and then turns on the "Office RGBW Lights"
    When Jordan starts the automation "Reply from a light" from its editor
    Then Jordan should see the automation "Reply from a light" stopped on an error
    And Jordan should find the "Office RGBW Lights" off afterwards

  # https://www.home-assistant.io/docs/automation/action/#required-and-optional-response-data
  @intent-docs-response-variable-required
  Scenario: Asking a calendar for events works only with a response variable to receive them
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Agenda lost" that asks the "Calendar 1" for the next day's events without a response variable
    And Jordan has an automation named "Agenda kept" that keeps the "Calendar 1" events in a response variable and posts them as a notification titled "Agenda"
    When Jordan starts the automation "Agenda lost" from its editor
    Then Jordan should see the automation "Agenda lost" stopped on an error
    When Jordan starts the automation "Agenda kept" from its editor
    Then Jordan should see the notification "Agenda" lists the event of the "Calendar 1"

  # https://www.home-assistant.io/docs/script/#passing-values-to-a-script
  @intent-docs-script-field-not-enforced
  Scenario: A field marked Required is not checked when the script runs
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "Bed Light" on at 20 percent
    And Jordan has a script named "Dim to level" with a required field "Level" that sets the "Bed Light" to that level
    When Jordan calls the script "Dim to level" from an automation in YAML without giving a level
    Then Jordan should see the call to the script "Dim to level" failed
    And Jordan should see the "Bed Light" at 20 percent

  # https://www.home-assistant.io/docs/script/#passing-values-to-a-script
  @intent-docs-script-field-default
  Scenario: A default in the template covers a missing value, and a passed value wins
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "Bed Light" on at 20 percent
    And Jordan has a script named "Dim safely" with a required field "Level" that sets the "Bed Light" to that level, or 40 percent if none is given
    When Jordan calls the script "Dim safely" from an automation in YAML without giving a level
    Then Jordan should see the "Bed Light" at 40 percent
    When Jordan calls the script "Dim safely" from an automation in YAML with the level 70
    Then Jordan should see the "Bed Light" at 70 percent

  # https://www.home-assistant.io/docs/script/#passing-values-to-a-script
  @intent-docs-script-cannot-see-trigger
  Scenario: A script cannot see the trigger of the automation that calls it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "AC" switch and the lights "Bed Light" and "Office RGBW Lights" switched off
    And Jordan has a script named "Dim by trigger" that sets the "Bed Light" to 90 percent if it can see a trigger and to 35 percent if not
    And Jordan has an automation named "On the trigger" that starts when the "AC" turns on, sets the "Office RGBW Lights" the same way and then calls the script "Dim by trigger" without passing anything
    When Jordan lets the script carry on by switching the "AC" on
    Then Jordan should see the "Office RGBW Lights" at 90 percent
    And Jordan should see the "Bed Light" at 35 percent

  # https://www.home-assistant.io/docs/scene/#creating-a-temporary-scene-from-an-automation
  @intent-docs-temporary-scene
  Scenario: A scene made inside an automation restores the lights and is not a saved scene
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "AC" switch and the lights "Bed Light" and "Office RGBW Lights" switched off
    And Jordan has the "Bed Light" on at 80 percent
    And Jordan has an automation named "Movie night" that saves the "Bed Light" as a temporary scene "movie_snapshot", dims it, waits for the "AC" to be on and then activates the scene
    When Jordan starts the automation "Movie night" from its editor
    Then Jordan should see the "Bed Light" at 20 percent
    When Jordan lets the script carry on by switching the "AC" on
    Then Jordan should see the "Bed Light" at 80 percent
    And Jordan should see the temporary scene "movie_snapshot" present in Home Assistant
    And Jordan should see the temporary scene "movie_snapshot" is listed but cannot be opened for editing
    When Jordan reloads the scenes
    Then Jordan should see the temporary scene "movie_snapshot" absent in Home Assistant
