# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=deployments (Application: Deployments tab)
@surface-applications @P1
Feature: Application deployments
  See every deploy and read its log, cancel what is waiting, roll back a bad
  release and deploy from a webhook. A bad or cancelled deploy must leave the
  running app alone.

  # Builds run one at a time by default, so a slow build holds the queue while
  # the probe's deployment waits behind it.
  @pending @intent-applications/cancel-queued-deployment
  Scenario: Jordan cancels a queued deployment and the app keeps the version it was running
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an application "slow-build" whose build takes a few minutes
    When Jordan deploys "slow-build"
    And Jordan sets the variable "GREETING" to "should never ship" on "probe"
    And Jordan deploys "probe"
    Then Jordan should see the deployment of "probe" waiting in the queue
    When Jordan cancels the queued deployments of "probe"
    And the build of "slow-build" finishes
    Then Jordan should see no deployment of "probe" run after the cancel
    And the app "probe" should not see "GREETING"

  # Replays Dokploy/dokploy#3086: every deploy webhook of a Docker-image app failed with "Webhook Docker Image Name Not Found".
  # Broken in v0.25.10; fixed in v0.26.1 (PR #3213).
  # The call comes from outside, as a registry makes it on a push; the outcome is read in Dokploy and in the app.
  @pending @regression @dokploy-3086 @intent-applications/webhook-image-push
  Scenario: Jordan's registry announces a push and the app redeploys with its pending variable
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan turns on Autodeploy for "probe"
    And Jordan sets the variable "GREETING" to "shipped by the webhook" on "probe"
    And the registry calls the webhook URL of "probe" for a push of "busybox:1.37"
    Then Jordan should see a new deployment of "probe" in its "Deployments" tab
    And the app "probe" should see "GREETING" set to "shipped by the webhook"

  @pending @intent-applications/webhook-needs-autodeploy
  Scenario: Jordan leaves Autodeploy off and a webhook call deploys nothing
    Given Jordan is signed in to a Dokploy with a demo project
    When the registry calls the webhook URL of "probe" for a push of "busybox:1.37"
    Then the webhook call should be refused with "Automatic deployments are disabled for this application"
    And Jordan should see no new deployment of "probe"

  @pending @intent-applications/webhook-rotate
  Scenario: Jordan regenerates the webhook URL and the old URL stops deploying
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has turned on Autodeploy for "probe"
    When Jordan copies the webhook URL of "probe"
    And Jordan regenerates the webhook URL of "probe"
    And the registry calls the old webhook URL of "probe" for a push of "busybox:1.37"
    Then Jordan should see no new deployment of "probe"
    When the registry calls the new webhook URL of "probe" for a push of "busybox:1.37"
    Then Jordan should see a new deployment of "probe" in its "Deployments" tab

  # Needs the registry sidecar: since v0.26.0 a rollback image is kept in a registry.
  @pending @intent-applications/rollback @sidecar-registry
  Scenario: Jordan rolls back to the previous deployment and the app runs with that deployment's values again
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added the sidecar registry under "Registries"
    When Jordan turns on rollbacks for "probe" with the sidecar registry
    And Jordan sets the variable "GREETING" to "first release" on "probe"
    And Jordan deploys "probe" and waits until it is running
    And Jordan sets the variable "GREETING" to "second release" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "second release"
    When Jordan rolls "probe" back to the deployment before the latest
    Then the app "probe" should see "GREETING" set to "first release"
