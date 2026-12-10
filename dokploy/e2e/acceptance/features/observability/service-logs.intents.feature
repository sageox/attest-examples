# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=logs (Application: Logs tab)
@surface-observability @P1
Feature: Service logs
  When an app misbehaves, a developer opens its logs, watches new lines come
  in and searches for the one about the failing order.

  # The probe writes a requested line to its output, so the scenario decides what the log holds.
  @pending @intent-observability/logs-live-tail
  Scenario: Jordan keeps probe's logs open and a new line appears without a reload
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens the "Logs" tab of "probe"
    And the app "probe" logs the line "checkout failed for order A-1002: card declined"
    Then Jordan should see "checkout failed for order A-1002: card declined" appear in the logs of "probe" without reloading

  @pending @intent-observability/logs-search
  Scenario: Jordan searches probe's logs for one order and sees only the lines that mention it
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has logged the lines "order A-1001 paid", "order A-1002 declined" and "order A-1003 paid"
    When Jordan opens the "Logs" tab of "probe"
    And Jordan searches the logs of "probe" for "A-1002"
    Then Jordan should see "order A-1002 declined" in the logs of "probe"
    And Jordan should not see "order A-1001 paid" or "order A-1003 paid" in the logs of "probe"
