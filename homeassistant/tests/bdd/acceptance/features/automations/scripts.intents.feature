# UI: /config/script/dashboard, /config/script/edit/<id>, /config/script/trace/<id> (Settings > Automations & scenes > Scripts)
@surface-scripts @P2
Feature: Scripts
  A script is a routine I write once and use from many places: a button on my
  dashboard, an automation, or a tap of "run". It can ask me for values when
  it runs, and I can see what it did afterward.

  @intent-scripts/run-with-fields
  Scenario: Jordan creates a script that asks for an input and runs it with a value
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Bed Light"
    When Jordan creates a script named "Set bed light"
    And Jordan gives the script an input called "Brightness" with a default of 50
    And Jordan makes the script turn on the "Bed Light" at the brightness it was given
    And Jordan saves the script
    And Jordan runs the script "Set bed light" with a brightness of 30
    Then the "Bed Light" should be at 30% brightness in Home Assistant

  # The automation is started from its own menu rather than by the demo
  # button: a trigger on a shared demo device would keep firing in every later
  # scenario that presses it.
  @intent-scripts/reuse
  Scenario: Jordan calls the same script from an automation and from a dashboard button
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    And Jordan has an automation named "Bedtime" that runs the script "Goodnight"
    When Jordan creates a dashboard named "Bedside"
    And Jordan adds a button that runs the script "Goodnight" to the dashboard
    And Jordan turns the "Kitchen Lights" back on at 100% brightness
    And Jordan opens the automation
    And Jordan runs the automation
    Then the "Kitchen Lights" should be off in Home Assistant
    When Jordan turns the "Kitchen Lights" back on at 100% brightness
    And Jordan presses the dashboard button that runs the script "Goodnight"
    Then the "Kitchen Lights" should be off in Home Assistant

  # The failing step asks the demo thermostat for a temperature it cannot
  # reach: Home Assistant rejects it when the step runs, so the trace has a
  # step that failed with a reason, which is what this intent is about.
  @intent-scripts/trace
  Scenario: Jordan debugs a script run from its trace
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights" and then asks the thermostat for a temperature it cannot reach
    And the "Kitchen Lights" are on at 100% brightness
    When Jordan runs the script "Goodnight"
    And Jordan opens the latest trace of the script "Goodnight"
    Then Jordan should see each step of the script "Goodnight" in the order it ran
    And Jordan should see that the step for the "Kitchen Lights" succeeded
    And Jordan should see which step failed and the reason

  @intent-scripts/organize
  Scenario: Jordan keeps scripts organized with categories and labels
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has scripts named "Goodnight" and "Movie time"
    When Jordan puts the script "Goodnight" in a category named "Bedtime"
    And Jordan gives the script "Goodnight" the label "Evening"
    And Jordan groups the script list by category
    Then Jordan should see the script "Goodnight" under "Bedtime" in the script list
    When Jordan filters the script list by the label "Evening"
    Then Jordan should see only the script "Goodnight", not "Movie time", in the filtered script list

  @intent-scripts/kit-create @kit-create
  Scenario: Jordan creates a new script and finds it in the list
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Kitchen Lights" are on at 100% brightness
    When Jordan creates a script that turns off the "Kitchen Lights"
    And Jordan saves the script as "Goodnight"
    Then Jordan should see the script "Goodnight" in the script list
    When Jordan runs the script "Goodnight"
    Then the "Kitchen Lights" should be off in Home Assistant

  @intent-scripts/kit-edit @kit-edit
  Scenario: Jordan changes an existing script and the change takes effect
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    And the "Kitchen Lights" are on at 100% brightness
    And Jordan has turned on the "Bed Light"
    When Jordan changes the script "Goodnight" to turn off the "Bed Light" as well
    And Jordan saves the changes to the script
    And Jordan runs the script "Goodnight"
    Then the "Kitchen Lights" should be off in Home Assistant
    And the "Bed Light" should be off in Home Assistant

  # The automation is started from its own menu, not by a trigger: a trigger
  # on a shared demo device would keep firing in every later scenario.
  @intent-scripts/kit-rename @kit-rename
  Scenario: Jordan renames a script and what uses it keeps working
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    And Jordan has an automation named "Bedtime" that runs the script "Goodnight"
    And the "Kitchen Lights" are on at 100% brightness
    When Jordan renames the script "Goodnight" to "Lights out"
    Then Jordan should see the script "Lights out" in the script list
    And Jordan should not see the script "Goodnight" in the script list
    When Jordan opens the automation
    And Jordan runs the automation
    Then the "Kitchen Lights" should be off in Home Assistant

  # frontend#54558 and #54528: broken in 2026.9.4, fixed by frontend#54637
  # (2026.10). Only the fixed side (2026.11.0) has been run.
  @intent-scripts/kit-duplicate @kit-duplicate @regression @frontend-54558 @frontend-54528
  Scenario: Jordan duplicates a script to make a variant that is named and ordered like the original
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" with a variable and two steps
    When Jordan duplicates the script "Goodnight" and names the copy "Goodnight, guest room"
    Then Jordan should see the script "Goodnight" in the script list
    And Jordan should see the script "Goodnight, guest room" in the script list
    And Jordan should find the copy under the name "Goodnight, guest room" wherever scripts are picked, not under a generated "duplicate" name
    When Jordan opens the script "Goodnight, guest room"
    And Jordan switches the script editor to YAML
    Then Jordan should see the copy's YAML in the same order as the original: the name, the variable, then the steps

  @restart @intent-scripts/kit-delete @kit-delete
  Scenario: Jordan deletes a script and knows it is really gone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    When Jordan deletes the script "Goodnight"
    Then Jordan should not see the script "Goodnight" in the script list
    And the script "Goodnight" should no longer be offered when Jordan picks a script for an automation
    When Home Assistant restarts
    Then Jordan should not see the script "Goodnight" in the script list

  # The variable is a "Define variables" step: the visual editor does not
  # draw a script's top-level variables, so it is a variable a person can see.
  @intent-scripts/kit-yaml @kit-yaml
  Scenario: Jordan moves a script between the visual editor and YAML without losing anything
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" with an input, a variable and two steps
    When Jordan switches the script editor to YAML
    And Jordan switches the script editor back to the visual editor
    Then Jordan should see the script "Goodnight" with its input, its variable and both steps exactly as before
    When Jordan switches the script editor to YAML
    And Jordan adds a third step in the YAML that turns off the "Ceiling Lights"
    And Jordan switches the script editor back to the visual editor
    Then Jordan should see all three steps in the visual editor

  @restart @intent-scripts/kit-persists @kit-persists
  Scenario: Jordan's scripts are still there, unchanged, after a reload and a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    And the "Kitchen Lights" are on at 100% brightness
    When Jordan opens Scripts
    And Jordan reloads the page
    Then the script "Goodnight" should still be in the script list after the reload
    When Home Assistant restarts
    Then the script "Goodnight" should still be in the script list after the restart
    When Jordan runs the script "Goodnight"
    Then the "Kitchen Lights" should be off in Home Assistant

  # Jordan makes the script; Casey, signed in alongside, tries its address.
  @intent-scripts/kit-non-admin @kit-non-admin
  Scenario: Casey cannot open or change scripts
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Goodnight" that turns off the "Kitchen Lights"
    And Casey is signed in as a household member without admin rights
    When Casey tries to open the script "Goodnight"
    Then Casey should be kept out of Scripts and returned to their dashboard
    When Casey opens Scripts
    Then Casey should be kept out of Scripts and returned to their dashboard
