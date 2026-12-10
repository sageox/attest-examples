# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=deployments (Application: Deployments tab)
@surface-applications @P1
Feature: Application deployments
  See every deploy and read its log. A bad deploy must leave the running app
  alone.

  # Dokploy pulls the image before it touches the running service, so a tag that
  # cannot be pulled should fail the deploy and change nothing else. The app is
  # the scenario's own, so the shared probe is never left on a broken image.
  @intent-applications/failed-deploy-keeps-running
  Scenario: Jordan deploys an image tag that does not exist and the running app keeps answering
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "keeper" to "Demo"
    And Jordan sets "keeper" to deploy the Docker image "traefik/whoami:v1.10"
    And Jordan adds the domain "keeper.demo.test" on port "80" to "keeper"
    And Jordan deploys "keeper" and waits until it is running
    Then the app "keeper" should answer on "keeper.demo.test"
    When Jordan sets "keeper" to deploy the Docker image "traefik/whoami:0.0.0-does-not-exist"
    And Jordan deploys "keeper" and waits until the deployment fails
    Then Jordan should see the newest deployment of "keeper" marked as failed, with the pull error in its log
    And the app "keeper" should answer on "keeper.demo.test"

  @intent-applications/deployment-history
  Scenario: Jordan redeploys the app and finds both deployments, newest first, the newest with a log that shows it finishing
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan deploys "probe" and waits until it is running
    And Jordan deploys "probe" and waits until it is running
    And Jordan opens the "Deployments" tab of "probe"
    Then Jordan should see the two newest deployments of "probe" marked done, newest first
    And Jordan should see the log of the newest deployment of "probe" end with the deployment finishing
