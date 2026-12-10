# UI: /dashboard/docker?tab=networks (Docker: Networks)
@surface-server @P3
Feature: Docker networks
  An operator gives an app and its database a private network, so nothing
  else on the server can reach the database, and keeps Dokploy's list of
  networks in step with Docker's.

  @pending @intent-server/network-isolates-database
  Scenario: Jordan puts probe and demo-db on their own internal network, probe still reaches the database and its domain, and another app cannot
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    And there is a second application "neighbor" in "production"
    When Jordan creates the internal network "orders-net"
    And Jordan attaches only "orders-net" to "demo-db" and redeploys it
    And Jordan attaches "orders-net" to "probe" and redeploys it
    Then the app "probe" should reach "demo-db" at its internal host and port
    And the app "probe" should answer on "probe.demo.test"
    And the app "neighbor" should not reach "demo-db"

  @pending @intent-server/network-sync
  Scenario: Jordan syncs networks after one was removed outside Dokploy and it exists in Docker again
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the network "orders-net" created in Dokploy
    And "orders-net" has been removed directly in Docker
    When Jordan syncs networks
    And Jordan recreates "orders-net" from the sync results
    Then Docker on the Dokploy server should have the network "orders-net" again
