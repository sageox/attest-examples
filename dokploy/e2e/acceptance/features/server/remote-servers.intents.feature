# UI: /dashboard/settings/servers (Remote Servers)
@surface-server @P2
Feature: Remote servers
  An operator adds another machine over SSH so builds and apps run there
  instead of on the Dokploy server.

  # Needs the second host, reachable over SSH.
  @pending @sidecar-host2 @intent-server/remote-server-setup
  Scenario: Jordan sets up a second host as a server and Dokploy reports it ready, with Traefik running there
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the SSH key "ops-key" that the second host accepts
    When Jordan adds the second host as the server "edge-1" using "ops-key"
    And Jordan runs the setup of "edge-1" and waits for it to finish
    Then Jordan should see every check of "edge-1" pass
    And Traefik should be running on "edge-1"

  # Needs the second host, reachable over SSH.
  @pending @sidecar-host2 @intent-server/remote-server-deploy
  Scenario: Jordan deploys an app to the second server and it answers there while the Dokploy server does not run it
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the ready server "edge-1"
    When Jordan creates an application "edge-probe" on "edge-1" from the probe image
    And Jordan gives "edge-probe" the domain "edge.demo.test"
    And Jordan deploys "edge-probe" and waits until it is running
    Then the app "edge-probe" should answer on "edge.demo.test" through the Traefik of "edge-1"
    And the Dokploy server should run no container for "edge-probe"
