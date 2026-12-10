# Found while running plan scenario 01. UI: /wanted/<id>, Edit, Update.
# Its control is the first scenario of edit-description.feature (tagged
# @edit-on-main too): the same edit, of a job not merged yet. The only
# difference here is that the job is already merged into the commons.
Feature: Editing a job already on the board
  An author edits one of their jobs that is already merged into the commons.
  What they saved is what the job says the next time anyone opens it.

  @bug @edit-on-main
  Scenario: Alice replaces the description of a job already merged, and it stays replaced after a reload
    Given Alice has posted the open job "Update the setup guide" described as "Run make setup first", already merged into the commons
    When Alice changes the description of "Update the setup guide" to "Run make bootstrap first"
    And Alice reloads the job "Update the setup guide"
    Then Alice sees the job "Update the setup guide" described as "Run make bootstrap first"
