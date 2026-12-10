# Plan scenario 03. UI: / (Wanted Board), J and Enter.
Feature: Opening a job from the keyboard
  A job picked with J stays picked until the user picks another, so Enter
  opens the job they are looking at.

  @control @keyboard-selection
  Scenario: Bob picks the second job with J and opens it with Enter
    Given Bob is signed in to a board with the open jobs "Write the release notes" and "Fix the flaky test"
    When Bob selects "Fix the flaky test" on the board with the J key
    And Bob presses Enter
    Then Bob is on the page of the job "Fix the flaky test"

  @bug @keyboard-selection
  Scenario: Bob picks the second job with J, the board refreshes on its own, then he presses Enter
    Given Bob is signed in to a board with the open jobs "Write the release notes" and "Fix the flaky test"
    When Bob selects "Fix the flaky test" on the board with the J key
    And Bob waits until the board refreshes on its own
    And Bob presses Enter
    Then Bob is on the page of the job "Fix the flaky test"
