# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=environment (Application: Environment)
@surface-applications @P1
Feature: Application environment variables
  An owner sets an environment variable on an application, redeploys, and
  the running app sees exactly that value.

  @intent-applications/env-reaches-container
  Scenario: Jordan sets a variable, redeploys, and the running app sees it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the variable "GREETING" to "hello from production" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "hello from production"
