# UI: /dashboard/monitoring (Monitoring)
@surface-observability @P2
Feature: Server monitoring
  An operator checks how the Dokploy server itself is doing: CPU, memory,
  disk and network over time.

  # 10% leaves room for the gap between Dokploy's sample and Docker's.
  @pending @intent-observability/server-usage
  Scenario: Jordan opens Monitoring and sees the Dokploy server's usage move, with memory matching Docker
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Monitoring"
    Then Jordan should see CPU, memory, disk and network for the Dokploy server update over a minute
    And the memory Jordan sees should be within 10% of what Docker reports for the Dokploy container

  @pending @intent-observability/server-monitoring-member-refused
  Scenario: Casey, who has no access to Docker, opens Monitoring and is kept out
    Given Casey is signed in as a member without admin rights
    When Casey opens "Monitoring"
    Then Casey should be kept out of "Monitoring"
