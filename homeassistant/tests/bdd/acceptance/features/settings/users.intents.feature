# UI: /config/users (Settings > People > Users)
@surface-users @P1
Feature: Users
  Users are the accounts that can log in to my Home Assistant. I add family
  members who can use the dashboards but not change settings, reset a
  forgotten password, and lock out anyone who should no longer get in.

  @intent-users/add-family
  Scenario: Jordan adds a family member who can log in but cannot change settings
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds a user named "Sam Example" who can log in but is not an administrator
    Then Jordan should see the user "Sam Example" in the users list
    When the user "Sam Example" signs in with the new account
    Then the user "Sam Example" should land on the Overview dashboard
    When the user "Sam Example" opens Settings
    Then the user "Sam Example" should be kept out of Settings and returned to their dashboard

  @intent-users/reset-password
  Scenario: Jordan resets someone's password
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a user named "Sam Example" who can log in
    When Jordan sets a new password for the user "Sam Example"
    Then the user "Sam Example" should be able to sign in with the new password
    And the user "Sam Example" should not be able to sign in with the old password

  @intent-users/promote-deactivate
  Scenario: Jordan makes someone an administrator and later deactivates them
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a user named "Sam Example" who can log in but is not an administrator
    When Jordan makes the user "Sam Example" an administrator
    Then the user "Sam Example" should be able to open the settings pages
    When Jordan deactivates the user "Sam Example"
    Then Jordan should see the user "Sam Example" marked as inactive in the users list
    And the user "Sam Example" should not be able to sign in

  # Home Assistant decides "outside the home" from the address a sign-in comes
  # from (homeassistant/util/network.py is_local), and every address the test
  # browser reaches it from is private. The way in from outside is the suite's
  # reverse proxy (ha/compose.yaml outside-proxy): it names a public address
  # as the client, as nginx in front of a home does for a phone on mobile
  # data. Trusting it is a web server setting, which restarts Home Assistant,
  # so this runs in the one-at-a-time pass on the classic `ready` the proxy
  # fronts, and stops trusting it again at the end.
  @intent-users/local-only @restart @sidecar
  Scenario: Jordan lets a user log in only from the home network
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan's Home Assistant is reached from outside the home through a reverse proxy it trusts
    And Jordan has a user named "Sam Example" who can log in
    When Jordan allows the user "Sam Example" to log in only from the home network
    And the user "Sam Example" tries to sign in from outside the home network
    Then the user "Sam Example" should be refused because they are outside the home network
    When the user "Sam Example" signs in from the home network
    Then the user "Sam Example" should land on the Overview dashboard
    And Jordan should still be able to sign in from outside the home network
    When Jordan stops trusting the reverse proxy in front of Home Assistant
