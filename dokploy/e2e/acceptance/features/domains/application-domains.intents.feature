# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=domains (Application: Domains tab)
@surface-domains @P1
Feature: Application domains
  Put the app on a host name and reach it through this server's Traefik. A
  domain counts when the app answers on it, not when its row shows in the list.
  HTTPS and Let's Encrypt need public DNS and are left out.

  @pending @intent-domains/move-between-apps
  Scenario: Jordan moves a domain from one app to another and the host answers with the new app
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second probe application "probe-two" running in "Demo"
    When Jordan deletes the domain "probe.demo.test" from "probe"
    And Jordan adds the domain "probe.demo.test" on port "80" to "probe-two"
    Then the app "probe-two" should answer on "probe.demo.test"

  # The probe serves its pages from "/", so it answers under a path prefix only
  # once the prefix is stripped.
  @pending @intent-domains/path-prefix-strip
  Scenario: Jordan publishes the app under a path prefix and it answers there once the prefix is stripped
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "tools.demo.test" with the path "/probe" on port "80" to "probe"
    Then the app "probe" should not answer on "tools.demo.test" under the path "/probe"
    When Jordan turns on strip path for the domain "tools.demo.test" of "probe"
    Then the app "probe" should answer on "tools.demo.test" under the path "/probe"

  @pending @intent-domains/path-shares-host
  Scenario: Jordan serves two apps under one host, split by path, and each path reaches its own app
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second probe application "probe-two" running in "Demo"
    When Jordan adds the domain "probe.demo.test" with the path "/two" and strip path on port "80" to "probe-two"
    Then the app "probe-two" should answer on "probe.demo.test" under the path "/two"
    And the app "probe" should answer on "probe.demo.test"

  # Replays Dokploy/dokploy#4881: the domain form refused host names without a dot, such as "app-server".
  # Broken in v0.29.12; fixed in v0.29.14 (PR #4972).
  @pending @regression @dokploy-4881 @intent-domains/single-label-host
  Scenario: Jordan gives the app a host name without a dot and reaches the app by that name
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "probe-internal" on port "80" to "probe"
    Then the app "probe" should answer on "probe-internal"

  # Replays Dokploy/dokploy#5279: in the table view the Domains tab reloaded the domains nonstop and the page turned sluggish.
  # Broken in v0.30.5; fixed in v0.30.6 (PR #5379).
  @pending @regression @dokploy-5279 @intent-domains/table-view-settles
  Scenario: Jordan switches the domains to the table view and the page settles once they are listed
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added the domains "a.demo.test", "b.demo.test" and "c.demo.test" to "probe"
    When Jordan opens the "Domains" tab of "probe"
    And Jordan switches the domains to the table view
    Then Jordan should see "a.demo.test", "b.demo.test" and "c.demo.test" in the table
    And the Domains tab should stop fetching the domains once the table is shown
    When Jordan reloads the page
    Then Jordan should still see the domains of "probe" in the table view
