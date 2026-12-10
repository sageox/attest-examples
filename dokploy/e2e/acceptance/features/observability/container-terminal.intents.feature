# UI: /dashboard/project/<id>/environment/<id>/services/application/<id> (Service: Open Terminal)
@surface-observability @P2
Feature: Container terminal
  A developer opens a shell in a running container from the browser, to check
  what the process really sees or to query the database directly.

  @pending @intent-observability/terminal-app
  Scenario: Jordan opens a terminal into probe and reads the variable set in Dokploy
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the variable "GREETING" set to "hello from the terminal"
    When Jordan opens a terminal into "probe"
    And Jordan runs "printenv GREETING" in the terminal
    Then Jordan should see "hello from the terminal" in the terminal

  @pending @intent-observability/terminal-database
  Scenario: Jordan opens a terminal into demo-db, queries the orders and sees them
    Given Jordan is signed in to a Dokploy with a demo project
    And "demo-db" holds the orders "A-1001" and "A-1002"
    When Jordan opens a terminal into "demo-db"
    And Jordan queries the orders of "demo-db" in the terminal
    Then Jordan should see the orders "A-1001" and "A-1002" in the terminal

  @pending @intent-observability/terminal-member-scope
  Scenario: Casey opens a terminal into the app they were given and is kept out of the database they were not
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    And the app "probe" has the variable "GREETING" set to "hello Casey"
    When Casey opens a terminal into "probe"
    And Casey runs "printenv GREETING" in the terminal
    Then Casey should see "hello Casey" in the terminal
    When Casey opens the "General" tab of "demo-db"
    Then Casey should be kept out of "demo-db"
