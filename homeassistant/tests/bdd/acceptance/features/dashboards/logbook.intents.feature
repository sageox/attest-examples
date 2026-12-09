# UI: /logbook (Activity)
@surface-logbook @P2
Feature: Activity
  Activity is the diary of my home: what happened, when, and why. I can read
  it like a feed, narrow it down to one device or one cause, and export it.

  # The switch is a Toggle helper this scenario makes (tagged per run) and
  # deletes at the end: no other scenario can add Activity rows about it while
  # this one reads them.
  @intent-logbook/what-happened @touted-2026.7
  Scenario: Jordan reads today's activity as a timeline
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan turned on the switch "Porch light" and the automation "Porch light off at bedtime" turned it off later
    When Jordan opens Activity
    Then Jordan should see the entries for the "Porch light" grouped under Today
    And Jordan should see Jordan named as the cause of the first "Porch light" entry and the automation "Porch light off at bedtime" as the cause of the second
    When Jordan opens the history in the details of the "Porch light"
    Then Jordan should see its activity rows showing just the state, without repeating the "Porch light" name
    When Jordan cleans up the automation "Porch light off at bedtime"
    And Jordan deletes the switch "Porch light" again

  # Reserved for this scenario: the "Preset Only Limited Fan" (no other
  # feature uses it). It starts it off itself, and closes the window and
  # switches the fan off again at the end.
  @intent-logbook/why @touted-2026.9
  Scenario: Jordan finds out why the fan turned on
    Given Jordan is signed in to a Home Assistant with demo devices
    And the automation "Fan on when the window opens" turned on the "Preset Only Limited Fan" after the "Kitchen Window" opened
    When Jordan opens the entry for the "Preset Only Limited Fan" in Activity
    Then Jordan should see the "Kitchen Window" opening, then the automation "Fan on when the window opens", then the "Preset Only Limited Fan" turning on
    When Jordan chooses the automation "Fan on when the window opens" in what happened
    Then Jordan should see the trace of the automation "Fan on when the window opens"
    When Jordan cleans up the automation "Fan on when the window opens"
    And Jordan closes the "Kitchen Window" and switches off the "Preset Only Limited Fan" again

  # Both switches are Toggle helpers this scenario makes (tagged per run) and
  # deletes at the end; the "Desk lamp" goes in the onboarding's "Living Room"
  # and leaves it when deleted. The room is picked under Areas: a demo media
  # player is also named "Living Room".
  @intent-logbook/filter @touted-2026.9 @touted-2026.11
  Scenario: Jordan narrows Activity to what the automations did, and to one room
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a switch named "Desk lamp" in the room "Living Room"
    And Jordan turned on the switch "Desk lamp" and the automation "Front door welcome light" turned on the switch "Porch light"
    When Jordan filters Activity to what automations did
    Then Jordan should see the entry for the "Porch light" in Activity
    But Jordan should not see the entry for the "Desk lamp" in Activity
    When Jordan clears that filter and narrows Activity to the room "Living Room"
    Then Jordan should see the entry for the "Desk lamp" in Activity
    But Jordan should not see the entry for the "Porch light" in Activity
    When Jordan cleans up the automation "Front door welcome light"
    And Jordan deletes the switch "Desk lamp" again
    And Jordan deletes the switch "Porch light" again

  # The switch is a Toggle helper this scenario makes and deletes, so the
  # file's rows about it are this run's only.
  @intent-logbook/export
  Scenario: Jordan exports the activity for a date range
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan turned the switch "Porch light" on and off again earlier today
    When Jordan opens Activity for the last 7 days
    And Jordan exports the activity for that date range
    Then Jordan should get a file listing the entries for the "Porch light" with their times and no duplicates
    When Jordan deletes the switch "Porch light" again

  # Replays home-assistant/frontend#53115: selecting several Activity rows and
  # copying them dropped the timestamps because they could not be selected.
  # Broken in Core 2026.7.2; fixed in 2026.8.0 (frontend 20260729.0, PR #53154).
  # Copying is the browser's own Ctrl+C of a mouse selection, and the session
  # keyboard cannot hold Control: the selection, which is exactly what Ctrl+C
  # copies, is read instead of the clipboard.
  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail): a
  # mouse selection across Activity's rows comes back empty, so the copied
  # text holds no time.
  @finding @intent-logbook/export @regression @frontend-53115
  Scenario: Jordan copies Activity entries with their times
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan turned the switch "Porch light" on and off again earlier today
    When Jordan opens Activity for the last 7 days
    And Jordan selects the entries for the "Porch light" in Activity with the mouse
    Then the text selected for copying should include the time of each "Porch light" entry
    When Jordan deletes the switch "Porch light" again
