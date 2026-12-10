# Plan scenario 01. UI: /wanted/<id>, Edit, Update.
Feature: Editing a job's description
  An author edits a job she posted. What she saved is what the job says the
  next time anyone opens it.

  @control @edit-description
  Scenario: Alice replaces her job's description, and it stays replaced after a reload
    Given Alice has posted the open job "Update the setup guide" described as "Run make setup first"
    When Alice changes the description of "Update the setup guide" to "Run make bootstrap first"
    And Alice reloads the job "Update the setup guide"
    Then Alice sees the job "Update the setup guide" described as "Run make bootstrap first"

  @bug @edit-description
  Scenario: Alice clears her job's description, and it stays empty after a reload
    Given Alice has posted the open job "Update the setup guide" described as "Run make setup first"
    When Alice clears the description of "Update the setup guide"
    And Alice reloads the job "Update the setup guide"
    Then Alice sees the job "Update the setup guide" with no description
