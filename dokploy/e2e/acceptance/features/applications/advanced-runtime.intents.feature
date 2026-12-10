# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=advanced (Application: Advanced tab, Run Command, Cluster Settings, Swarm Settings, Resources)
@surface-applications @P2
Feature: How the application runs
  Tune the command, replicas, Swarm settings and resource limits, and have the
  running service do exactly that.

  # Swarm Settings take effect on the next deploy; the check reads the running
  # service, not the form.
  @pending @intent-applications/swarm-settings-persist
  Scenario: Jordan sets a restart policy, it is still there after a reload, and the redeployed service uses it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the restart policy of "probe" to restart on failure, at most "3" times
    And Jordan reloads the page
    Then Jordan should see the restart policy of "probe" set to restart on failure, at most "3" times
    When Jordan deploys "probe" and waits until it is running
    Then the running "probe" should restart only on failure, at most "3" times

  # Replays Dokploy/dokploy#3586: Swarm Settings lost its Network section, so there was no way to put a service on a Swarm network.
  # Broken in v0.26.6; fixed in v0.27.0 (PR #3594).
  @pending @regression @dokploy-3586 @intent-applications/swarm-network
  Scenario: Jordan puts the app on a Swarm network from Swarm Settings and the redeployed service joins it
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has created the overlay network "probe-backend" on the server
    When Jordan adds the network "probe-backend" with the alias "probe-api" in the Swarm Settings of "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the running "probe" should be attached to the network "probe-backend" as "probe-api"
    And the app "probe" should answer on "probe.demo.test"

  @pending @intent-applications/replicas
  Scenario: Jordan runs three replicas and requests are answered by all three
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the replicas of "probe" to "3"
    And Jordan deploys "probe" and waits until it is running
    Then "probe" should have "3" replicas running
    And requests to "probe.demo.test" should be answered by "3" different replicas

  # Swarm Settings take health check times in nanoseconds; 5 seconds is 5000000000.
  @pending @intent-applications/health-check
  Scenario: Jordan adds a health check that fetches the app's own page and the running app is reported healthy
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the health check of "probe" to run "wget -q -O /dev/null http://localhost/env.txt" every "5000000000" nanoseconds
    And Jordan deploys "probe" and waits until it is running
    Then the running "probe" should be reported healthy

  @pending @intent-applications/run-command
  Scenario: Jordan changes the run command and the app starts with the new command
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan changes the run command of "probe" so that it also writes "started by the new command" to "/www/files/started-by.txt"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should have the file "/www/files/started-by.txt" containing "started by the new command"
    And the app "probe" should answer on "probe.demo.test"

  # Resources take bytes; 67108864 is 64 MiB.
  @pending @intent-applications/memory-limit
  Scenario: Jordan limits the app's memory and the running container gets that limit
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the memory limit of "probe" to "67108864" bytes
    And Jordan deploys "probe" and waits until it is running
    Then the running "probe" should be limited to "64" MiB of memory
    And the app "probe" should answer on "probe.demo.test"
