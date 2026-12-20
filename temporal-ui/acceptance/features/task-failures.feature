# UI: the "Failures" quick view above the table (TemporalReportedProblems).
Feature: Finding workflows stuck on a bug in their own code
  A bug in workflow code does not fail the workflow. Temporal retries its
  workflow task forever and the workflow stays Running, looking healthy in
  every count. The Failures view is how Riley finds them.

  @task-failure
  Scenario: Riley finds an order stuck on a bug in its workflow code
    Given Riley's store has an order "order-1008" that hit a bug in its workflow code
    When Riley picks the quick view "Failures"
    Then Riley sees only "order-1008" listed
    And Riley sees 1 running workflow counted
