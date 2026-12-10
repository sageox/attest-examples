# UI: /dashboard/projects (Sidebar: organization switcher)
@surface-server @P2
Feature: Organizations
  An owner runs several teams or clients on one Dokploy and keeps each in its
  own organization, with nothing leaking between them.

  @pending @intent-server/organization-isolation
  Scenario: Jordan creates a second organization and its projects stay out of the first, and the first's out of it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates the organization "Client B"
    And Jordan switches to "Client B" and creates the project "Client B Site"
    Then Jordan should see "Client B Site" and not "Demo" in "Projects"
    When Jordan switches back to the first organization
    Then Jordan should see "Demo" and not "Client B Site" in "Projects"

  @pending @intent-server/organization-member-refused
  Scenario: Casey tries to create an organization, is refused, and no new organization exists
    Given Casey is signed in as a member without admin rights
    When Casey tries to create the organization "Side Project"
    Then Casey should be refused creating "Side Project"
    And no organization named "Side Project" should exist on the Dokploy
