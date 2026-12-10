# UI: /dashboard/settings/server (Web Server: Traefik), /dashboard/docker (Docker: containers)
@surface-server @P1
Feature: Traefik
  Traefik routes every domain on the server. An operator restarts it, turns on
  its dashboard, maps a port or sets its environment, and expects every app to
  keep answering afterwards, including after the machine reboots.

  # Each restart is proven on the Docker page ("Up N seconds" since the press),
  # so a Reload that restarted nothing cannot pass as "still answers".
  # Needs another proof of the restart: on v0.31.4 the Docker page shows no row for Traefik.
  @pending @restart @intent-server/traefik-survives-restarts
  Scenario: Jordan's domain keeps answering after Dokploy restarts and again after Traefik restarts
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Dokploy restarts
    Then the app "probe" should answer on "probe.demo.test"
    When Traefik restarts
    Then the app "probe" should answer on "probe.demo.test"

  # The Docker page's uptime is what shows the restart.
  # Needs another proof of the restart: on v0.31.4 the Docker page shows no row for Traefik.
  @pending @restart @intent-server/traefik-reload
  Scenario: Jordan reloads Traefik from the web server settings, sees it restart on the Docker page, and probe answers
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan reloads Traefik
    Then Jordan should see on the "Docker" page that Traefik restarted
    And the app "probe" should answer on "probe.demo.test"
