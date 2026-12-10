# Plan scenario 05. UI: / (Wanted Board), the search field.
Feature: Searching the board
  A search that finds nothing says so and lets the user get back to the
  board. Only a board with no jobs at all asks for the first one.

  @control @board-search
  Scenario: Bob opens a board with no jobs and is invited to post the first one
    Given Bob is signed in to an empty board
    Then Bob is invited to post the first job

  @bug @board-search
  Scenario: Bob searches the board for a job that is not there, then clears the search
    Given Bob is signed in to a board with the open job "Write the release notes"
    Then Bob sees only "Write the release notes" on the board
    When Bob searches the board for "no-such-job"
    Then Bob is told that no job matches the search
    When Bob clears the board search
    Then Bob sees only "Write the release notes" on the board
