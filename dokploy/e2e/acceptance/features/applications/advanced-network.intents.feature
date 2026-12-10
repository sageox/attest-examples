# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=advanced (Application: Advanced tab, Ports, Networks, Traefik)
@surface-applications @P2
Feature: Application ports, networks and Traefik config
  Reach the app on a port of the server, connect it to other services on a
  private network, or hand-edit its Traefik route, without breaking its domain.

  @pending @intent-applications/published-port
  Scenario: Jordan publishes a port on the server and reaches the app on it, bypassing Traefik
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan publishes port "18080" of the server to port "80" of "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should answer on the server's port "18080"
    And the app "probe" should answer on "probe.demo.test"

  # Networks apply on the next deploy. A service keeps dokploy-network unless it
  # is detached, which is what keeps its domain routed.
  @pending @intent-applications/extra-network
  Scenario: Jordan attaches the app to a private network and reaches a backend on it while its domain keeps working
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has created the network "demo-private" in Dokploy
    And Jordan has a second probe application "backend" in "Demo" attached only to "demo-private"
    When Jordan attaches "probe" to the network "demo-private"
    And Jordan deploys "probe" and waits until it is running
    Then "probe" should reach "backend" by its name on the network "demo-private"
    And the app "probe" should answer on "probe.demo.test"

  @pending @intent-applications/traefik-config-edit
  Scenario: Jordan adds a host to the app's Traefik config by hand and the app answers on it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the host "probe-alias.demo.test" to the router in the Traefik config of "probe"
    Then the app "probe" should answer on "probe-alias.demo.test"
    And the app "probe" should answer on "probe.demo.test"
