Feature: Household members
  An owner gives the people they live with their own sign-in. A member uses the
  home and looks after their own profile, but cannot change how the home is set up.

  Scenario: A household member signs in and uses the home, but cannot open Settings
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds "Casey Example" as a household member who can sign in
    And Jordan signs out
    And the new person signs in with their own account
    Then the new person should be greeted by name, with no way into Settings

  # The profile page got its own Edit profile in 2026.10.
  Scenario: A household member changes their own name without asking an administrator
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds "Sam Example" as a household member who can sign in
    And Jordan signs out
    And the new person signs in with their own account
    And the new person changes their own name to "Sam Sample"
    Then the new person should see their new name on their profile and in the sidebar
