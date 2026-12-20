# UI: the workflow page's actions (Terminate, Send a Signal), the list's
# batch actions, and the Start Workflow form. Every scenario checks the
# result on screen and asks Temporal itself.
Feature: Acting on workflows from the Web UI
  The Web UI is where Riley acts, not only looks: stop a runaway order and
  say why, approve one that waits, clear out many at once, or start one by
  hand. Each action must do what it says, to exactly what it says.

  @terminate
  Scenario: Riley terminates a runaway order and records why
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1004"
    And Riley terminates it, giving the reason "Gateway outage: refunding by hand"
    Then Riley sees the workflow "order-1004" as terminated
    And Riley sees the reason "Gateway outage: refunding by hand" in its history
    And Temporal records "order-1004" as terminated

  @signal
  Scenario: Riley approves an order waiting for a manager, with a signal
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1003"
    And Riley sends it the signal "approve"
    Then Riley sees the workflow "order-1003" as completed
    And Temporal records "order-1003" as completed

  # Two selected: the UI starts one of Temporal's batch operations.
  @batch
  Scenario: Riley terminates both stuck orders at once
    Given Riley's store has had a day of orders
    When Riley shows only the running workflows
    And Riley terminates every workflow listed, giving the reason "Clearing the stuck queue"
    Then Temporal records "order-1003" as terminated
    And Temporal records "order-1004" as terminated
    And Temporal records "order-1001" as completed

  # Two orders in the narrowing, so the batch dialog (not the one-workflow
  # dialog) does the work. The running order left out of it is the point: a
  # batch that dropped its filter would take it too (ui#2602).
  @batch
  Scenario: Riley terminates every order the list is narrowed to, and nothing else
    Given Riley's store has a backlog of orders waiting for approval
    When Riley filters the list to workflow IDs starting with "order-11"
    And Riley terminates every workflow listed, giving the reason "Clearing the stuck queue"
    Then Temporal records "order-1101" as terminated
    And Temporal records "order-1102" as terminated
    And Temporal records "order-1201" as running

  # Attest 0.3.0 cannot type a brace or a quote, nor fill the form's JSON
  # editor, so Riley copies an order that shipped and edits its number in
  # place. The JSON in the table is what Riley starts the new order with.
  @start
  Scenario Outline: Riley starts an order by hand, from a copy of one that shipped
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1001"
    And Riley starts one like it as "order-3001", with the input <input>
    And Riley follows the confirmation to the new run
    Then Riley sees the workflow "order-3001" as completed
    And Temporal records "order-3001" as completed

    Examples:
      | input                                         |
      | {"orderId": "order-3001", "outcome": "ships"} |

  @start
  Scenario: Riley tries to start an order whose ID is already running, and is pointed to it
    Given Riley's store has had a day of orders
    When Riley starts a "processOrder" workflow "order-1003" on the task queue "orders"
    Then Riley is told "order-1003" is already running
    And Temporal records "order-1003" as running
