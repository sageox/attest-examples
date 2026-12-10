# UI: /dashboard/settings/server (Web Server: Updates)
@surface-server @P1
Feature: Upgrading Dokploy
  An owner upgrades Dokploy and expects everything they built to keep working:
  apps, domains, variables, data, API keys and server settings.

  # Needs two releases: starts on the previous release and upgrades in place to the one under test.
  @pending @upgrade @intent-server/upgrade-keeps-apps
  Scenario: Jordan upgrades Dokploy and probe still answers on its domain with the same variable, before and after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Dokploy is running the previous release
    And the app "probe" has the variable "GREETING" set to "hello before the upgrade"
    And the app "probe" has the domain "probe.demo.test"
    When Dokploy is upgraded to the release under test
    Then the app "probe" should answer on "probe.demo.test"
    And the app "probe" should see "GREETING" set to "hello before the upgrade"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "hello before the upgrade"
    And Jordan should read the deployment log of "probe" through to its last line

  # Needs two releases and MinIO as the S3 destination.
  @pending @upgrade @sidecar-minio @intent-server/upgrade-keeps-data
  Scenario: Jordan upgrades Dokploy and demo-db keeps its orders and its backup, which still runs and restores
    Given Jordan is signed in to a Dokploy with a demo project
    And Dokploy is running the previous release
    And Jordan has an S3 destination "offsite-backups"
    And "demo-db" holds the orders "A-1001" and "A-1002"
    And "demo-db" has a daily backup to "offsite-backups"
    When Dokploy is upgraded to the release under test
    Then "demo-db" should hold exactly the orders "A-1001" and "A-1002"
    When Jordan runs the backup of "demo-db" now
    And Jordan deletes every order from "demo-db"
    And Jordan restores "demo-db" from its latest backup in "offsite-backups"
    Then "demo-db" should hold exactly the orders "A-1001" and "A-1002"

  # Needs two releases: starts on the previous release and upgrades in place to the one under test.
  @pending @upgrade @intent-server/upgrade-keeps-api-keys
  Scenario: Jordan upgrades Dokploy and the API key a deploy script uses is still accepted, and a new one can be made
    Given Jordan is signed in to a Dokploy with a demo project
    And Dokploy is running the previous release
    And Jordan has the API key "ci-deploy"
    When Dokploy is upgraded to the release under test
    Then the API key "ci-deploy" should still list the project "Demo"
    When Jordan creates the API key "ci-deploy-2"
    Then the API key "ci-deploy-2" should list the project "Demo"

  # Needs two releases: starts on the previous release and upgrades in place to the one under test.
  @pending @upgrade @intent-server/upgrade-keeps-server-settings
  Scenario: Jordan upgrades Dokploy with daily Docker cleanup and a request log cleanup schedule set, and both are kept
    Given Jordan is signed in to a Dokploy with a demo project
    And Dokploy is running the previous release
    And Jordan has turned on daily Docker cleanup
    And Jordan has set the request log cleanup schedule to "0 3 * * *"
    When Dokploy is upgraded to the release under test
    Then Jordan should see daily Docker cleanup still on in "Web Server"
    And Jordan should see the request log cleanup schedule "0 3 * * *" in "Requests"
