# UI: a schedule's page (Trigger, Pause, Recent Runs, Advanced Settings).
# Every scenario checks the result on screen and asks Temporal itself.
@schedules
Feature: Running and pausing a schedule from the Web UI
  Riley's store runs its nightly report on a schedule. During an incident
  Riley needs the report now, not tonight, and then needs the schedule to
  stop firing, with a note that tells the next person why.

  @schedule-trigger
  Scenario: Riley runs the nightly report now, without waiting for tonight
    Given Riley's store runs its nightly report on a schedule
    When Riley opens the schedule "nightly-report"
    And Riley runs it now
    Then Riley sees the run it started under Recent Runs, Completed
    And Temporal records one run started by the schedule "nightly-report", completed

  @schedule-pause
  Scenario: Riley pauses the nightly report during an incident, and says why
    Given Riley's store runs its nightly report on a schedule
    When Riley opens the schedule "nightly-report"
    And Riley pauses it, noting "Paused during the billing incident"
    Then Riley sees the schedule paused, with the note "Paused during the billing incident"
    And Temporal records the schedule "nightly-report" as paused, noting "Paused during the billing incident"
