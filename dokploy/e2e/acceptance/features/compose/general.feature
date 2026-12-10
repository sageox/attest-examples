# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=general (Compose: General tab)
@surface-compose @P1
Feature: Compose source, deploy and lifecycle
  Run a multi-container app from a compose file, as Docker Compose or as a
  Swarm stack, and change it later without leaving stale containers behind.
  The compose files named here are suite files whose services run the probe.

  @intent-compose/raw-two-services
  Scenario: Jordan pastes a two-service compose file, deploys it, and both services run
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds a Compose service "shop" to "Demo"
    And Jordan pastes the compose file "two-probes.yml" into "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the services "web" and "worker" of "shop" should be running

  @intent-compose/edit-no-orphans
  Scenario: Jordan replaces a service in the compose file and the redeploy leaves no orphaned container behind
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan replaces the compose file of "shop" with "web-and-cache.yml"
    And Jordan deploys "shop" and waits until it is running
    Then the services "web" and "cache" of "shop" should be running
    And the service "worker" of "shop" should no longer be running

  # The fixture runs its own single-node Swarm, so the stack deploys locally.
  @intent-compose/stack-mode
  Scenario: Jordan deploys a compose file as a Swarm stack and its services run as stack services
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds a Compose service "shop-stack" of type "Stack" to "Demo"
    And Jordan pastes the compose file "two-probes.yml" into "shop-stack"
    And Jordan deploys "shop-stack" and waits until it is running
    Then the services "web" and "worker" of "shop-stack" should be running as Swarm stack services
    And Jordan should see "shop-stack" marked as a stack

  @intent-compose/stop-start
  Scenario: Jordan stops the compose, its services stop, and Start brings them back
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan stops "shop"
    Then the services "web" and "worker" of "shop" should not be running
    When Jordan starts "shop"
    Then the services "web" and "worker" of "shop" should be running
