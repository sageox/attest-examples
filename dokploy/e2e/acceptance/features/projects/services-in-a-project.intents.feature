# UI: /dashboard/project/<projectId>/environment/<environmentId> (Project environment: service list)
@surface-projects @P2
Feature: Services in a project
  People copy a working service to start a new one, and move services between
  projects as their setup changes, without breaking what is already running.

  @pending @intent-projects/duplicate-service
  Scenario: Jordan duplicates "probe" in the same environment and the copy deploys with the same settings
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the variable "GREETING" to "hello" on "probe"
    And Jordan deploys "probe" and waits until it is running
    And Jordan duplicates "probe" into the "production" environment of "Demo"
    And Jordan deploys "probe (copy)" and waits until it is running
    Then the app "probe (copy)" should see "GREETING" set to "hello"
    And Jordan should see both "probe" and "probe (copy)" in the project "Demo"

  @pending @intent-projects/duplicate-to-new-project
  Scenario: Jordan duplicates "probe" into a new project, and the copy there deploys and runs on its own
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the variable "GREETING" to "hello" on "probe"
    And Jordan duplicates "probe" into a new project named "Probe Lab"
    Then Jordan should see "Probe Lab" on the "Projects" page, with a "probe" of its own
    When Jordan deploys "probe" in "Probe Lab" and waits until it is running
    Then the app "probe" in "Probe Lab" should see "GREETING" set to "hello"
    And the app "probe" in "Demo" should still be running

  @pending @intent-projects/move-service
  Scenario: Jordan moves "probe" to another project, where it shows up and keeps answering on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a project named "Platform"
    When Jordan moves "probe" from "Demo" to the "production" environment of "Platform"
    Then Jordan should see "probe" in the project "Platform" and no longer in "Demo"
    And the app "probe" should answer on "probe.demo.test"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should answer on "probe.demo.test"
