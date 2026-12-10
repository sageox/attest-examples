# UI: /dashboard/home (Home: getting-started guide)
@surface-onboarding @P1
Feature: Getting started guide
  A new owner lands on a short guide instead of an empty dashboard. It takes
  them from a first project to an app that answers on a link, and it stays out
  of the way once skipped.

  # The quick start pulls the public nginx image, so the instance needs
  # outbound internet.
  @pending @intent-onboarding/guide-first-app
  Scenario: Morgan follows the guide from setup to a first project and an nginx app that answers on the link the guide shows
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    Then Morgan should be welcomed on Home by the getting-started guide, at the step "Welcome"
    When Morgan moves on to "New project" in the guide
    And Morgan creates the first project "First Steps" from the guide
    And Morgan picks the nginx quick start in the guide and waits until the guide says the app is live
    Then the app the guide deployed should answer on the link the guide shows
    And Morgan should see "First Steps" on the "Projects" page

  # Skipping is recorded on the server, so the second sign-in comes from a
  # browser that never saw the guide.
  @pending @intent-onboarding/guide-skip
  Scenario: Morgan skips the guide and it stays gone after a reload and a sign-in from another browser
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    And Morgan skips the getting-started guide
    Then Morgan should see Home without the getting-started guide
    When Morgan reloads the page
    Then Morgan should see Home without the getting-started guide
    When Morgan signs in from another browser with the email and password from setup
    Then Morgan should see Home without the getting-started guide
