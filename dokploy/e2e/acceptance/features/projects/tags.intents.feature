# UI: /dashboard/settings/tags (Tags)
@surface-projects @P3
Feature: Project tags
  Colored tags group projects by client or team, so a long project list can be
  narrowed to the ones that matter right now.

  @pending @intent-projects/tag-and-filter
  Scenario: Jordan tags two projects "client-a" and narrows the project list to them
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has projects named "Shop" and "Shop Admin"
    When Jordan creates a tag named "client-a" with a color of its own
    And Jordan tags the projects "Shop" and "Shop Admin" with "client-a"
    And Jordan filters the projects by the tag "client-a"
    Then Jordan should see only "Shop" and "Shop Admin" on the "Projects" page
    When Jordan reloads the page
    Then the projects "Shop" and "Shop Admin" should still carry the tag "client-a", and "Demo" none

  @pending @intent-projects/tag-rename-delete
  Scenario: Jordan renames a tag and the tagged project shows the new name, then deletes it and it leaves the project and the filter
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the project "Demo" tagged "client-a"
    When Jordan renames the tag "client-a" to "acme"
    Then the project "Demo" should carry the tag "acme" on the "Projects" page
    When Jordan deletes the tag "acme"
    Then the project "Demo" should carry no tags
    And the tag filter on the "Projects" page should no longer offer "acme"
    And Jordan should still see "Demo" on the "Projects" page
