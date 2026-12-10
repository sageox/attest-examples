# UI: /dashboard/traefik (Traefik File System)
@surface-server @P2
Feature: Traefik file system
  An operator edits Traefik's configuration files directly for what the forms
  do not cover, without taking down the routes that already work.

  @pending @intent-server/traefik-file-edit
  Scenario: Jordan adds a second host to probe's Traefik file and probe answers on both hosts
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan adds the host "status.demo.test" to the router of "probe" in its Traefik file
    Then the app "probe" should answer on "status.demo.test"
    And the app "probe" should answer on "probe.demo.test"

  @pending @intent-server/traefik-file-invalid
  Scenario: Jordan saves a Traefik file with a YAML mistake, is told what is wrong, and every route keeps working
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan saves the Traefik file of "probe" with a missing closing quote
    Then Jordan should be told the file is not valid YAML
    And the app "probe" should answer on "probe.demo.test"
    When Jordan reloads the page
    Then Jordan should see the Traefik file of "probe" unchanged
