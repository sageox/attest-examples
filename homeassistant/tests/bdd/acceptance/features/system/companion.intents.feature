# UI: #external-app-configuration (Settings > Companion app, only inside the iOS or Android Companion app)
@surface-companion @P3
Feature: Companion app
  The Companion app is Home Assistant on a phone. Inside it, the owner can
  change the app's own settings, and anyone in the household should find it
  comfortable to move between dashboards.

  # Not runnable here: "Companion app" in Settings opens the phone app's own native settings
  # screen (the frontend only appears inside the app's web view). Registering a phone through
  # HA's mobile_app API adds a device, not those screens.
  @pending @intent-companion/configure @container-no
  Scenario: Jordan changes Companion app settings from inside Home Assistant
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan is using the Home Assistant Companion app on their phone
    When Jordan opens the Companion app settings from Settings
    And Jordan changes one of the Companion app settings
    Then Jordan should see the Companion app setting changed
    When Jordan reloads the page
    Then the Companion app setting should still be changed after the reload

  # Not runnable here: the back gesture and the app's sidebar are the phone app's own native
  # navigation around the web view; a browser, even one registered as a phone through HA's
  # mobile_app API, has neither.
  @pending @intent-companion/app-navigation @container-no
  Scenario: Casey gets around their dashboards comfortably in the phone app
    Given Casey is signed in as a household member without admin rights
    And Casey is using the Home Assistant Companion app on their phone
    When Casey opens a dashboard in the app
    And Casey moves between the views of the dashboard
    Then Casey should see each view of the dashboard
    When Casey uses the back gesture
    Then Casey should return to the previous view
    When Casey opens the sidebar
    Then Casey should see the sidebar with the dashboards available to them
