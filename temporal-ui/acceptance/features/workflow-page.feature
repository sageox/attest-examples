# UI: /namespaces/<ns>/workflows/<id>/<run>: the header, the failure, the
# pending activities, relationships, the run chain, and the time zone menu.
Feature: Understanding one workflow
  Once Riley has found a workflow, its page has to answer why: why it
  failed, why it is stuck, what it started, and when each thing happened.

  @why-failed
  Scenario: Riley finds out why an order failed
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1002"
    Then Riley sees the workflow "order-1002" as failed
    And Riley sees that it failed with "Payment declined: card expired"

  @retrying
  Scenario: Riley sees how many times a payment has been retried, and why it keeps failing
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1004"
    Then Riley sees the workflow "order-1004" as running
    And Riley sees the activity "chargeCard" still pending after at least 2 attempts
    And Riley sees that "chargeCard" last failed with "Payment gateway unavailable"

  @children
  Scenario: Riley sees how each order in a batch turned out, from the batch
    Given Riley's store has had a day of orders
    When Riley opens the workflow "batch-77"
    Then Riley sees "batch-77" started the child workflows "order-2001, order-2002"
    And Riley sees the child workflow "order-2001" as completed

  @continue-as-new
  Scenario: Riley follows a long-lived report from its first run to its latest
    Given Riley's store has had a day of orders
    When Riley opens the first run of "report-nightly"
    Then Riley sees the workflow "report-nightly" as continued as new
    When Riley follows it to its latest run
    Then Riley sees the workflow "report-nightly" as completed

  @timezone
  Scenario: Riley reads when an order started in UTC, then in Tokyo time
    Given Riley's store has had a day of orders
    When Riley opens the workflow "order-1001"
    And Riley shows times in "UTC"
    And Riley notes when "order-1001" started
    And Riley shows times in "Tokyo"
    Then Riley sees "order-1001" started 9 hours later on the clock than in UTC
