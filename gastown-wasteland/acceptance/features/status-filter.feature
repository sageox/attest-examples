# Plan scenario 02. UI: / (Wanted Board), the status filter.
Feature: Filtering the board by status
  The board lists the jobs of the status the filter shows, whichever answer
  the server happens to send last.

  @control @status-filter
  Scenario: Bob filters the board to open jobs, then to claimed jobs
    Given Bob is signed in to a board with the open job "Write the release notes" and the claimed job "Fix the flaky test"
    When Bob filters the board to "open" jobs
    Then Bob sees only "Write the release notes" on the board
    When Bob filters the board to "claimed" jobs
    Then Bob sees only "Fix the flaky test" on the board
    And Bob sees the status filter on "claimed"

  @bug @status-filter
  Scenario: Bob switches to claimed jobs while the open jobs are still loading
    Given Bob is signed in to a board with the open job "Write the release notes" and the claimed job "Fix the flaky test"
    When Bob filters the board to "open" jobs, and the answer is held back
    And Bob filters the board to "claimed" jobs
    Then Bob sees only "Fix the flaky test" on the board
    When Bob gets the held answer for the board
    Then Bob sees only "Fix the flaky test" on the board
    And Bob sees the status filter on "claimed"
