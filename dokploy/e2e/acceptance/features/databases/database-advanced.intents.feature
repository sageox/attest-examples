# UI: /dashboard/project/<id>/environment/<id>/services/<engine>/<id>?tab=advanced (Database: Advanced tab)
@surface-databases @P2
Feature: Database advanced settings
  A developer pins the database image, tunes how it starts and, when they want
  a clean slate, rebuilds it. Saving one setting must not undo another.

  # Replays Dokploy/dokploy#3983: a custom database image went back to the default after saving an unrelated setting.
  # Broken in v0.28.6; fixed in v0.28.7 (PR #4013).
  # A new database, because demo-db's data was initialized by the default major version.
  @pending @regression @dokploy-3983 @intent-databases/custom-image-kept
  Scenario: Jordan sets a custom image on a new database, saves its external port, and the deploy runs the custom image
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates a "PostgreSQL" database named "reports-db" in "production"
    And Jordan sets the Docker image of "reports-db" to "postgres:17-alpine"
    And Jordan sets the external port of "reports-db" to "15433"
    And Jordan deploys "reports-db" and waits until it is running
    Then "reports-db" should report PostgreSQL major version "17"
    When Jordan reloads the page
    Then Jordan should see "postgres:17-alpine" as the Docker image of "reports-db"

  @pending @intent-databases/custom-command
  Scenario: Jordan starts demo-db with a custom command and the running database uses that setting
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the command of "demo-db" to "postgres" with the arguments "-c" and "max_connections=42"
    And Jordan deploys "demo-db" and waits until it is running
    Then "demo-db" should report the setting "max_connections" as "42"

  @pending @intent-databases/rebuild
  Scenario: Jordan rebuilds demo-db after a clear warning and it comes back empty with the same credentials
    Given Jordan is signed in to a Dokploy with a demo project
    And "demo-db" holds the orders "A-1001" and "A-1002"
    When Jordan starts to rebuild "demo-db"
    Then Jordan should be warned that rebuilding deletes all of the data in "demo-db"
    When Jordan confirms the rebuild
    Then "demo-db" should be running and hold no orders
    And "demo-db" should accept the password Dokploy shows in its internal credentials
