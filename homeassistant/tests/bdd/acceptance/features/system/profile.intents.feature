# UI: /profile/general, /profile/preferences, /profile/localization, /profile/browser, /profile/security (Profile)
@surface-profile @P2
Feature: Profile
  Every household member has a profile for the things that are only theirs:
  name, picture, language, theme, password, two-factor and access tokens.
  None of it needs an administrator.

  # Casey is one shared account: language, theme and date format change on a
  # household account made for this scenario, so no other Casey scenario sees it.
  @intent-profile/preferences
  Scenario: Casey sets their language, theme and date format just for themselves
    Given Casey is signed in to a new household account named "Casey Newman"
    When Casey sets their language to "Français"
    And Casey sets their theme to dark
    And Casey sets their date format to day, month, year
    Then Casey should see Home Assistant in French, in dark mode, with dates as day, month, year
    And the language for the rest of the household should be unchanged
    When Casey reloads the page
    Then the language, theme and date format Casey chose should still apply after the reload

  # The landing dashboard is picked on a household account of its own, too.
  @intent-profile/my-dashboard
  Scenario: Casey picks the dashboard they land on
    Given Jordan is signed in to a Home Assistant with demo devices
    And the household has a dashboard named "Upstairs"
    And Casey is signed in to a new household account named "Casey Newman"
    When Casey picks the dashboard "Upstairs" as the one they land on
    And Casey opens Home Assistant
    Then Casey should land on the dashboard "Upstairs"

  @intent-profile/password
  Scenario: Casey changes their own password
    Given Casey is signed in to a new household account named "Casey Newman"
    When Casey changes their own password
    And Casey signs out
    And Casey signs in with their username and password
    Then Casey should land on the Overview dashboard
    When Casey signs out
    And Casey tries to sign in with the old password
    Then Casey should be refused and stay on the sign-in page

  @intent-profile/two-factor
  Scenario: Casey turns on two-factor authentication
    Given Casey is signed in to a new household account named "Casey Newman"
    When Casey turns on two-factor authentication with an authenticator app
    Then Casey should see two-factor authentication turned on in their profile
    When Casey signs out
    And Casey signs in with their username and password
    Then Casey should be asked for a one-time code

  @intent-profile/tokens
  Scenario: Casey creates a long-lived access token for a script and revokes it
    Given Casey is signed in as a household member without admin rights
    When Casey creates a long-lived access token named "Garden script"
    Then Casey should see the access token "Garden script" in their list of tokens
    And a script using that token should be able to reach Home Assistant
    When Casey deletes the access token "Garden script"
    Then a script using that token should be refused

  # Changing a name and picture is done on a household account made for this
  # scenario, so no other Casey scenario sees it. The picture is a synthetic
  # image from tests/bdd/acceptance/fixtures/.
  @intent-profile/edit-own @touted-2026.10
  Scenario: Casey changes their own name and picture without an admin
    Given Casey is signed in to a new household account named "Casey Newman"
    When Casey changes their display name to "Casey Sample"
    And Casey uploads a new profile picture
    Then the sidebar should show the new picture and the name "Casey Sample" right away
    When Casey reloads the page
    Then the name "Casey Sample" should still be shown after the reload
