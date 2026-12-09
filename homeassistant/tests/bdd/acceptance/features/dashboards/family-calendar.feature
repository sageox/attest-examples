Feature: Keeping a family calendar
  A household keeps its own calendar in Home Assistant and puts the day's
  plans on it, so dashboards and automations can see them.

  Scenario: An owner puts today's appointment on the family calendar
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan keeps a calendar named "Family" in Home Assistant
    When Jordan adds an all-day event "Dentist" for today to it
    Then the event should still be on the calendar when Jordan reloads it, filed under the household calendar
