# UI: / and /dashboard/* in a phone-sized window (Sign in, Projects, project environment, service pages, Docker, Overview)
@surface-projects @P2
Feature: Phone and narrow screens
  People check a deploy, read a log or fix a domain from their phone. Each
  journey must finish in a window 375 pixels wide: every control in reach,
  nothing cut off, dialogs usable, and no page scrolling sideways.

  # 375 pixels is a common phone width (iPhone SE).
  @pending @intent-projects/phone-sign-in
  Scenario: Jordan signs in from a phone and lands on Home, with nothing cut off and no sideways scrolling
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan signs out
    And Jordan signs in with their email and password
    Then Jordan should land on Home
    And Jordan should see the latest deployment of "probe" among the recent deployments on Home
    And Jordan should not have had to scroll sideways on any page along the way

  @pending @intent-projects/phone-find-project
  Scenario: Jordan finds "Demo" from a phone and opens "probe", even beside a service with a very long description
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has projects named "Blog", "Blog Admin" and "Analytics"
    And Jordan has given "demo-db" the description "orders-primary:{max_connections:200,shared_buffers:256MB,work_mem:16MB,maintenance_work_mem:128MB}"
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan opens "Projects"
    And Jordan filters the projects by "demo"
    Then Jordan should see only "Demo"
    When Jordan opens "Demo"
    Then Jordan should see the project name "Demo" and its environment "production" in full at the top of the page
    And the description of "demo-db" should stay inside its own card
    When Jordan opens "probe"
    Then Jordan should be on the page of "probe"
    And Jordan should not have had to scroll sideways on any page along the way

  @pending @intent-projects/phone-service-page
  Scenario: Jordan opens a service with a long name from a phone, can tell which service it is, and reaches its actions and every tab
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second probe application "customer-notifications-worker" running in "Demo"
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan opens "customer-notifications-worker"
    Then the name "customer-notifications-worker" should be shortened, not overlapped, with at least "customer-notif" readable
    And Jordan should reach the deploy, reload, start and stop actions of "customer-notifications-worker"
    And Jordan should reach each tab of "customer-notifications-worker", from "General" to "Advanced"
    And Jordan should not have to scroll sideways to see the page

  @pending @intent-projects/phone-deploy
  Scenario: Jordan changes a variable and deploys from a phone, reads the deployment log to its end, and the app sees the new value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan sets the variable "GREETING" to "deployed from a phone" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "GREETING" set to "deployed from a phone"
    When Jordan opens the latest deployment of "probe"
    Then Jordan should read the deployment log of "probe" through to its last line
    And Jordan should not have had to scroll sideways on any page along the way

  # The probe writes a requested line to its output, so the scenario decides what the log holds.
  @pending @intent-projects/phone-logs
  Scenario: Jordan watches probe's logs on a phone, and a long new line shows up whole without widening the page
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan opens the "Logs" tab of "probe"
    And the app "probe" logs the line "checkout failed for order A-1002: card declined by the issuer after 3 retries, customer notified"
    Then Jordan should see "checkout failed for order A-1002: card declined by the issuer after 3 retries, customer notified" appear in the logs of "probe" without reloading
    And Jordan should be able to read that whole line inside the log view
    And Jordan should not have to scroll sideways to see the page

  @pending @intent-projects/phone-add-domain
  Scenario: Jordan adds a domain from a phone, the domain dialog fits the screen, and the app answers on the new domain
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan opens the "Domains" tab of "probe"
    And Jordan starts adding a domain to "probe"
    Then the domain dialog should fit the screen, with every field and the way to save it in reach
    When Jordan adds the domain "phone.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "phone.demo.test"

  @pending @intent-projects/phone-page-tabs
  Scenario Outline: Jordan opens "<screen>" on a phone and reaches each of its tabs without the page scrolling sideways
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan is using Dokploy in a window 375 pixels wide
    When Jordan opens "<screen>"
    Then Jordan should reach each of the tabs <tabs>
    And Jordan should not have to scroll sideways to see the page

    Examples:
      | screen   | tabs                                                                              |
      | Docker   | "Containers", "Swarm", "Images", "Volumes", "Networks", "Events" and "Disk Usage" |
      | Overview | "Services", "Backups", "Domains" and "Deployments"                                |
