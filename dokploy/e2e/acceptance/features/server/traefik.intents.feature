# UI: /dashboard/settings/server (Web Server: Traefik)
@surface-server @P1
Feature: Traefik
  Traefik routes every domain on the server. An operator restarts it, turns on
  its dashboard, maps a port or sets its environment, and expects every app to
  keep answering afterwards, including after the machine reboots.

  # Replays Dokploy/dokploy#5960: after a reboot Traefik stayed down, no domain answered, and Reload did nothing visible.
  # Broken in v0.31.0; fixed in v0.31.3 (PR #6036).
  # The reboot restarts the instance's Docker daemon, so Dokploy, Traefik and every service come back together.
  @pending @regression @dokploy-5960 @restart @intent-server/traefik-after-reboot
  Scenario: Jordan's server reboots and probe answers on its domain again without anyone touching Traefik
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When the server running Dokploy reboots
    Then the app "probe" should answer on "probe.demo.test"
    And Jordan should see Traefik running in "Web Server"

  # Replays Dokploy/dokploy#2552: after upgrading, turning on the Traefik dashboard made the Traefik container disappear.
  # Broken in v0.25.0; fixed in v0.25.1 (PR #2556).
  # Needs two releases: the report turned the dashboard on right after an upgrade.
  @pending @regression @dokploy-2552 @upgrade @restart @intent-server/traefik-dashboard-after-upgrade
  Scenario: Jordan turns on the Traefik dashboard right after an upgrade and Traefik is still there, routing probe
    Given Jordan is signed in to a Dokploy with a demo project
    And Dokploy is running the previous release
    And the app "probe" has the domain "probe.demo.test"
    When Dokploy is upgraded to the release under test
    And Jordan turns on the Traefik dashboard
    Then Jordan should see Traefik running in "Web Server"
    And the app "probe" should answer on "probe.demo.test"
    And the Traefik dashboard should list a router for "probe.demo.test"

  @pending @restart @intent-server/traefik-dashboard-toggle
  Scenario: Jordan turns the Traefik dashboard on to check probe's router, then off, and its port closes
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan turns on the Traefik dashboard
    Then the Traefik dashboard should list a router for "probe.demo.test"
    When Jordan turns off the Traefik dashboard
    Then the server should refuse connections on port "8080"
    And the app "probe" should answer on "probe.demo.test"

  @pending @restart @intent-server/traefik-port-mapping
  Scenario: Jordan maps an extra server port to Traefik's web entry point and probe answers on that port too
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan maps the server port "8081" to Traefik's port "80"
    Then the app "probe" should answer on "probe.demo.test" through port "8081"
    And the app "probe" should answer on "probe.demo.test"

  @pending @restart @intent-server/traefik-environment
  Scenario: Jordan adds a variable to Traefik's environment and Traefik comes back with it, still routing probe
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan sets the Traefik environment variable "TZ" to "UTC"
    Then Traefik should be running with "TZ" set to "UTC"
    And the app "probe" should answer on "probe.demo.test"
