# UI: /dashboard/project/<id>/environment/<id>/services/application/<id> (Application page, as a member)
@surface-applications @P1
Feature: What a member may do with an application
  A member given an app can change its variables and deploy it. Changing what
  it runs, deleting it, or touching apps they were not given stays with the
  owner, and the server refuses it.

  @pending @intent-applications/member-variables-not-source
  Scenario: Casey changes probe's variable and deploys it, is refused switching it to another image, and probe keeps running its own
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    When Casey sets the variable "GREETING" to "set by Casey" on "probe"
    And Casey deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "set by Casey"
    When Casey sets "probe" to deploy the Docker image "traefik/whoami:v1.10"
    Then Casey should be refused
    When Casey deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "set by Casey"

  @pending @intent-applications/member-cannot-delete-app
  Scenario: Casey, without "Delete Services", cannot delete probe, even by asking the server directly, and probe keeps answering
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    When Casey opens "probe"
    Then Casey should not be offered a way to delete "probe"
    When Casey asks Dokploy's server directly to delete "probe"
    Then Casey should be refused
    And the app "probe" should answer on "probe.demo.test"
    And Jordan should see only "probe" and "demo-db" in the project "Demo"

  @pending @intent-applications/member-other-app-refused
  Scenario: Casey asks the server directly to stop an app she was not given or change its variables, is refused, and it runs on unchanged
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    And Jordan has a second probe application "probe-two" running in "Demo"
    And the app "probe-two" has the domain "probe-two.demo.test"
    When Casey asks Dokploy's server directly to stop "probe-two"
    Then Casey should be refused
    When Casey asks Dokploy's server directly to set the variable "GREETING" to "from Casey" on "probe-two"
    Then Casey should be refused
    When Jordan deploys "probe-two" and waits until it is running
    Then the app "probe-two" should answer on "probe-two.demo.test"
    And the app "probe-two" should not see "GREETING"
