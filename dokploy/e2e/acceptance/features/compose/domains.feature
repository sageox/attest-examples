# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=domains (Compose: Domains tab)
@surface-compose @P1
Feature: Compose domains
  Give one service inside a compose its own host name. Compose domains are
  Docker labels, so every change waits for the next deploy, and Dokploy says so.

  @intent-compose/domain-one-service
  Scenario: Jordan gives one service of a compose its own domain and reaches that service after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan adds the domain "shop.demo.test" on port "80" to the service "web" of "shop"
    Then Jordan should be told to redeploy "shop" for the domain to take effect
    When Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should answer on "shop.demo.test"

  @intent-compose/domain-change-service
  Scenario: Jordan points a compose domain at another service and the host follows after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml" with the domain "shop.demo.test" on "web"
    When Jordan points the domain "shop.demo.test" of "shop" at the service "worker" on port "80"
    And Jordan deploys "shop" and waits until it is running
    Then the service "worker" of "shop" should answer on "shop.demo.test"

  # Switching a compose domain off only saves the setting; its label goes away
  # with the next deploy.
  @intent-compose/domain-disable
  Scenario: Jordan switches off a compose domain and the route goes away with the next deploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml" with the domain "shop.demo.test" on "web"
    When Jordan disables the domain "shop.demo.test" of "shop"
    Then Jordan should be told to redeploy "shop" for the change to take effect
    When Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should not answer on "shop.demo.test"
