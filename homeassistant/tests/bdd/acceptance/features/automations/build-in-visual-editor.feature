Feature: Building an automation from plain choices
  Most owners build automations in the visual editor: pick what starts it,
  pick what it does, name it, save. It only matters if it then runs when the
  thing it waits for happens.

  # Core journey, and a cross-step flow. "Button pressed" is one of the
  # purpose-specific triggers that became the editor's default in 2026.7.
  Scenario: An owner builds an automation from plain choices and it runs when the button is pressed
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Bed Light"
    When Jordan creates a new automation
    And Jordan starts it when the "Push" button is pressed
    And Jordan makes it turn on the "Bed Light"
    And Jordan saves the automation as "Bed light on button press"
    Then Jordan should see the saved automation in the automation list
    When Jordan presses the "Push" button
    Then Jordan should see the "Bed Light" is on
    And Jordan should see in the automation's last run that the button press started it and the light was turned on
    # Left off: it answers the shared "Push" button, which other scenarios press.
    When Jordan turns off the automation in the automation list

  # A disabled automation must not fire on its trigger, and must fire again
  # once turned back on.
  Scenario: A disabled automation stays quiet until it is turned back on
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has switched off the "AC"
    When Jordan creates a new automation
    And Jordan starts it when the "AC" switch turns on
    And Jordan makes it turn on the "Living Room RGBWW Lights"
    And Jordan saves the automation as "Cool down the living room"
    And Jordan disables the automation
    And Jordan switches on the "AC"
    Then Jordan should see that the automation has not run
    When Jordan opens the automation
    And Jordan turns the automation back on
    And Jordan switches the "AC" off and on again
    Then Jordan should see that the automation has run
