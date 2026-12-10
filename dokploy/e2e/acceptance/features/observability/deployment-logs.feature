# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=deployments (Application: Deployments tab)
@surface-observability @P1
Feature: Deployment logs
  After pressing Deploy, a developer reads the build log to see it finish or
  to learn why it failed, and comes back later to read it again.

  # Replays Dokploy/dokploy#4379: the deployment log kept loading and never showed.
  # Broken in v0.29.3; fixed in v0.29.4 (PR #4380).
  @regression @dokploy-4379 @intent-observability/deployment-log-loads
  Scenario: Jordan opens probe's last deployment and reads its log through to the end
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan deploys "probe" and waits until it is running
    And Jordan opens the latest deployment of "probe"
    Then Jordan should read the deployment log of "probe" through to its last line
    When Jordan reloads the page
    And Jordan opens the latest deployment of "probe"
    Then Jordan should read the deployment log of "probe" through to its last line

  # The app is the scenario's own, so the shared probe never keeps an image that
  # cannot be pulled.
  @intent-observability/deployment-log-failure-reason
  Scenario: Jordan deploys an app with an image tag that does not exist and the log says which image was missing
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "missing-image" to "Demo"
    And Jordan sets "missing-image" to deploy the Docker image "busybox:no-such-tag"
    And Jordan deploys "missing-image" and waits until the deployment fails
    Then Jordan should see the latest deployment of "missing-image" marked as failed
    And the deployment log of "missing-image" should name the image "busybox:no-such-tag" as the reason
