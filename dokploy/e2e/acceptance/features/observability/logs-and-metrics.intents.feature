# UI: /dashboard/settings/logs-and-metrics (Logs & Metrics)
@surface-observability @P3
Feature: Logs and metrics export
  An operator who already runs a log store wants container logs there too,
  shipped by a Vector agent that Dokploy deploys and removes.

  # Needs the Loki sidecar as the log store.
  @pending @sidecar-loki @intent-observability/telemetry-connection
  Scenario: Jordan adds a Loki provider, a wrong address fails the connection test, and the right one passes
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan tests a Loki provider at "http://loki.invalid:3100"
    Then Jordan should be told the connection failed, with the reason
    When Jordan adds the Loki provider "team-loki" for the test Loki
    And Jordan tests the connection of "team-loki"
    Then Jordan should be told the connection to "team-loki" works

  # Needs the Loki sidecar as the log store.
  @pending @sidecar-loki @intent-observability/telemetry-ships-logs
  Scenario: Jordan ships logs to Loki, probe's line shows up there, and lines stop arriving once the agent is removed
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the Loki provider "team-loki" for the test Loki
    When Jordan deploys the Vector agent to the Dokploy server with "team-loki"
    And the app "probe" logs the line "checkout started for order A-1001"
    Then the test Loki should hold the line "checkout started for order A-1001" from "probe"
    When Jordan removes the Vector agent from the Dokploy server
    And the app "probe" logs the line "checkout started for order A-1002"
    Then the test Loki should not receive the line "checkout started for order A-1002"
