# UI: /lovelace/<view> and /dashboard-<name>/<view> (using a dashboard)
@surface-dashboard-view @P1
Feature: Using a dashboard
  A dashboard is how the household lives with Home Assistant day to day: tap
  a card to control something, move between views, and see only what is meant
  for me. On a wall tablet it should simply stay up and keep working.

  # "Another device" is Casey's own screen, signed in at the same time.
  @intent-dashboard-view/control-from-cards
  Scenario: Jordan controls devices from cards and sees their state update live
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with a light card for "Ceiling Lights" and a thermostat card for "Hvac"
    And the "Ceiling Lights" are off
    And Casey is signed in as a household member without admin rights
    When Jordan opens the dashboard "Home panel"
    And Jordan turns on the "Ceiling Lights" from its card
    Then the "Ceiling Lights" should be on in Home Assistant
    When Jordan sets the thermostat card "Hvac" to 22 degrees
    Then the "Hvac" should be set to 22 degrees in Home Assistant
    When Casey switches off the light "Ceiling Lights" from the Lights page on their own screen
    Then Jordan should see the "Ceiling Lights" off on its card without reloading the page

  # The subview opens from a button on "Upstairs": subviews have no tab.
  @intent-dashboard-view/navigate-views
  Scenario: Jordan moves between views and subviews on desktop and phone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with the views "Downstairs" and "Upstairs" and a subview "Kitchen details"
    When Jordan opens the view "Upstairs" of the dashboard "Home panel"
    Then Jordan should see the cards of the view "Upstairs"
    When Jordan opens the subview "Kitchen details"
    And Jordan goes back from the subview
    Then Jordan should be on the view "Upstairs" again
    When Jordan looks at Home Assistant on a phone-sized screen
    Then Jordan should still be able to move between the views "Downstairs" and "Upstairs"

  # The demo's "Openable Lock" stands in for the front door: it is the demo
  # lock that can be opened, not just unlocked.
  @intent-dashboard-view/per-user
  Scenario: Casey sees only the cards meant for them or for this moment
    Given Jordan is signed in to a Home Assistant with demo devices
    And the door "Openable Lock" is locked
    And Jordan has a dashboard named "Family" with a card "Casey chores" shown only to Casey, a card "Admin tools" shown only to Jordan and a card "Door alert" shown only while the door "Openable Lock" is open
    And Casey is signed in as a household member without admin rights
    When Casey opens the dashboard "Family"
    Then Casey should see the card "Casey chores" on the shared dashboard
    But Casey should not see the card "Admin tools" on the shared dashboard
    And Casey should not see the card "Door alert" on the shared dashboard
    When Jordan opens the door "Openable Lock"
    Then Casey should see the card "Door alert" on the shared dashboard
    When Jordan locks the door "Openable Lock" again
    Then Casey should not see the card "Door alert" on the shared dashboard

  # Not in Home Assistant 2026.11.0: a person cannot show a dashboard without
  # the sidebar and toolbar. Checked in frontend 20261028.4: kiosk mode
  # (hass.kioskMode, which hides both) is switched on only by the Companion
  # app's external bus (`kiosk_mode/set`) or by an app panel that asks for it;
  # no profile setting, URL parameter or dashboard option reaches it, and
  # "Always hide the sidebar" in the profile keeps the toolbar. Leaving a
  # tablet running for a day is also beyond a container run.
  @pending @not-in-release @container-no @intent-dashboard-view/wall-panel
  Scenario: Jordan runs a dashboard full-screen on a wall tablet
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Hallway panel" with a light card for "Hallway lamp"
    When Jordan opens the dashboard "Hallway panel" full-screen on a wall tablet
    Then Jordan should see the dashboard "Hallway panel" without the sidebar or the toolbar
    When the tablet has been left running for a day
    And Jordan taps the light card "Hallway lamp"
    Then the "Hallway lamp" should be on in Home Assistant
