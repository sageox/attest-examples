Feature: What areas, floors, categories and labels reach
  Grouping things is only worth it if an action aimed at a group reaches
  exactly the right members. These scenarios check what Home Assistant's
  organizing documentation promises.

  # https://www.home-assistant.io/docs/automation/targets/#targets-stay-up-to-date
  @intent-docs-area-target-hidden
  Scenario: An area target skips a hidden light, and picks up a light added later
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an area "Study" with the "Bed Light" in it and the "Ceiling Lights" in it but hidden
    And Jordan has these devices switched on: "Bed Light, Ceiling Lights, Kitchen Lights, Office RGBW Lights"
    And Jordan has an automation named "Study lights off" that switches off the lights in the area "Study"
    When Jordan starts the automation "Study lights off" from its editor
    Then Jordan should find the "Bed Light" off afterwards
    And Jordan should find the "Ceiling Lights" on afterwards
    When Jordan puts the "Kitchen Lights" in the area "Study"
    And Jordan has these devices switched on: "Bed Light, Ceiling Lights, Kitchen Lights, Office RGBW Lights"
    And Jordan starts the automation "Study lights off" from its editor
    Then Jordan should find the "Kitchen Lights" off afterwards
    And Jordan should find the "Bed Light" off afterwards
    And Jordan should find the "Ceiling Lights" on afterwards
    And Jordan should find the "Office RGBW Lights" on afterwards
    When Jordan shows the "Ceiling Lights" on dashboards again

  # https://www.home-assistant.io/docs/organizing/floors/
  @intent-docs-delete-floor
  Scenario: Deleting a floor keeps its rooms but leaves automations aimed at it with nothing to act on
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a floor "Upstairs" with the areas "Loft" and "Landing" and the "Bed Light" in the first
    And Jordan has an automation named "Upstairs on" that switches on the lights on the floor "Upstairs"
    And Jordan has these devices switched off: "Bed Light"
    When Jordan starts the automation "Upstairs on" from its editor
    Then Jordan should find the "Bed Light" on afterwards
    When Jordan has these devices switched off: "Bed Light"
    And Jordan deletes the floor "Upstairs"
    Then Jordan should see the areas "Loft" and "Landing" are still listed, on no floor
    When Jordan starts the automation "Upstairs on" from its editor
    Then Jordan should find the "Bed Light" off afterwards

  # https://www.home-assistant.io/docs/organizing/categories/
  @intent-docs-categories-per-table
  Scenario: Categories belong to one list, so deleting one leaves the other list's alone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Evening routine" filed under a new Automations category "Notifications"
    And Jordan has a plain script named "Quiet hours" that does nothing yet
    Then Jordan should see the Scripts list lacks the category "Notifications"
    When Jordan files the script "Quiet hours" under a new Scripts category with the same name "Notifications"
    Then Jordan should see the Scripts list offers the category "Notifications"
    When Jordan deletes the Automations category "Notifications"
    Then Jordan should see the Automations list lacks the category "Notifications"
    And Jordan should see the Scripts list offers the category "Notifications"

  # https://www.home-assistant.io/docs/organizing/labels/
  @intent-docs-label-reaches-all
  Scenario: A label reaches every tagged light, switch and device, and nothing else
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the label "Heavy energy usage" on the light "Bed Light", the switch "AC" and the whole device "Kitchen Lights"
    And Jordan has a script named "Save solar" that switches off everything labeled "Heavy energy usage"
    And Jordan has these devices switched on: "Bed Light, AC, Kitchen Lights, Decorative Lights"
    When Jordan runs the script "Save solar" when solar power runs low
    Then Jordan should find the "Bed Light" off afterwards
    And Jordan should find the "AC" off afterwards
    And Jordan should find the "Kitchen Lights" off afterwards
    And Jordan should find the "Decorative Lights" on afterwards
    When Jordan takes the label "Heavy energy usage" off the "AC"
    And Jordan has these devices switched on: "Bed Light, AC, Kitchen Lights, Decorative Lights"
    And Jordan runs the script "Save solar" when solar power runs low
    Then Jordan should find the "AC" on afterwards
    And Jordan should find the "Bed Light" off afterwards
