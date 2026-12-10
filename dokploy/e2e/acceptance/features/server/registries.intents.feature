# UI: /dashboard/settings/registry (Registry)
@surface-server @P2
Feature: Registries
  A developer stores a private registry login once so Dokploy can pull the
  team's private images, and wants a wrong password caught when it is added.

  # Needs the registry sidecar with a password-protected login.
  @pending @sidecar-registry @intent-server/registry-login
  Scenario: Jordan adds the team's private registry, a wrong password fails the test, and the right one passes
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan tests the registry "team-registry" at the test registry with the password "not-the-password"
    Then Jordan should be told the login to "team-registry" failed
    When Jordan adds the registry "team-registry" at the test registry with its real password
    And Jordan tests the login to "team-registry"
    Then Jordan should be told the login to "team-registry" works

  # Needs the registry sidecar with a password-protected login.
  @pending @sidecar-registry @intent-server/registry-private-image
  Scenario: Jordan deploys an image that exists only in the private registry and the app answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the registry "team-registry" for the test registry
    And the test registry holds the private image "team/probe:1.0"
    When Jordan creates an application "private-probe" from the image "team/probe:1.0" using "team-registry"
    And Jordan gives "private-probe" the domain "private.demo.test"
    And Jordan deploys "private-probe" and waits until it is running
    Then the app "private-probe" should answer on "private.demo.test"
