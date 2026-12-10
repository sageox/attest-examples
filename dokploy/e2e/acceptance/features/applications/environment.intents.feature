# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=environment (Application: Environment tab)
@surface-applications @P1
Feature: Application environment
  Give the app its variables, build arguments and build secrets. A value
  counts as set when the running process sees it, not when the editor shows it.

  @pending @intent-applications/env-persists-redeploy
  Scenario: Jordan's variables are unchanged after a reload and reach the app again on the next redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the variable "GREETING" to "still here" on "probe" and deployed it
    When Jordan reloads the page
    Then Jordan should see "GREETING" set to "still here" in the environment of "probe"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "still here"

  @pending @intent-applications/env-survives-restart @restart
  Scenario: Jordan's variables survive a Dokploy restart and reach the app on the next deploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the variable "GREETING" to "before the restart" on "probe"
    When Dokploy restarts
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "before the restart"

  @pending @intent-applications/env-special-characters
  Scenario: Jordan's values with "#", "$", "=" and spaces reach the app exactly as typed
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the variable "DATABASE_URL" to "postgres://demo:s3cret#1@demo-db:5432/demo?sslmode=disable" on "probe"
    And Jordan sets the variable "PRICE_LABEL" to "costs $5 a month" on "probe"
    And Jordan sets the variable "WELCOME" to "hello, demo team" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "DATABASE_URL" set to "postgres://demo:s3cret#1@demo-db:5432/demo?sslmode=disable"
    And the app "probe" should see "PRICE_LABEL" set to "costs $5 a month"
    And the app "probe" should see "WELCOME" set to "hello, demo team"

  @pending @intent-applications/env-removed
  Scenario: Jordan deletes a variable and, after a redeploy, the app no longer has it
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the variable "LEGACY_FLAG" to "on" on "probe" and deployed it
    When Jordan removes the variable "LEGACY_FLAG" from "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should not see "LEGACY_FLAG"

  @pending @intent-applications/env-project-reference
  Scenario: Jordan points a variable at a project variable and the app sees the project's value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the project variable "API_BASE" to "http://api.demo.test" on "Demo"
    When Jordan sets the variable "API_URL" to "${{project.API_BASE}}" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "API_URL" set to "http://api.demo.test"

  # Build arguments and secrets are offered only for the Dockerfile build type.
  # The zip is the probe as a Dockerfile project that writes its build argument
  # to a file and records whether the build secret was readable.
  @pending @intent-applications/build-args-and-secrets
  Scenario: Jordan passes a build argument and a build secret, the build uses both, and neither leaks into the running app
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "release-probe" to "Demo"
    And Jordan sets the build type of "release-probe" to "Dockerfile"
    And Jordan sets the build argument "RELEASE_NAME" to "autumn-release" on "release-probe"
    And Jordan sets the build secret "NPM_TOKEN" to "demo-token-not-real" on "release-probe"
    And Jordan adds the domain "release-probe.demo.test" on port "80" to "release-probe"
    And Jordan uploads the zip "probe-dockerfile.zip" to "release-probe" and waits until it is running
    Then the app "release-probe" should have the file "/www/files/release.txt" containing "autumn-release"
    And the app "release-probe" should have the file "/www/files/build-secret.txt" containing "secret was readable during the build"
    And the app "release-probe" should not see "RELEASE_NAME"
    And the app "release-probe" should not see "NPM_TOKEN"
