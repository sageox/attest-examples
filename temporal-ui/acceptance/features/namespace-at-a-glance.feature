# UI: /namespaces/<ns>/workflows, the heading count and the status badges.
Feature: Seeing the state of a namespace at a glance
  Riley opens the workflows list to answer one question first: how many
  workflows are in trouble? The heading and the status counts answer it
  without a query.

  @glance
  Scenario: Riley sees how many workflows are in each state
    Given Riley's store has had a day of orders
    Then Riley sees 13 workflows in all
    And Riley sees 2 running workflows counted
    And Riley sees 5 completed workflows counted
    And Riley sees 1 failed workflow counted
    And Riley sees 1 timed out workflow counted
    And Riley sees 1 canceled workflow counted
    And Riley sees 1 terminated workflow counted
    And Riley sees 2 continued as new workflows counted
