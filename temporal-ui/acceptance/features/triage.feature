# UI: /namespaces/<ns>/workflows: the status counts, the column filters, the
# quick views above the table, saved views, and the address that holds them.
Feature: Narrowing the list to what needs attention
  Riley rarely wants every workflow. The list narrows to one status, one
  workflow or one view in a click, and keeps that narrowing in its address,
  so it survives Back, a reload, and a link sent to a teammate.

  @triage
  Scenario: Riley shows only the failed workflows
    Given Riley's store has had a day of orders
    When Riley shows only the failed workflows
    Then Riley sees only "order-1002" listed
    And Riley sees 1 failed workflow counted

  @find
  Scenario: Riley looks up one order by its workflow ID
    Given Riley's store has had a day of orders
    When Riley filters the list to the workflow ID "order-2001"
    Then Riley sees only "order-2001" listed

  @share
  Scenario: Riley sends a teammate a link to the failed workflows, and it opens the same list
    Given Riley's store has had a day of orders
    When Riley shows only the failed workflows
    And Riley opens the list's address afresh, as a teammate following the link would
    Then Riley sees only "order-1002" listed

  @share
  Scenario: Riley narrows the list twice, then goes Back to the first narrowing
    Given Riley's store has had a day of orders
    When Riley shows only the running workflows
    And Riley filters the list to the workflow ID "order-1004"
    Then Riley sees only "order-1004" listed
    When Riley goes back in the browser
    Then Riley sees only "order-1003, order-1004" listed

  @saved-view
  Scenario: Riley saves a view of the stuck orders and gets it back after a reload
    Given Riley's store has had a day of orders
    When Riley shows only the running workflows
    And Riley filters the list to the workflow type "processOrder"
    And Riley saves the view as "Stuck orders"
    And Riley comes back to all workflows after a reload
    And Riley picks the saved view "Stuck orders"
    Then Riley sees only "order-1003, order-1004" listed

  @parent
  Scenario: Riley hides child workflows to see only what was started from outside
    Given Riley's store has had a day of orders
    When Riley picks the quick view "Parent"
    Then Riley sees only "batch-77, order-1001, order-1002, order-1003, order-1004, order-1005, order-1006, order-1007, report-nightly" listed
