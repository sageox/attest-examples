# UI: /config/automation/edit/new, /config/automation/edit/<id> (Settings > Automations & scenes > Automations > Create automation)
@surface-automation-editor @P1
Feature: Automation editor
  This is where I tell my home what to do on its own: what starts it, what has
  to be true, and what happens. I can click my way through it or paste
  something I found. Whatever I save should still be here, and still do the
  same thing, tomorrow.

  # Scenarios here share one Home Assistant and run at the same time, so each
  # one acts on demo devices no other scenario touches (sirens, garden valves,
  # windows, the entrance light), and anything it creates carries a per-run tag.
  # A restart puts every demo device back to its demo state, so the @restart
  # scenarios check devices whose demo state is off or closed.

  # frontend#53172 (broken 2026.7.2, fixed 2026.9.0): ticking an optional
  # field of a step did not count as a change, so Save stayed idle until a
  # value was changed too.
  @intent-automation-editor/first-visual @touted-2025.11 @touted-2026.7 @regression @frontend-53172
  Scenario: Jordan builds a first automation in the visual editor without writing code
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Entrance Color + White Lights"
    When Jordan creates a new automation
    And Jordan makes the automation start at sunset
    And Jordan makes it turn on the "Entrance Color + White Lights"
    And Jordan saves the automation as "Porch light at sunset"
    And Jordan turns on the optional color temperature setting of the automation's light step
    Then Jordan should be able to save the automation right away, without first changing a value
    When Jordan saves the changes
    Then Jordan should see the saved automation in the automation list
    When Jordan opens the automation
    And Jordan runs the automation
    Then the "Entrance Color + White Lights" should be on in Home Assistant

  # @intent-automation-editor/paste-yaml is executable in tests/bdd/acceptance/features/automations/paste-yaml-automation.feature

  # frontend#53256 (broken 2026.7.2, fixed 2026.8.0): a threshold of 0 was
  # saved but shown as an empty field when the automation was reopened.
  @intent-automation-editor/triggers @touted-2026.1 @regression @frontend-53256
  Scenario: Jordan makes an automation start on a button press or a freezing temperature
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a new automation
    And Jordan starts it when the "Push" button is pressed
    And Jordan makes the automation also start when the "Outside Temperature" drops below 0
    And Jordan saves the automation as "Frost warning"
    Then Jordan should see, after reopening the automation, that it still starts when the "Outside Temperature" drops below 0
    When Jordan presses the "Push" button
    Then Jordan should see that the automation ran when the "Push" button was pressed
    When Jordan tests the automation by making the "Outside Temperature" report -2 degrees
    Then Jordan should see that the automation ran when the "Outside Temperature" dropped below 0
    When Jordan puts the "Outside Temperature" back to the reading it had before testing the automation

  @intent-automation-editor/conditions @touted-2026.6
  Scenario: Jordan sees which conditions pass right now while the automation only runs when they hold
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Siren"
    And Jordan has closed the "Front Garden"
    And Jordan has an automation named "Garden watering" that opens the "Front Garden" when the "Push" button is pressed, but only while the "Siren" is on
    When Jordan presses the "Push" button
    Then the "Front Garden" should be closed in Home Assistant
    When Jordan opens the automation
    Then Jordan should see that the condition no longer passes
    When Jordan switches on the "Siren" from the condition, without leaving the editor
    Then Jordan should see that the condition currently passes
    When Jordan presses the "Push" button
    Then the "Front Garden" should be open in Home Assistant

  # Its own floor and rooms, made for this run, and two demo vacuums no other
  # scenario uses; their rooms go back to what they were at the end.
  @intent-automation-editor/targets @touted-2026.6 @touted-2026.11
  Scenario: Jordan aims an action at a floor, leaves a room out, and sees exactly what it will affect
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the "Demo vacuum 1 first floor" in the room "Living room" and the "Demo vacuum 2 second floor" in the room "Kitchen", both on the floor "Ground floor" and docked
    When Jordan creates a new automation
    And Jordan makes it start the vacuums on the "Ground floor" except those in the "Kitchen"
    Then Jordan should see that the action will reach 1 vacuum on the "Ground floor", with 1 room left out
    When Jordan saves the automation as "Downstairs clean"
    And Jordan runs the automation
    Then the "Demo vacuum 1 first floor" should be cleaning in Home Assistant
    And the "Demo vacuum 2 second floor" should be docked in Home Assistant
    When Jordan puts the "Demo vacuum 1 first floor" and the "Demo vacuum 2 second floor" back in the rooms they were in

  # frontend#54721 (broken 2026.10.0, fixed 2026.11.0): the "Triggered by"
  # condition offered only generated trigger ids, not the names given to them.
  # "Continue on error" lets the step after a failing one still run (2026.3).
  @intent-automation-editor/branching @touted-2026.3 @touted-2026.10 @regression @frontend-54721
  Scenario: Jordan makes one automation act on what started it and keep going when a step fails
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Siren with all features"
    And Jordan has an automation named "Hallway alarm" that starts on a press of the "Push" button named "Button" or at sunset named "Sunset", first asks the thermostat for a temperature it cannot reach, then turns on the "Siren with all features" only when started by "Button"
    When Jordan opens the automation
    And Jordan opens the "Triggered by" condition of the automation
    Then Jordan should be offered the starts named "Button" and "Sunset" to choose from, not made-up ones
    When Jordan lets the thermostat step continue on error
    And Jordan saves the changes
    And Jordan presses the "Push" button
    Then the "Siren with all features" should be on in Home Assistant

  @intent-automation-editor/from-blueprint
  Scenario: Jordan starts from a blueprint and then takes control to customize it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates an automation from the "Motion-activated Light" blueprint
    And Jordan has it watch the "Movement Backyard" motion sensor and light the "Entrance Color + White Lights"
    And Jordan saves the automation as "Hallway motion light"
    And Jordan opens the automation
    And Jordan takes control of the automation and saves it
    Then Jordan should see, after reopening it, that the automation turns on the "Entrance Color + White Lights" when the "Movement Backyard" detects motion
    When Jordan adds a step to the automation that turns on the "Entrance Color + White Lights" again
    And Jordan saves the changes
    And Jordan reloads the page
    Then Jordan should see the added step in the automation after the reload

  # @intent-automation-editor/kit-create is executable in tests/bdd/acceptance/features/automations/paste-yaml-automation.feature

  @intent-automation-editor/kit-edit @kit-edit
  Scenario: Jordan changes an existing automation and the change takes effect
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Button chime" that opens the "Hall Window" when the "Push" button is pressed
    When Jordan changes the automation to open the "Kitchen Window" instead of the "Hall Window"
    And Jordan saves the changes
    And Jordan has closed the "Hall Window"
    And Jordan has closed the "Kitchen Window"
    And Jordan presses the "Push" button
    Then the "Kitchen Window" should be open in Home Assistant
    And the "Hall Window" should be closed in Home Assistant
    When Jordan changes the automation again and tries to leave without saving
    Then Jordan should be asked whether to keep or discard the unsaved changes to the automation

  # @intent-automation-editor/kit-rename is executable in tests/bdd/acceptance/features/automations/edit-saved-automation.feature

  @intent-automation-editor/kit-duplicate @kit-duplicate
  Scenario: Jordan duplicates an automation to make a variant
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    When Jordan opens the automation
    And Jordan duplicates the automation and saves the copy as "Porch light on weekends"
    Then Jordan should see both the original and the copy in the automation list
    When Jordan changes the copy of the automation to start at 09:00 and saves it
    Then Jordan should see, after reopening the copy, that it starts at 09:00
    And Jordan should see, after reopening the original automation, that it still starts at sunset

  @restart @intent-automation-editor/kit-delete @kit-delete
  Scenario: Jordan deletes an automation and knows it is really gone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Garage Door"
    And Jordan has an automation named "Button chime" that opens the "Garage Door" when the "Push" button is pressed
    When Jordan opens the automation
    And Jordan deletes the automation
    Then Jordan should no longer see the automation in the automation list
    When Home Assistant restarts
    Then Jordan should no longer see the automation in the automation list
    When Jordan presses the "Push" button
    Then the "Garage Door" should be closed in Home Assistant

  # frontend#53159 (broken 2026.7.2, fixed 2026.9.0): YAML with variables
  # pasted into a new automation all landed inside its steps. frontend#54932
  # (broken 2026.10.1, fixed 2026.11.0): moving a line in YAML did not count
  # as a change, so Save never appeared.
  @intent-automation-editor/kit-yaml @kit-yaml @regression @frontend-53159 @frontend-54932
  Scenario: Jordan moves an automation between the visual editor and YAML without losing anything
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset" that sets its brightness with a variable
    When Jordan copies the YAML of the automation
    And Jordan creates a new automation
    And Jordan switches the automation editor to YAML
    And Jordan pastes the copied automation YAML over the empty automation
    And Jordan switches the automation editor back to the visual editor
    Then Jordan should see the pasted start under "When" and the pasted step under "Then do", not everything inside the steps
    When Jordan switches the automation editor to YAML
    Then Jordan should see the pasted variable kept at the top of the automation's YAML
    When Jordan moves one line of the automation's YAML to another place
    Then Jordan should be able to save the automation right away, without first changing a value

  @restart @intent-automation-editor/kit-persists @kit-persists
  Scenario: Jordan's automations are still there, unchanged, after a reload and a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has switched off the "AC"
    And Jordan has an automation named "Button chime" that turns on the "AC" when the "Push" button is pressed
    When Jordan reloads the page
    Then Jordan should see the saved automation in the automation list
    When Home Assistant restarts
    Then Jordan should see the saved automation in the automation list
    When Jordan presses the "Push" button
    Then the "AC" should be on in Home Assistant
    # Left off: it answers the shared "Push" button, which other scenarios press.
    When Jordan turns off the automation in the automation list

  @intent-automation-editor/kit-non-admin @kit-non-admin
  Scenario: Casey cannot open or change automations
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Porch light at sunset"
    And Casey is signed in as a household member without admin rights
    When Casey tries to open the automation "Porch light at sunset"
    Then Casey should be kept out of Automations and returned to their dashboard
    When Casey opens Automations
    Then Casey should be kept out of Automations and returned to their dashboard
