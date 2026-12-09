# UI: /calendar (Calendar)
@surface-calendar @P2
Feature: Calendar
  The household calendar holds appointments, chores and shifts. I add
  one-off and repeating events, change one occurrence or the whole series,
  and see all my calendars together.

  # Replays home-assistant/core#177553: with back-to-back events in a Local
  # Calendar, the calendar turned off for the minute where one event ends and
  # the next begins. Broken in Core 2026.7.3; fixed in 2026.9.0 (core PR #178763).
  # The two events meet a few minutes after they are written (not at 02:00),
  # and the scenario watches the calendar until over a minute past that
  # moment. The weekly event starts tomorrow so nothing else keeps the
  # calendar on meanwhile. Every calendar here is this run's own (tagged per
  # run) and removed at the end: another writable calendar would make the
  # next scenario's event editor offer it.
  @intent-calendar/create-event @regression @core-177553
  Scenario: Jordan adds a one-off event, a repeating event and back-to-back events
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a calendar named "Household"
    When Jordan creates an event named "Dentist" in the calendar "Household" for tomorrow at 10:00
    Then Jordan should see the event "Dentist" tomorrow in the calendar "Household"
    When Jordan creates a weekly event named "Trash day" in the calendar "Household"
    Then Jordan should see the event "Trash day" in each of the coming weeks of the calendar "Household"
    When Jordan creates the back-to-back events "Shift A" and "Shift B" in the calendar "Household", meeting a few minutes from now
    And the time passes the moment where "Shift A" ends and "Shift B" begins
    Then the "Household" calendar should have stayed on in Home Assistant as one event ended and the next began
    When Jordan removes the calendar "Household" again

  # The weekly event starts tomorrow; "next week" is the occurrence a week
  # after it. The weeks are Calendar's List (7 days) paged forward from today,
  # so one occurrence falls in each whatever the date.
  @intent-calendar/change-event
  Scenario: Jordan changes or deletes one occurrence or the whole series
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a calendar named "Household" with a weekly event "Trash day"
    When Jordan deletes only next week's occurrence of the event "Trash day"
    Then Jordan should not see the event "Trash day" next week
    But Jordan should still see the event "Trash day" in the weeks after
    When Jordan renames the event "Trash day" to "Recycling day" for the whole series
    Then Jordan should see the event "Recycling day" in every remaining week instead of "Trash day"
    When Jordan deletes the event "Recycling day" for the whole series
    Then Jordan should not see the event "Recycling day" anywhere in the calendar "Household"
    When Jordan removes the calendar "Household" again

  # The week is the 7-day list, which starts today: tomorrow and the day after
  # are always in it, while a calendar week splits them on its last day.
  @intent-calendar/see-all
  Scenario: Jordan sees all calendars together by month, week and day
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a calendar named "Household" with the event "Dentist" tomorrow
    And Jordan has a calendar named "Work" with the event "Standup" the day after tomorrow
    When Jordan opens Calendar
    Then Jordan should see the event "Dentist" from "Household" and the event "Standup" from "Work" together
    When Jordan switches the Calendar to the 7-day list
    Then Jordan should still see the events "Dentist" and "Standup"
    When Jordan switches the Calendar to the day view for tomorrow
    Then Jordan should see the event "Dentist" that day
    But Jordan should not see the event "Standup" that day
    When Jordan removes the calendars "Household" and "Work" again
