# Plan scenario 04. UI: /profile (Profile Search).
Feature: Clearing the profile search
  An empty search field lists no one, even when an answer for an earlier
  search arrives after it was cleared.

  @control @profile-search
  Scenario: Bob looks up Alice, then clears the search
    Given Bob is signed in to Wasteland, where Alice has a profile
    When Bob looks up "alice" in the profile search
    Then Bob sees "@alice" listed in the profile search
    When Bob clears the profile search
    Then Bob sees a blank profile search that lists no one

  @bug @profile-search
  Scenario: Bob clears the search while the answer for Alice is still on its way
    Given Bob is signed in to Wasteland, where Alice has a profile
    When Bob looks up "alice" in the profile search, and the answer is held back
    And Bob clears the profile search
    And Bob gets the held answer for the profile search
    Then Bob sees a blank profile search that lists no one
