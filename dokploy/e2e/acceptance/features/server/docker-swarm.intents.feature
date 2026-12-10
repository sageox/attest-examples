# UI: /dashboard/docker?tab=swarm (Docker: Swarm)
@surface-server @P3
Feature: Swarm nodes
  An operator checks which machines are in the Swarm and what runs where.

  @pending @intent-server/swarm-overview
  Scenario: Jordan opens the Swarm tab and sees the one manager node ready, running probe and demo-db
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens the "Swarm" tab of "Docker"
    Then Jordan should see one node, the manager, as ready
    And Jordan should see "probe" and "demo-db" placed on that node
