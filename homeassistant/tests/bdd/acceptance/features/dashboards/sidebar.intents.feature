# UI: the sidebar on every page
@surface-sidebar @P3
Feature: Sidebar
  The sidebar is my way around Home Assistant. I want it to show every place
  I am allowed to use, arranged the way I like, and for a household member
  without admin rights to show no admin pages.

  # The order and hidden items are kept with Jordan's account. Built-in
  # pages are used because every dashboard made by other scenarios sits
  # between "Map" and "Energy" in the editor, too far apart to drag between.
  # Jordan's sidebar is put back to its defaults at the end.
  @intent-sidebar/reorder-hide
  Scenario: Jordan reorders and hides sidebar items just for themselves
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan's sidebar is in its default order
    And Casey is signed in as a household member without admin rights
    When Jordan moves "Calendar" above "Activity" in the sidebar
    And Jordan hides "Media" from the sidebar
    Then Jordan should see "Calendar" above "Activity" in the sidebar
    And Jordan should not see "Media" in the sidebar
    When Jordan reloads the page
    Then the sidebar item "Calendar" should still be above "Activity" after the reload
    And the sidebar item "Media" should still be hidden after the reload
    And Casey should see "Media" in the sidebar
    When Jordan puts the sidebar back to its defaults
    Then Jordan should see "Media" in the sidebar

  @intent-sidebar/role-visibility
  Scenario: Casey sees every place they may use and no admin pages
    Given Casey is signed in as a household member without admin rights
    Then Casey should see "Overview", "Map", "Activity" and "History" in the sidebar
    But Casey should not see "Settings" or "Developer tools" in the sidebar
    When Casey tries to open the Settings page
    Then Casey should be kept out of Settings and returned to their dashboard
