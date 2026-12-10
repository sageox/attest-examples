# UI: /dashboard/settings/notifications (Notifications)
@surface-observability @P2
Feature: Notifications
  An owner wants to hear about a failed build or a finished backup without
  watching the dashboard. They connect a channel, pick its events, and expect
  a message when one of those events happens, and only then.

  # Needs the webhook sink as the custom channel's endpoint.
  @pending @sidecar-webhook @intent-observability/notification-test
  Scenario: Jordan connects a webhook channel, sends a test, and the test message arrives
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the custom webhook channel "ops-webhook" pointing at the test webhook receiver
    And Jordan sends a test notification through "ops-webhook"
    Then the test webhook receiver should get a test message from Dokploy

  # Needs the webhook sink as the custom channel's endpoint.
  @pending @sidecar-webhook @intent-observability/notification-build-error
  Scenario: Jordan subscribes a channel to build errors only and hears about a failed deploy but not a good one
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the custom webhook channel "ops-webhook" receiving only app build errors
    When Jordan deploys "probe" and waits until it is running
    And Jordan sets the image of "probe" to "busybox:no-such-tag"
    And Jordan starts a deployment of "probe"
    Then the test webhook receiver should get exactly one message, about the failed deployment of "probe"

  # Needs the webhook sink and MinIO.
  @pending @sidecar-webhook @sidecar-minio @intent-observability/notification-backup
  Scenario: Jordan is told when demo-db's backup has finished
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And Jordan has the custom webhook channel "ops-webhook" receiving database backup events
    When Jordan adds a backup of "demo-db" to "offsite-backups"
    And Jordan runs the backup of "demo-db" now
    Then the test webhook receiver should get a message saying the backup of "demo-db" succeeded

  # Needs the webhook sink as the custom channel's endpoint.
  @pending @sidecar-webhook @restart @intent-observability/notification-dokploy-restart
  Scenario: Jordan is told when Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the custom webhook channel "ops-webhook" receiving Dokploy restart events
    When Dokploy restarts
    Then the test webhook receiver should get a message saying Dokploy restarted
