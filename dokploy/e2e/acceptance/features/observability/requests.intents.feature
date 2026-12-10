# UI: /dashboard/requests (Requests)
@surface-observability @P2
Feature: Requests
  An operator turns on Traefik's access log to see the HTTP requests reaching
  their apps: what was asked for, what answered, and how often it failed.

  # Replays Dokploy/dokploy#4749: after an update, the chart above the request list was gone.
  # Broken in v0.29.10; fixed in v0.29.11 (PR #4751).
  # Reloading Traefik restarts it.
  @pending @regression @dokploy-4749 @restart @intent-observability/requests-chart
  Scenario: Jordan turns on request logging and sees requests to probe both in the list and in the chart
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    When Jordan turns on request logging
    And Jordan reloads Traefik
    And "5" requests are sent to "probe.demo.test"
    And Jordan opens "Requests"
    Then Jordan should see the "5" requests to "probe.demo.test" in the request list, newest first
    And Jordan should see those requests counted in the requests chart

  # Reloading Traefik restarts it.
  @pending @restart @intent-observability/requests-status-filter
  Scenario: Jordan filters requests to the ones that failed and sees only the 404 for a missing page
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    And request logging is on
    When a request for "/" and a request for "/no-such-page" are sent to "probe.demo.test"
    And Jordan opens "Requests"
    And Jordan shows only requests with status "404"
    Then Jordan should see the request for "/no-such-page" with status "404"
    And Jordan should not see the request for "/" in the request list

  @pending @intent-observability/requests-member-no-data
  Scenario: Casey opens Requests and sees none of the traffic to Jordan's apps
    Given Casey is signed in as a member without admin rights
    And the app "probe" has the domain "probe.demo.test"
    And request logging is on
    And a request has been sent to "probe.demo.test"
    When Casey opens "Requests"
    Then Casey should not see any request to "probe.demo.test"
