# UI: /dashboard/settings/users (Users: Add permissions)
@surface-team @P1
Feature: Member permissions
  Owners decide which projects and services each member sees and what they may
  create or delete. A member sees exactly that, and the server refuses the rest.

  # Jordan sending Casey's exact request is the control: it proves the request
  # was valid, so Casey's refusal is about Casey.
  @intent-team/service-access
  Scenario: Jordan gives Casey the app "probe" but not the database "demo-db", and Casey can deploy the app and never see the database
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan gives Casey access to "probe" in "Demo", but not to "demo-db"
    And Casey signs in from their own browser
    And Casey opens "Demo"
    Then Casey should see "probe" but not "demo-db" in the project "Demo"
    When Casey asks Dokploy's server directly for the settings of "demo-db"
    Then Casey should be refused, and shown none of its settings
    When Jordan asks Dokploy's server directly for the settings of "demo-db"
    Then Jordan should be shown the settings of "demo-db"
    When Casey deploys "probe" and waits until it is running
    Then the app "probe" should answer on "probe.demo.test"

  # Ready instances keep earlier runs' services, so the check after the refusal
  # looks for "casey-app" itself rather than "only probe and demo-db".
  @intent-team/create-services
  Scenario: Casey cannot add a service to "Demo" until Jordan turns on "Create Services", even by asking the server directly
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan gives Casey access to the project "Demo", without "Create Services"
    And Casey signs in from their own browser
    And Casey opens "Demo"
    Then Casey should not be offered a way to add a service
    When Casey asks Dokploy's server directly to add an application named "casey-app" to "Demo"
    Then Casey should be refused
    And Jordan should not see "casey-app" in the project "Demo"
    When Jordan asks Dokploy's server directly to add an application named "jordan-app" to "Demo"
    Then Jordan should see "jordan-app" in the project "Demo"
    When Jordan turns on "Create Services" for Casey
    And Casey adds an application named "casey-app" to "Demo"
    Then Jordan should see "casey-app" in the project "Demo"

  # Each row checks a change, not a read. Jordan then sends the same request
  # as the control. Registry stays in member-permissions.intents.feature: adding
  # one logs in to it, so the control needs a registry to log in to.
  @intent-team/admin-screens
  Scenario Outline: Casey is kept out of "<screen>" and refused when asking the server directly to <change>
    Given Casey is signed in as a member without admin rights
    And Jordan is signed in to a Dokploy with a demo project
    When Casey opens "<screen>"
    Then Casey should be kept out of "<screen>"
    When Casey asks Dokploy's server directly to <change>
    Then Casey should be refused
    And Jordan should find nothing changed on "<screen>"
    When Jordan asks Dokploy's server directly to <change>
    Then Jordan should find the change on "<screen>"

    Examples:
      | screen          | change                                           |
      | Web Server      | serve Dokploy on the domain "panel.example.test" |
      | Remote Servers  | add a server named "edge-1"                      |
      | S3 Destinations | add a destination named "offsite-backups"        |
      | Notifications   | add a notification named "deploy-alerts"         |
      | Certificates    | add a certificate named "wildcard-cert"          |
