# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=monitoring (Application and Database: Monitoring tab)
@surface-observability @P2
Feature: Service monitoring
  An operator checks how much CPU and memory a service uses, and needs the
  numbers right enough to set limits from them.

  # 10% leaves room for the gap between Dokploy's sample and Docker's.
  @pending @intent-observability/service-usage
  Scenario Outline: Jordan opens the monitoring of <service> and its memory matches what Docker reports
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens the "Monitoring" tab of "<service>"
    Then Jordan should see CPU, memory and network for "<service>" update over a minute
    And the memory Jordan sees for "<service>" should be within 10% of what Docker reports for its container

    Examples:
      | service |
      | probe   |
      | demo-db |
