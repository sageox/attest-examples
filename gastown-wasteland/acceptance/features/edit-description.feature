# Plan scenario 01. UI: /wanted/<id>, Edit, Update.
# Both scenarios edit a job that is not merged yet, so it is only on Alice's
# fork branch. Editing a merged job is edit-on-main.feature, whose control is
# the first scenario here (it carries that tag too).
Feature: Editing a job's description
  An author edits a job she posted. What she saved is what the job says the
  next time anyone opens it.

  @control @edit-description @edit-on-main
  Scenario: Alice replaces the description of a job not merged yet, and it stays replaced after a reload
    Given Alice has posted the open job "Update the setup guide" described as "Run make setup first", not merged yet
    When Alice changes the description of "Update the setup guide" to "Run make bootstrap first"
    And Alice reloads the job "Update the setup guide"
    Then Alice sees the job "Update the setup guide" described as "Run make bootstrap first"

  @bug @edit-description
  Scenario: Alice clears the description of a job not merged yet, and it stays empty after a reload
    Given Alice has posted the open job "Update the setup guide" described as "Run make setup first", not merged yet
    When Alice clears the description of "Update the setup guide"
    And Alice reloads the job "Update the setup guide"
    Then Alice sees the job "Update the setup guide" with no description
