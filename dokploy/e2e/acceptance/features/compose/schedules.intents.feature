# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=schedules (Compose: Schedules tab)
@surface-compose @P3
Feature: Compose schedules
  Run a command on a cron inside one service of a compose, such as a cleanup
  in the worker. It must run in the service picked, nowhere else, and say so
  when that service is gone.

  # A one-minute cron keeps the wait short. The suite's compose files run busybox, which has sh but no bash.
  @pending @intent-compose/schedule-in-service-runs
  Scenario: Jordan schedules a command in the "worker" service of shop, it runs there every minute, and never in "web"
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan schedules the command "echo cleanup done | tee -a /www/files/cleanup.txt" with the shell "sh" in the service "worker" of "shop" as "worker-cleanup" every minute
    And Jordan runs "worker-cleanup" now
    Then the service "worker" of "shop" should have the file "/www/files/cleanup.txt" containing "cleanup done"
    And the service "web" of "shop" should not have the file "/www/files/cleanup.txt"
    And Jordan should see "2" more successful runs of "worker-cleanup" within "3" minutes

  # The fixture runs its own single-node Swarm, so the stack deploys locally.
  @pending @intent-compose/schedule-in-stack-service
  Scenario: Jordan schedules a command in a service of a Swarm stack and it runs in that service's container
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop-stack" of type "Stack" in "Demo" running "two-probes.yml"
    When Jordan schedules the command "echo stack cleanup done | tee -a /www/files/cleanup.txt" with the shell "sh" in the service "worker" of "shop-stack" as "stack-cleanup" every minute
    And Jordan runs "stack-cleanup" now
    Then the service "worker" of "shop-stack" should have the file "/www/files/cleanup.txt" containing "stack cleanup done"
    And Jordan should see "stack cleanup done" in the log of the latest run of "stack-cleanup"

  @pending @intent-compose/schedule-service-removed
  Scenario: Jordan removes the service a schedule runs in, and the next run is marked failed with the reason
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    And Jordan has the schedule "worker-cleanup" on the service "worker" of "shop", running "echo cleanup done | tee -a /www/files/cleanup.txt" with the shell "sh" every minute
    When Jordan replaces the compose file of "shop" with "web-and-cache.yml"
    And Jordan deploys "shop" and waits until it is running
    And Jordan runs "worker-cleanup" now
    Then Jordan should see the latest run of "worker-cleanup" marked as failed, with a log saying the service "worker" is not running
    And the service "web" of "shop" should not have the file "/www/files/cleanup.txt"

  @pending @intent-compose/schedule-in-service-member-scope
  Scenario: Casey schedules a command in the compose she was given, and is refused one in a compose she was not
    Given Casey is signed in as a member without admin rights
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    And Jordan has a Compose service "billing" in "Demo" running "two-probes.yml"
    And Casey has been given access to "shop" only
    When Casey schedules the command "echo from Casey | tee -a /www/files/casey.txt" with the shell "sh" in the service "worker" of "shop" as "casey-cleanup" every minute
    And Casey runs "casey-cleanup" now
    Then the service "worker" of "shop" should have the file "/www/files/casey.txt" containing "from Casey"
    When Casey asks Dokploy's server directly to schedule the command "echo from Casey | tee -a /www/files/casey.txt" in the service "worker" of "billing"
    Then Casey should be refused
    And the service "worker" of "billing" should not have the file "/www/files/casey.txt"
