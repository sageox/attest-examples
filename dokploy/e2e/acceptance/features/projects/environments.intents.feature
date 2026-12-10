# UI: /dashboard/project/<projectId>/environment/<environmentId> (Project environment: environments)
@surface-projects @P1
Feature: Environments
  A project starts with a "production" environment and can have more, such as
  staging, each with its own variables. A value set for one environment never
  reaches another.

  @pending @intent-projects/staging-no-leak
  Scenario: Jordan adds a staging environment with its own value for a variable, and production's app keeps the production value
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the environment variable "API_URL" to "https://api.production.test" in "production"
    And Jordan sets the variable "API_URL" to "${{environment.API_URL}}" on "probe"
    And Jordan creates the environment "staging" in "Demo"
    And Jordan sets the environment variable "API_URL" to "https://api.staging.test" in "staging"
    And Jordan adds an application "staging-probe" from the probe image to "staging", with the variable "API_URL" set to "${{environment.API_URL}}"
    And Jordan deploys "probe" and waits until it is running
    And Jordan deploys "staging-probe" and waits until it is running
    Then the app "probe" should see "API_URL" set to "https://api.production.test"
    And the app "staging-probe" should see "API_URL" set to "https://api.staging.test"

  # Replays Dokploy/dokploy#3247: the variables of the default "production" environment could not be edited.
  # Broken in v0.26.1; fixed in v0.26.2 (PR #3251).
  @pending @regression @dokploy-3247 @intent-projects/edit-production-variables
  Scenario: Jordan edits a variable of the production environment and the app that uses it sees the new value
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the environment variable "GREETING" to "hello" in "production"
    And Jordan sets the variable "GREETING" to "${{environment.GREETING}}" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "hello"
    When Jordan changes the environment variable "GREETING" to "hello again" in "production"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "hello again"

  # A duplicated environment copies the variables only, not the services.
  @pending @intent-projects/environment-duplicate
  Scenario: Jordan duplicates production as "qa", which starts with production's variables and then changes on its own
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the environment variable "LOG_LEVEL" to "info" in "production"
    And Jordan duplicates the environment "production" of "Demo" as "qa"
    Then Jordan should be able to switch "Demo" to the environment "qa"
    And the environment "qa" should have "LOG_LEVEL" set to "info"
    When Jordan changes the environment variable "LOG_LEVEL" to "debug" in "qa"
    And Jordan reloads the page
    Then the environment "production" should still have "LOG_LEVEL" set to "info"

  @pending @intent-projects/environment-delete
  Scenario: Jordan deletes an empty environment, while production can be neither renamed nor deleted
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates the environment "scratch" in "Demo"
    And Jordan deletes the environment "scratch"
    And Jordan reloads the page
    Then "Demo" should no longer offer the environment "scratch"
    When Jordan tries to rename the environment "production" to "prod"
    Then Jordan should be refused
    When Jordan tries to delete the environment "production"
    Then Jordan should be refused
    And "Demo" should still open on its "production" environment
    And the app "probe" should answer on "probe.demo.test"
