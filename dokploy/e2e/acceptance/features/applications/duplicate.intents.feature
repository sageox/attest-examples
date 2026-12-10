# UI: /dashboard/project/<id>/environment/<id> (Project environment: Duplicate Services)
@surface-applications @P2
Feature: Duplicate an application
  Start a new project from an app that already works. The copy should carry the
  original's settings and run on its own.

  @pending @intent-applications/duplicate-into-new-project
  Scenario: Jordan duplicates the app into a new project and the copy runs with the same variables and mounts
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the variable "GREETING" to "copied along" on "probe" and deployed it
    And Jordan has added a file mount to "probe" at "/www/files/app.conf" with the content "copied=yes" and deployed it
    When Jordan duplicates "probe" into a new project "Demo copy"
    And Jordan deploys "probe" in "Demo copy" and waits until it is running
    Then the copy of "probe" in "Demo copy" should see "GREETING" set to "copied along"
    And the copy of "probe" in "Demo copy" should have the file "/www/files/app.conf" containing "copied=yes"
