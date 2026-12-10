# UI: /config/automation/trace/<id> (Settings > Automations & scenes > Automations > an automation > Traces)
@surface-automation-trace @P2
Feature: Automation traces
  When an automation does something I did not expect, or nothing at all, I
  open its trace to see what happened, step by step, and why.

  # frontend#54795 (broken 2026.10.0, fixed 2026.10.2): a condition written
  # as a bare template made the trace graph fail to draw.
  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail):
  # once saved, an automation whose condition is a bare template still counts
  # as having unsaved changes. Save stays highlighted, even after reopening
  # it, and leaving asks "Save changes?" (or the browser's "Leave site?"), so
  # the step after saving, "presses the Push button", never leaves the editor.
  @finding @intent-automation-trace/why-ran @regression @frontend-54795
  Scenario: Jordan sees step by step why an automation did not do what was expected
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Back Garden"
    And the "Openable Lock" is unlocked
    And Jordan has an automation named "Garden check" that opens the "Back Garden" when the "Push" button is pressed, but only if a short template says the "Openable Lock" is locked
    When Jordan presses the "Push" button
    And Jordan opens the latest trace of the automation
    Then Jordan should see the automation's trace drawn as a step-by-step graph
    And Jordan should see in the automation's trace that it stopped at its condition, which checked the "Openable Lock"
    And the "Back Garden" should be closed in Home Assistant

  @intent-automation-trace/into-script @touted-2026.11
  Scenario: Jordan follows a trace into the script it called
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a script named "Humidifier off" that turns off the "Humidifier", and an automation named "Bedtime" that runs it
    When Jordan opens the automation
    And Jordan runs the automation
    And Jordan opens the latest trace of the automation
    And Jordan follows the step of the automation's trace that ran the script
    Then Jordan should see the trace of that exact run of the script
    When Jordan goes back from the script's trace
    Then Jordan should be back on the same run of the automation's trace
