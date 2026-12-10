# UI: /dashboard/projects (Projects)
@surface-projects @P1
Feature: Projects
  Projects group the services that belong together. People create, find,
  rename and delete them, and deleting one leaves nothing running behind.

  @pending @restart @intent-projects/project-create
  Scenario: Jordan creates a project with a description, it opens on a production environment, and it is still there after Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates a project named "Client Portal" described as "Portal for the client team"
    Then Jordan should see "Client Portal" on the "Projects" page, described as "Portal for the client team"
    And the project "Client Portal" should open on its "production" environment, with no services yet
    When Dokploy restarts
    And Jordan opens "Projects"
    Then Jordan should see "Client Portal" on the "Projects" page, described as "Portal for the client team"

  @pending @intent-projects/project-rename
  Scenario: Jordan renames "Demo" and its app keeps answering under the renamed project
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan renames the project "Demo" to "Storefront"
    And Jordan reloads the page
    Then Jordan should see "Storefront" on the "Projects" page and no project named "Demo"
    And the app "probe" should answer on "probe.demo.test"

  @pending @intent-projects/delete-cleans-up
  Scenario: Jordan deletes the demo's services and then the project, and nothing of it is left answering or running
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan deletes the services "probe" and "demo-db" from "Demo", along with their volumes
    And Jordan deletes the project "Demo"
    And Jordan reloads the page
    Then Jordan should not see "Demo" on the "Projects" page
    And the app "probe" should no longer answer on "probe.demo.test"
    And nothing should be left running on the server for "probe" or "demo-db"

  @pending @intent-projects/find-and-sort
  Scenario: Jordan narrows the project list by name and sorts it, and finds the one they want
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has projects named "Blog", "Blog Admin" and "Analytics"
    When Jordan opens "Projects"
    And Jordan filters the projects by "blog"
    Then Jordan should see only "Blog" and "Blog Admin"
    When Jordan clears the filter and sorts the projects by "Name (Z-A)"
    Then Jordan should see the projects in the order "Demo", "Blog Admin", "Blog", "Analytics"

  # Replays Dokploy/dokploy#4523: on a wide screen the project cards spread far apart instead of sitting in a grid.
  # Broken in v0.29.6; fixed in v0.29.9 (PR #4731).
  @pending @regression @dokploy-4523 @intent-projects/cards-wide-screen
  Scenario: Jordan opens Projects on a wide screen and the project cards sit side by side in a tidy grid
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has projects named "Alpha", "Beta" and "Gamma"
    When Jordan opens "Projects" in a window 2560 pixels wide
    Then the four project cards should sit side by side in one row, evenly sized, with the same narrow gap between each

  @pending @intent-projects/project-member-refused
  Scenario: Casey, without "Create Projects" or "Delete Projects", can neither create nor delete a project, even by asking the server directly
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan gives Casey access to the project "Demo" and its services, without "Create Projects" or "Delete Projects"
    And Casey signs in from their own browser
    And Casey opens "Projects"
    Then Casey should not be offered a way to create a project, or to delete "Demo"
    When Casey asks Dokploy's server directly to create a project named "Side Project"
    Then Casey should be refused
    When Casey asks Dokploy's server directly to delete the project "Demo"
    Then Casey should be refused
    And Jordan should see "Demo" on the "Projects" page and no project named "Side Project"
    And the app "probe" should answer on "probe.demo.test"
