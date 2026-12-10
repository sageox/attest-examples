# UI: /config/lovelace/dashboards (Settings > Dashboards)
@surface-dashboards-admin @P1
Feature: Managing dashboards
  As the owner I decide which dashboards exist, which one everyone lands on,
  who sees them in the sidebar, and which built-in ones are turned on.

  # 2026.11 offers "Overview (Legacy)", "Map" and "Webpage" as ready-made
  # dashboards; there is no "Areas" one. The legacy Overview lays out every
  # device of the home, grouped by kind.
  @intent-dashboards-admin/create
  Scenario: Jordan creates a blank dashboard and ones from ready-made templates
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a dashboard named "Wall tablet"
    Then Jordan should see the dashboard "Wall tablet" in the list of dashboards
    When Jordan creates a dashboard named "Rooms" from the ready-made "Overview (Legacy)" dashboard
    Then Jordan should see the dashboard "Rooms" in the list of dashboards
    And Jordan should see every light of the home on the dashboard "Rooms"
    When Jordan creates a dashboard named "People map" from the ready-made "Map" dashboard
    Then Jordan should see the dashboard "People map" in the list of dashboards
    When Jordan reloads the page
    Then the dashboard "Wall tablet" should still be in the list of dashboards after the reload

  # While "Family" is the default, every sign-in in the suite opens on it. So
  # the scenario runs alone in the restart pass (the restart also checks the
  # choice is kept), which holds one browser at a time: the household member
  # (Casey's account, no admin rights) signs in on Jordan's browser, as on a
  # shared tablet. Casey's own choice and the Overview are put back before
  # the scenario ends.
  @intent-dashboards-admin/default @touted-2025.12 @restart
  Scenario: Jordan makes one dashboard the default for everyone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the dashboards "Family" and "My room"
    When Jordan makes the dashboard "Family" the default for everyone
    And Jordan signs out
    And the household member signs in on the same browser
    Then the household member should land on the dashboard "Family" when opening Home Assistant
    When the household member picks the dashboard "My room" as their own default in their profile
    Then the household member should land on the dashboard "My room" when opening Home Assistant
    When the household member goes back to the household's default dashboard in their profile
    Then the household member should land on the dashboard "Family" when opening Home Assistant
    When the household member signs out
    And Jordan signs back in on the same browser
    Then Jordan should land on the dashboard "Family" when opening Home Assistant
    When Home Assistant restarts
    Then Jordan should land on the dashboard "Family" when opening Home Assistant
    When Jordan makes the dashboard "Overview" the default for everyone
    Then Jordan should land on the dashboard "Overview" when opening Home Assistant

  @intent-dashboards-admin/sidebar-admin
  Scenario: Jordan shows a dashboard in the sidebar for admins only
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Tools"
    And Casey is signed in as a household member without admin rights
    When Jordan shows the dashboard "Tools" in the sidebar for admins only
    Then Jordan should see the dashboard "Tools" in the sidebar
    And Casey should not see the dashboard "Tools" in the sidebar
    When Casey tries to open the dashboard "Tools" from its address
    Then Casey should be kept out of the dashboard "Tools" and returned to their dashboard
    When Jordan shows the dashboard "Tools" in the sidebar for everyone
    Then Casey should see the dashboard "Tools" in the sidebar

  # The sidebar is shared by everyone on the instance, so the scenario puts
  # it back the way it found it.
  @intent-dashboards-admin/built-in @restart
  Scenario: Jordan turns on the built-in dashboards
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan turns on the built-in dashboards "Lights", "Climate", "Security" and "Maintenance"
    Then Jordan should see "Lights", "Climate", "Security" and "Maintenance" in the sidebar
    And Jordan should see the dashboard "Climate" in the list of dashboards
    When Home Assistant restarts
    Then the dashboard "Climate" should still be in the sidebar after the restart
    When Jordan turns the built-in dashboards "Lights", "Climate", "Security" and "Maintenance" back off
    Then Jordan should not see "Lights", "Climate", "Security" or "Maintenance" in the sidebar

  @intent-dashboards-admin/webpage
  Scenario: Jordan adds the router's web page to the sidebar
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds a web page named "Router" at the address "https://router.example.test" to the sidebar
    Then Jordan should see "Router" in the sidebar
    When Jordan opens "Router" from the sidebar
    Then Jordan should see the page "Router" open inside Home Assistant

  @intent-dashboards-admin/delete
  Scenario: Jordan deletes a dashboard no longer in use
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Old wall tablet"
    When Jordan deletes the dashboard "Old wall tablet"
    Then Jordan should not see "Old wall tablet" in the sidebar
    And Jordan should not see the dashboard "Old wall tablet" in the list of dashboards
    When Jordan reloads the page
    Then the dashboard "Old wall tablet" should still be gone after the reload
