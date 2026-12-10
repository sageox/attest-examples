# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=deployments (Application: Deployments tab)
@surface-observability @P1
Feature: Deployment logs
  After pressing Deploy, a developer watches the build log to see it finish
  or to learn why it failed, and comes back later to read an old one.

  @pending @intent-observability/deployment-log-streams
  Scenario: Jordan watches probe's deployment log fill in while the deployment is still running
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan starts a deployment of "probe"
    And Jordan opens the running deployment of "probe"
    Then Jordan should see new lines appear in the deployment log of "probe" before the deployment finishes
    And Jordan should see the deployment of "probe" finish as done in the same log

  @pending @intent-observability/database-deployment-log
  Scenario: Jordan deploys demo-db and follows its deployment log in the side panel until it is running
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan starts a deployment of "demo-db"
    Then Jordan should see the deployment log of "demo-db" stream in the side panel
    And "demo-db" should be running when the log reports the deployment done
