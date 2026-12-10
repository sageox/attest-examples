# UI: /dashboard/project/<projectId>/environment/<environmentId> (Project environment: Project Environment and Environment Variables)
@surface-projects @P1
Feature: Shared variables
  A team sets a value once for the whole project, or for one environment, and
  every service that references it gets that value when it deploys.

  @pending @intent-projects/shared-variable-reaches-app
  Scenario Outline: Jordan sets a <scope> variable once and the app that references it sees the value
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the <scope> variable "DATABASE_HOST" to "<value>" in "<where>"
    And Jordan sets the variable "DATABASE_HOST" to "<reference>" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "DATABASE_HOST" set to "<value>"

    Examples:
      | scope       | where      | value              | reference                      |
      | project     | Demo       | db.project.test    | ${{project.DATABASE_HOST}}     |
      | environment | production | db.production.test | ${{environment.DATABASE_HOST}} |

  # Shared values are resolved at deploy time, so a running app keeps the old
  # value until it is deployed again.
  @pending @intent-projects/shared-variable-change
  Scenario: Jordan changes a project variable and the app picks up the new value on its next deploy
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the project variable "BANNER_TEXT" to "Welcome" in "Demo"
    And Jordan sets the variable "BANNER_TEXT" to "${{project.BANNER_TEXT}}" on "probe"
    And Jordan deploys "probe" and waits until it is running
    And Jordan changes the project variable "BANNER_TEXT" to "Welcome back" in "Demo"
    Then the app "probe" should see "BANNER_TEXT" set to "Welcome"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "BANNER_TEXT" set to "Welcome back"
