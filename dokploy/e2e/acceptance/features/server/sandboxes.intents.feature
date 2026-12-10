# UI: /dashboard/sandboxes (Sandboxes)
@surface-server @P3
Feature: Sandboxes
  A developer or an automation starts a short-lived container to try
  something, runs commands in it, and relies on it cleaning itself up.

  @pending @intent-server/sandbox-console-expires
  Scenario: Jordan starts a Python sandbox with a one-minute timeout, runs a command in its console, and it removes itself afterwards
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates the sandbox "scratch" from the "Python" template with a timeout of "1" minute
    And Jordan runs "python3 -c 'print(6 * 7)'" in the console of "scratch"
    Then Jordan should see "42" in the console of "scratch"
    And "scratch" should be gone from "Sandboxes" within "3" minutes, with no container left on the server
