# UI: /auth/authorize (Sign in)
@surface-login @P1
Feature: Sign in
  Everyone in the household signs in with a username and password before
  using Home Assistant. Signing in should be simple, should last, and should
  keep strangers out.

  @intent-login/sign-in
  Scenario: Jordan signs in with a username and password
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan signs out
    And Jordan signs in with their username and password
    Then Jordan should land on the Overview dashboard, greeted as "Jordan Example"

  # Restarts take the shared instance offline, so this runs in the
  # one-at-a-time pass (scripts/bdd.mjs).
  @intent-login/stay-signed-in @restart
  Scenario: Jordan stays signed in after a reload and after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan reloads the page
    Then Jordan should still be signed in after the reload
    When Home Assistant restarts
    Then Jordan should still be signed in after the restart
    And Jordan should not be asked to sign in again

  # Turning two-factor on for Jordan, the owner, would ask every other scenario
  # for a code, so a household account made for this scenario signs in instead.
  @intent-login/two-factor
  Scenario: A household member signs in with a one-time code once two-factor is on
    Given Casey is signed in to a new household account named "Casey Newman"
    And Casey has turned on two-factor authentication
    When Casey signs out
    And Casey signs in with their username and password
    Then Casey should be asked for a one-time code
    When Casey enters a wrong one-time code
    Then Casey should be refused and stay on the sign-in page
    When Casey enters the current one-time code from their authenticator app
    Then Casey should land on the Overview dashboard, greeted as "Casey Newman"

  # Home Assistant bans the ADDRESS failed sign-ins come from, not the account,
  # and every browser in this suite reaches it from one address, so a ban shuts
  # out the whole instance and HA has no button to lift it. So the wrong
  # passwords are tried with a household account made for this run, and the
  # owner first prepares the way back: an automation that, 90 seconds after a
  # ban, empties ip_bans.yaml through the Downloader integration and restarts
  # Home Assistant. Everything happens at one browser, as at a shared family
  # computer (a @restart scenario gets one session); the owner turns the
  # lockout off again at the end. Restarts: the one-at-a-time pass.
  @intent-login/refused @restart
  Scenario: A household member is refused with a wrong password and locked out after repeated failures
    Given Casey is signed in to a new household account named "Casey Lockout"
    And the owner has prepared a way to lift a sign-in ban
    And Home Assistant locks out a client after 3 failed sign-in attempts
    When Casey tries to sign in with a wrong password
    Then Casey should be refused and stay on the sign-in page
    When Casey tries to sign in with a wrong password twice more
    And Casey tries to sign in with the correct password
    Then Casey should be refused and stay on the sign-in page
    And Casey should be locked out of Home Assistant from this browser
    When Casey waits for the sign-in ban to be lifted
    And Casey signs in with their username and password
    Then Casey should land on the Overview dashboard, greeted as "Casey Lockout"
    When the owner turns the sign-in lockout off again
    Then Home Assistant should no longer lock anyone out
