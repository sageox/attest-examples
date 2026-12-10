# UI: /dashboard/settings/profile (Profile)
@surface-onboarding @P2
Feature: Profile
  Everyone keeps their own name, email and password up to date, and a password
  change really retires the old password.

  @pending @intent-onboarding/profile-details
  Scenario: Jordan changes their name and email, sees the new name in the account menu, and signs in with the new email
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan changes their name to "Jordan Rivers" and their email to "jordan.rivers@example.test"
    And Jordan reloads the page
    Then the account menu should show "Jordan Rivers" and "jordan.rivers@example.test"
    When Jordan signs out
    And Jordan signs in with the email "jordan.rivers@example.test" and their password
    Then Jordan should land on Home

  @pending @intent-onboarding/profile-password
  Scenario: Jordan changes their password, which needs the current one, and afterwards only the new one gets in
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan tries to change their password to "Fresh-Start-2026!", giving a wrong current password
    Then Jordan should see the password change refused
    When Jordan changes their password to "Fresh-Start-2026!", giving the current one
    And Jordan signs out
    And Jordan tries to sign in with their email and the old password
    Then Jordan should be refused and stay on the sign-in page
    When Jordan signs in with their email and the password "Fresh-Start-2026!"
    Then Jordan should land on Home
