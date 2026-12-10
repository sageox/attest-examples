# UI: /dashboard/settings/users (Users)
@surface-team @P1
Feature: Users
  Owners bring teammates in as members or admins, change their role, and remove
  them. A member cannot do any of that, and an admin cannot touch the owner.

  @pending @intent-team/initial-credentials
  Scenario: Jordan creates a user with an initial password, who can sign in straight away as a member
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Users"
    And Jordan adds "quinn@example.test" as a member with the initial password "Quinn-Start-2026!"
    Then Jordan should see "quinn@example.test" listed as a member on the "Users" page
    When the user "quinn@example.test" signs in from their own browser with the password "Quinn-Start-2026!"
    Then the user "quinn@example.test" should land on Home in Jordan's organization, as a member

  @pending @intent-team/promote-admin
  Scenario: Jordan makes Casey an admin, Casey can then manage the team, and turning Casey back into a member takes that away
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan changes Casey's role to "Admin" on the "Users" page
    And Casey signs in from their own browser
    Then Casey should be able to open "Users" and "Web Server"
    When Jordan changes Casey's role back to "Member"
    And Casey reloads the page
    Then Casey should be kept out of "Users"
    And Casey should be kept out of "Web Server"

  @pending @intent-team/owner-protected
  Scenario: Casey, made an admin, cannot demote the owner or another admin, even by asking the server directly
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan changes Casey's role to "Admin" on the "Users" page
    And Jordan adds "quinn@example.test" as an admin with the initial password "Quinn-Start-2026!"
    And Casey signs in from their own browser
    And Casey opens "Users"
    Then Casey should not be offered a way to change or remove Jordan or "quinn@example.test"
    When Casey asks Dokploy's server directly to make Jordan a member
    Then Casey should be refused
    When Casey asks Dokploy's server directly to make "quinn@example.test" a member
    Then Casey should be refused
    And the "Users" page should still list Jordan as the owner and "quinn@example.test" as an admin

  @pending @intent-team/remove-member
  Scenario: Jordan removes Casey, whose open browser is signed out and who cannot sign in again
    Given Jordan is signed in to a Dokploy with a demo project
    When Casey signs in from their own browser
    And Jordan deletes Casey on the "Users" page
    And Casey reloads the page
    Then Casey should land on the sign-in page
    When Casey tries to sign in with their email and password
    Then Casey should be refused and stay on the sign-in page
    And Jordan should no longer see Casey on the "Users" page

  @pending @intent-team/users-refused-to-member
  Scenario: Casey cannot open Users or invite anyone, even by asking the server directly
    Given Casey is signed in as a member without admin rights
    When Casey opens "Users"
    Then Casey should be kept out of "Users"
    When Casey asks Dokploy's server directly to invite "outsider@example.test" as an admin
    Then Casey should be refused
    And no invitation for "outsider@example.test" should be pending
