# UI: /dashboard/settings/deployments (Settings: Deployments, Concurrent Builds)
@surface-applications @P2
Feature: Build concurrency
  Decide how many builds run at once on the server, so one slow build does not
  hold up every other app. Builds of the same service still run one at a time.

  @pending @intent-applications/concurrent-builds
  Scenario: Jordan allows two builds at once and two apps build side by side instead of queueing
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the applications "slow-build-a" and "slow-build-b", each with a build that takes a few minutes
    When Jordan sets the number of concurrent builds to "2"
    And Jordan deploys "slow-build-a"
    And Jordan deploys "slow-build-b"
    Then "slow-build-a" and "slow-build-b" should both be building at the same time
    And the apps "slow-build-a" and "slow-build-b" should both be running when their builds end

  @pending @intent-applications/same-service-serialized
  Scenario: Jordan allows two builds at once and two deploys of the same app still run one after the other
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an application "slow-build" whose build takes a few minutes
    When Jordan sets the number of concurrent builds to "2"
    And Jordan deploys "slow-build"
    And Jordan deploys "slow-build" again before the first build ends
    Then the second deployment of "slow-build" should wait until the first one finishes
    And "slow-build" should be running the second deployment at the end
