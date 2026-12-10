# UI: /config/lovelace/resources (Settings > Dashboards > Resources)
@surface-dashboard-resources @P3
Feature: Dashboard resources
  Resources are how a custom card I installed by hand gets loaded into my
  dashboards. I want to add one and see it work, and remove one without
  breaking the dashboards that were using it.

  # "Clock card" is our own small card (ha/config/ready/www/attest-clock-card.js),
  # copied into every set-up instance's www folder the way a person copies a
  # card in by hand. Each run adds its own resource for it and removes it, and
  # the dashboard, again at the end.
  @intent-dashboard-resources/add-resource
  Scenario: Jordan loads a custom card installed by hand
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has installed the custom card "Clock card" by hand in the local files
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan adds the resource "Clock card" from the local files
    Then Jordan should see the resource "Clock card" in the list of resources
    When Jordan adds the custom card "Clock card" to the dashboard "Home panel"
    Then Jordan should see the custom card "Clock card" working on the dashboard "Home panel"
    When Jordan reloads the page
    Then the resource "Clock card" should still be in the list of resources after the reload
    When Jordan deletes the resource "Clock card"
    And Jordan deletes the dashboard "Home panel"

  # The demo's "Kitchen Lights" stand in for any card that does not need the
  # removed resource.
  @intent-dashboard-resources/remove-resource
  Scenario: Jordan removes a resource without breaking their dashboards
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has loaded the resource "Clock card" and a dashboard named "Home panel" with the custom card "Clock card" and a tile card for the light "Kitchen Lights"
    When Jordan deletes the resource "Clock card"
    Then Jordan should not see the resource "Clock card" in the list of resources
    When Jordan opens the dashboard "Home panel"
    Then Jordan should see the tile card for "Kitchen Lights" on the dashboard "Home panel"
    And Jordan should see a message in place of the missing custom card "Clock card"
    When Jordan deletes the dashboard "Home panel"
