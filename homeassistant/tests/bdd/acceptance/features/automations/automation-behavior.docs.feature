Feature: How automations behave over time
  Home Assistant's own docs explain what an automation does when it is
  started again mid-run, when Home Assistant restarts or reloads during a
  delay or a "for at least" wait, when a sensor is already past a threshold,
  when a device comes back from unavailable, and when someone tests it by
  hand. These scenarios hold Home Assistant to those words.

  Toggle helpers stand in for the lights, doors and sensors: every change is
  the scenario's own, and unlike a demo light, which resets to its default
  whenever Home Assistant starts, a toggle keeps its state across a restart
  the way a real bulb stays lit. Durations are seconds, never minutes; each
  scenario says why its numbers are what they are.

  # https://www.home-assistant.io/docs/automation/modes/
  # Docs: "Doesn't start a new run while the automation is running, and logs a warning. This is the default."
  # 20 s delay: long enough for a second motion to land mid-run (switching
  # the sensor off and on from its dialog takes a few seconds), short enough
  # to prove both modes in about two minutes.
  @intent-docs-automation-modes-single-vs-restart
  Scenario: Motion during the countdown is ignored in Single mode and starts the countdown over in Restart mode
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Hallway motion"
    And Jordan has a toggle helper named "Hallway light"
    And Jordan has an automation named "Hallway light after motion" that turns on the "Hallway light" when "Hallway motion" turns on and turns it off again 20 seconds later
    When Jordan flips "Hallway motion" on
    And Jordan flips "Hallway motion" off and on again while the automation "Hallway light after motion" is still counting down
    Then the "Hallway light" should turn off 20 seconds after the earlier of the last two times "Hallway motion" switched on
    And the latest 2 runs of the automation "Hallway light after motion" should read "Stopped because only a single execution is allowed, Finished"
    When Jordan changes the mode of the automation "Hallway light after motion" to "Restart"
    And Jordan flips "Hallway motion" off and on again
    And Jordan flips "Hallway motion" off and on again while the automation "Hallway light after motion" is still counting down
    Then the "Hallway light" should turn off 20 seconds after "Hallway motion" last switched on
    And the latest 2 runs of the automation "Hallway light after motion" should read "Finished, Cancelled"

  # https://www.home-assistant.io/docs/automation/modes/
  # Docs: "In **Queued** mode, the limit includes the run that is executing and the runs waiting in the queue."
  # 10 s runs: three starts from the toggle's dialog land well inside the
  # first run, so the queue of two is full by the third.
  @intent-docs-automation-queued-max-runs
  Scenario: A queue of two takes the starts in turn, drops the third with a warning, and drops it quietly once told to
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Washer start"
    And Jordan has a counter helper named "Washer cycles"
    And Jordan has an automation named "Washer one at a time" that counts a cycle on "Washer cycles" 10 seconds after "Washer start" turns on, queued with room for 2 runs
    When Jordan flips "Washer start" on and off 3 times in a row
    Then the counter "Washer cycles" should go up by 2, each 10 seconds after the one before, and no further
    And the latest 3 runs of the automation "Washer one at a time" should read "Stopped because maximum number of parallel runs reached, Finished, Finished"
    And the logs should show that the automation "Washer one at a time" could not start another run
    When Jordan tells the automation "Washer one at a time" to drop extra runs silently
    And Jordan flips "Washer start" on and off 3 times in a row
    Then the counter "Washer cycles" should go up by 2, each 10 seconds after the one before, and no further
    And the latest 3 runs of the automation "Washer one at a time" should read "Stopped because maximum number of parallel runs reached, Finished, Finished"
    And the logs should show no new warning for the automation "Washer one at a time"

  # https://www.home-assistant.io/docs/automation/modes/#replacing-a-long-delay-with-a-timer
  # Docs: "Because a restart stops all runs, a long delay inside an automation, for example, of several hours, can get lost."
  # https://www.home-assistant.io/integrations/timer/
  # Docs: "When true, active and paused timers are restored after Home Assistant starts or restarts."
  # 20 s porch delay: outlasts the clicks between "Leaving home" and the
  # restart. 60 s garden timer: outlasts the restart itself (5 to 15 s here,
  # longer on a loaded host). The 3 s fan timer is started as Home Assistant
  # shuts down, so it runs out while Home Assistant is off: a restart is too
  # quick to time a timer started by hand to expire inside it.
  @intent-docs-automation-delay-vs-timer-restart @restart
  Scenario: A restart drops a waiting delay, a restored timer still finishes the job, and a timer that ran out during the restart never fires
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Leaving home"
    And Jordan has a toggle helper named "Porch light"
    And Jordan has a toggle helper named "Garden light"
    And Jordan has a toggle helper named "Bathroom fan"
    And Jordan has a timer helper named "Garden light timer" that lasts 60 seconds and comes back after a restart
    And Jordan has a timer helper named "Laundry timer" that lasts 10 minutes and does not come back after a restart
    And Jordan has a timer helper named "Dryer timer" that lasts 10 minutes and comes back after a restart
    And Jordan has a timer helper named "Bathroom fan timer" that lasts 3 seconds and comes back after a restart
    And Jordan has an automation named "Porch light while away" that turns on the "Porch light" when "Leaving home" turns on and turns it off again 20 seconds later
    And Jordan has an automation named "Garden light while away" that turns on the "Garden light" and starts the timers "Garden light timer" and "Laundry timer" when "Leaving home" turns on
    And Jordan has an automation named "Garden light off" that turns off the "Garden light" when the timer "Garden light timer" finishes
    And Jordan has an automation named "Bathroom fan off" that turns off the "Bathroom fan" when the timer "Bathroom fan timer" finishes
    And Jordan has an automation named "Bathroom fan at shutdown" that turns on the "Bathroom fan" and starts the timer "Bathroom fan timer" as Home Assistant shuts down
    When Jordan starts and then pauses the timer "Dryer timer"
    And Jordan flips "Leaving home" on
    Then the timers "Garden light timer" and "Laundry timer" should be counting down
    And the automation "Porch light while away" should still be in the middle of its run
    When Home Assistant restarts
    Then the timer "Garden light timer" should still be counting down to the same moment after the restart
    And the timer "Dryer timer" should still be paused with the same time left after the restart
    And the timer "Laundry timer" should be idle after the restart
    And the timer "Bathroom fan timer" should have run out while Home Assistant was restarting, without the automation "Bathroom fan off" running after "Bathroom fan at shutdown" started it
    And the helper "Bathroom fan" should be on in Home Assistant
    And the "Porch light" should stay on until 30 seconds after "Leaving home" last switched on
    And the "Garden light" should turn off when the timer "Garden light timer" finishes, run by the automation "Garden light off"

  # https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/#startup-reload-and-restart
  # Docs: "The trigger only starts waiting again after a new change that it reacts to."
  # 20 s "for": longer than opening, editing and saving an automation takes,
  # so each save lands while the wait is still running.
  @intent-docs-automation-for-wait-canceled-by-save
  Scenario: Saving the automation cancels its "for at least" wait until the door changes again, while saving another automation does not
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Front door"
    And Jordan has a toggle helper named "Door alert light"
    And Jordan has an automation named "Door left open" that turns on the "Door alert light" once "Front door" has been on for 20 seconds
    And Jordan has an automation named "Garage reminder" that nothing starts
    When Jordan flips "Front door" on
    And Jordan edits and saves the automation "Garage reminder" before "Front door" has been on for 20 seconds
    Then the "Door alert light" should turn on 20 seconds after "Front door" last switched on
    When Jordan flips "Door alert light" off
    And Jordan flips "Front door" off and on again
    And Jordan edits and saves the automation "Door left open" before "Front door" has been on for 20 seconds
    Then the "Door alert light" should stay off until 30 seconds after "Front door" last switched on
    And the helper "Front door" should be on in Home Assistant
    When Jordan flips "Front door" off and on again
    Then the "Door alert light" should turn on 20 seconds after "Front door" last switched on

  # https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/#triggers-react-to-changes
  # Docs: "An automation starts when something changes, not while something is true."
  # 5 s watches: a trigger that reacts does so within milliseconds of the
  # save or the startup; the watch only gives a late one room to show.
  @intent-docs-automation-threshold-needs-crossing @restart
  Scenario: A temperature already above the threshold starts nothing, not on save and not after a restart, until it drops and rises again
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a number helper named "Nursery temperature" that goes from 0 to 40
    And Jordan has a toggle helper named "Too warm alert"
    And Jordan has a toggle helper named "Too warm at startup alert"
    When Jordan sets the helper "Nursery temperature" to 26
    Then the helper "Nursery temperature" should be 26 in Home Assistant
    When Jordan saves an automation named "Nursery too warm" that turns on the "Too warm alert" when "Nursery temperature" rises above 25
    Then the "Too warm alert" should stay off for 5 seconds
    When Jordan saves an automation named "Nursery too warm at startup" that turns on the "Too warm at startup alert" when Home Assistant starts, if "Nursery temperature" is above 25
    And Home Assistant restarts
    Then the helper "Too warm at startup alert" should be on in Home Assistant
    And the "Too warm alert" should stay off for 5 seconds
    When Jordan sets the helper "Nursery temperature" to 24
    Then the helper "Nursery temperature" should be 24 in Home Assistant
    When Jordan sets the helper "Nursery temperature" to 26
    Then the helper "Too warm alert" should be on in Home Assistant

  # https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/#when-two-things-must-both-be-true
  # Docs: "A trigger only reacts to one change."
  @intent-docs-automation-two-things-both-true
  Scenario: The lamp comes on when someone is home and it is dark, whichever happens last, only with a trigger and a condition for each
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Someone home"
    And Jordan has a toggle helper named "Dark outside"
    And Jordan has a toggle helper named "Living room lamp"
    And Jordan has an automation named "Welcome lamp" that turns on the "Living room lamp" when "Someone home" turns on, if "Dark outside" is on
    When Jordan flips "Dark outside" on
    And Jordan flips "Someone home" on
    Then the helper "Living room lamp" should be on in Home Assistant
    When Jordan switches off every toggle helper this scenario made
    And Jordan flips "Someone home" on
    And Jordan flips "Dark outside" on
    Then the "Living room lamp" should stay off for 5 seconds
    When Jordan changes the automation "Welcome lamp" to turn on the "Living room lamp" when either "Someone home" or "Dark outside" turns on, if both are on
    And Jordan switches off every toggle helper this scenario made
    And Jordan flips "Someone home" on
    Then the "Living room lamp" should stay off for 3 seconds
    When Jordan flips "Dark outside" on
    Then the helper "Living room lamp" should be on in Home Assistant
    When Jordan switches off every toggle helper this scenario made
    And Jordan flips "Dark outside" on
    Then the "Living room lamp" should stay off for 3 seconds
    When Jordan flips "Someone home" on
    Then the helper "Living room lamp" should be on in Home Assistant

  # https://www.home-assistant.io/docs/automation/trigger/#unavailable-and-unknown-state-behavior-in-triggers
  # Docs: "if a light goes offline and comes back on, the `light.turned_on` trigger does not react to that recovery."
  # The demo "Bed Light" is put through unavailable with the States tool
  # (only Home Assistant's record of it changes), then switched for real,
  # and left off as the demo starts it.
  @intent-docs-automation-unavailable-recovery
  Scenario: A light coming back on from unavailable starts a "changed to on" trigger, but not one "from off", nor "Light turned on"
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Bed Light"
    And Jordan has a toggle helper named "Seen from off"
    And Jordan has a toggle helper named "Seen changed to on"
    And Jordan has a toggle helper named "Seen turned on"
    And Jordan has an automation named "Bed light from off" that turns on the "Seen from off" when the "Bed Light" changes from off to on
    And Jordan has an automation named "Bed light to on" that turns on the "Seen changed to on" when the "Bed Light" changes to on
    And Jordan has an automation named "Bed light turned on" that turns on the "Seen turned on" when the light "Bed Light" is turned on
    When Jordan sets "Bed Light" to "unavailable" from the States tool for testing
    And Jordan sets "Bed Light" to "on" from the States tool for testing
    Then the helper "Seen changed to on" should be on in Home Assistant
    And the "Seen from off" should stay off for 3 seconds
    And the helper "Seen turned on" should be off in Home Assistant
    When Jordan turns the "Bed Light" off and back on with real commands
    Then the helper "Seen from off" should be on in Home Assistant
    And the helper "Seen turned on" should be on in Home Assistant
    When Jordan turns off the "Bed Light"
    Then the "Bed Light" should be off in Home Assistant

  # https://www.home-assistant.io/docs/automation/testing/#triggering-an-automation-manually
  # Docs: "A **Triggered by** condition is never met"
  @intent-docs-automation-trigger-ids-manual-test
  Scenario: Running an automation by hand never takes a "Triggered by" branch; simulating the state change does, and setting the same state again starts nothing
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Front door opened"
    And Jordan has a toggle helper named "Back door opened"
    And Jordan has a toggle helper named "Front welcome"
    And Jordan has a toggle helper named "Back welcome"
    And Jordan has an automation named "Door greetings" that starts as "front" when "Front door opened" turns on or as "back" when "Back door opened" turns on, and turns on the "Front welcome" or the "Back welcome" for whichever started it
    When Jordan runs the actions of the automation "Door greetings" from its editor
    And Jordan triggers the automation "Door greetings" from the Actions tool without skipping its conditions
    Then the "Front welcome" should stay off for 3 seconds
    And the helper "Back welcome" should be off in Home Assistant
    And the latest run of the automation "Door greetings" should show that no trigger started it and no "Triggered by" branch ran
    When Jordan sets "Front door opened" to "on" from the States tool for testing
    Then the helper "Front welcome" should be on in Home Assistant
    And the helper "Back welcome" should be off in Home Assistant
    And the latest run of the automation "Door greetings" should show it started from the trigger "front" and took its branch
    When Jordan flips "Front welcome" off
    And Jordan sets "Front door opened" to "on" from the States tool for testing
    Then the "Front welcome" should stay off for 3 seconds
    And the latest 3 runs of the automation "Door greetings" should read "Finished, Finished, Finished"

  # https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/#triggers-react-to-changes
  # Docs: "If the state it waits for is already there when the wait starts, it keeps waiting."
  # 5 s watch: a wait that did not hold would go on within milliseconds.
  @intent-docs-automation-wait-trigger-vs-template
  Scenario: "Wait for a trigger" keeps waiting when the state is already there, while "Wait for a template" goes straight on
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Hall motion"
    And Jordan has a toggle helper named "Hall lamp"
    And Jordan has a toggle helper named "Lamp after trigger wait"
    And Jordan has a toggle helper named "Lamp after template wait"
    And Jordan has a script named "Wait for motion to stop" that turns on the "Hall lamp", waits for a trigger of "Hall motion" turning off, then turns on the "Lamp after trigger wait"
    And Jordan has a script named "Check motion has stopped" that waits for a template saying "Hall motion" is off, then turns on the "Lamp after template wait"
    When Jordan runs the script "Wait for motion to stop"
    Then the helper "Hall lamp" should be on in Home Assistant
    And the "Lamp after trigger wait" should stay off for 5 seconds
    When Jordan runs the script "Check motion has stopped"
    Then the helper "Lamp after template wait" should be on in Home Assistant
    And the "Lamp after trigger wait" should stay off for 3 seconds
    When Jordan flips "Hall motion" on
    And Jordan flips "Hall motion" off
    Then the helper "Lamp after trigger wait" should be on in Home Assistant

  # https://www.home-assistant.io/docs/automation/targets/#triggers-each-first-and-all
  # Docs: "The trigger reacts when the first target makes the change."
  # Three demo lights, switched with real commands and put back as they were
  # at the end: the next scenario on this Home Assistant uses them too.
  @intent-docs-automation-target-first-each-all
  Scenario: "First" counts the first of several lights once until all are off, "Each" counts every light, and an "All" check passes when every light is unavailable
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Bed Light", the "Ceiling Lights" and the "Kitchen Lights" with real commands
    And Jordan has a counter helper named "First light on"
    And Jordan has a counter helper named "Each light on"
    And Jordan has a counter helper named "All lights off checks"
    And Jordan has a toggle helper named "Check the lights"
    And Jordan has an automation named "Count the first light" that counts on "First light on" when the "Bed Light", the "Ceiling Lights" or the "Kitchen Lights" turns on, triggering on the first
    And Jordan has an automation named "Count each light" that counts on "Each light on" when the "Bed Light", the "Ceiling Lights" or the "Kitchen Lights" turns on, triggering on each
    And Jordan has an automation named "Lights off check" that counts on "All lights off checks" when "Check the lights" turns on, if all of the "Bed Light", the "Ceiling Lights" and the "Kitchen Lights" are off
    When Jordan turns on the "Bed Light", the "Ceiling Lights" and the "Kitchen Lights" one after another with real commands
    Then the helper "Each light on" should be 3 in Home Assistant
    And the helper "First light on" should be 1 in Home Assistant
    When Jordan turns off the "Bed Light", the "Ceiling Lights" and the "Kitchen Lights" with real commands
    And Jordan turns on the "Kitchen Lights" with real commands
    Then the helper "Each light on" should be 4 in Home Assistant
    And the helper "First light on" should be 2 in Home Assistant
    When Jordan flips "Check the lights" on
    Then the "All lights off checks" should stay 0 for 3 seconds
    When Jordan flips "Check the lights" off
    And Jordan sets "Bed Light" to "unavailable" from the States tool for testing
    And Jordan sets "Ceiling Lights" to "unavailable" from the States tool for testing
    And Jordan sets "Kitchen Lights" to "unavailable" from the States tool for testing
    And Jordan flips "Check the lights" on
    Then the helper "All lights off checks" should be 1 in Home Assistant
    When Jordan puts the "Bed Light", the "Ceiling Lights" and the "Kitchen Lights" back the way they were

  # https://www.home-assistant.io/docs/templating/errors/
  # Docs: "Entity states are stored as text, so the comparison doesn't work."
  # The demo's "Outside Temperature Battery" (12 %) is the low battery; it is
  # set back from the States tool at the end. The Template tool shows a
  # yes/no result as "true"/"false" (the docs print Python's "True").
  @intent-docs-template-unavailable-sensor
  Scenario: Comparing a state to a number fails, a fallback keeps a template working while the sensor is unavailable, and the battery list leaves unavailable sensors out
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a number helper named "Greenhouse temperature" that goes from 0 to 40
    When Jordan sets the helper "Greenhouse temperature" to 26
    And Jordan writes a template that checks whether the "Greenhouse temperature" is above 20 without converting it
    Then the template should fail with "TypeError: '>' not supported between instances of 'str' and 'int'"
    When Jordan writes a template that checks whether the "Greenhouse temperature" is above 20 after converting it with a fallback of 0
    Then the template result should be "true"
    When Jordan sets "Greenhouse temperature" to "unavailable" from the States tool for testing
    And Jordan writes a template that checks whether the "Greenhouse temperature" is above 20 after converting it without a fallback
    Then the template should fail with "float got invalid input 'unavailable'"
    When Jordan writes a template that checks whether the "Greenhouse temperature" is above 20 after converting it with a fallback of 0
    Then the template result should be "false"
    When Jordan writes the battery tutorial's template that lists low batteries
    Then the low batteries the template lists should include "Outside Temperature"
    When Jordan sets "Outside Temperature Battery" to "unavailable" from the States tool for testing
    And Jordan writes the battery tutorial's template that lists low batteries
    Then the low batteries the template lists should leave out "Outside Temperature"
    When Jordan sets "Outside Temperature Battery" back to what it was from the States tool

  # https://www.home-assistant.io/docs/automation/modes/#when-a-run-stops-before-it-finishes
  # Docs: "Running actions stop as well."
  # 15 s delay: room to open the automation and switch it off mid-run.
  @intent-docs-automation-disable-mid-run
  Scenario: Disabling an automation mid-delay stops its run and the light stays on, while "Turn off automation" without stopping actions lets the run finish
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Garage motion"
    And Jordan has a toggle helper named "Garage light"
    And Jordan has an automation named "Garage light after motion" that turns on the "Garage light" when "Garage motion" turns on and turns it off again 15 seconds later
    When Jordan flips "Garage motion" on
    And Jordan disables the automation "Garage light after motion" from its editor while it is still counting down
    Then the "Garage light" should stay on until 20 seconds after "Garage motion" last switched on
    When Jordan enables the automation "Garage light after motion" from its editor
    And Jordan flips "Garage motion" off and on again
    And Jordan turns off the automation "Garage light after motion" from the Actions tool, letting its running actions finish, while it is still counting down
    Then the "Garage light" should turn off 15 seconds after "Garage motion" last switched on

  # https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/#startup-reload-and-restart
  # Docs: "The **Home Assistant** trigger with **Start** doesn't react."
  @intent-docs-automation-start-trigger-only-at-startup @restart
  Scenario: The Home Assistant start trigger does nothing on save, reload, or off and on again, and runs on a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a toggle helper named "Started up"
    And Jordan has an automation named "Announce startup" that turns on the "Started up" when Home Assistant starts
    Then the "Started up" should stay off for 3 seconds
    When Jordan reloads automations without restarting Home Assistant
    Then the "Started up" should stay off for 3 seconds
    When Jordan disables the automation "Announce startup" from its editor
    And Jordan enables the automation "Announce startup" from its editor
    Then the "Started up" should stay off for 3 seconds
    When Home Assistant restarts
    Then the helper "Started up" should be on in Home Assistant
