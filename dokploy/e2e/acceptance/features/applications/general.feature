# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=general (Application: General tab)
@surface-applications @P1
Feature: Application source, build and lifecycle
  Tell Dokploy where the app's code comes from and how to build it, then run,
  stop and start it. Each scenario ends at the app answering through Traefik,
  not at the toast that says it deployed.

  @intent-applications/docker-image-reach
  Scenario: Jordan deploys a public Docker image and reaches it on its own domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "whoami" to "Demo"
    And Jordan sets "whoami" to deploy the Docker image "traefik/whoami:v1.10"
    And Jordan adds the domain "whoami.demo.test" on port "80" to "whoami"
    And Jordan deploys "whoami" and waits until it is running
    Then the app "whoami" should answer on "whoami.demo.test"

  # The probe serves pages only when its own run command starts it, so an answer
  # after Start proves Start kept that command. It ends with probe running again,
  # as the other scenarios on this instance expect.
  @intent-applications/stop-start
  Scenario: Jordan stops the app, it stops answering, and Start brings it back with its own run command
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan stops "probe"
    Then the app "probe" should not answer on "probe.demo.test"
    When Jordan starts "probe"
    Then the app "probe" should answer on "probe.demo.test"
