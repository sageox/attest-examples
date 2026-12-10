# UI: /dashboard/settings/server (Web Server: Space)
@surface-server @P2
Feature: Docker cleanup
  An operator frees disk on the Dokploy server by clearing unused images,
  containers and build cache, and expects nothing that is in use, or merely
  stopped, to be lost.

  @pending @intent-server/cleanup-keeps-services
  Scenario: Jordan runs Clean all, the unused image is gone, and every app and database keeps working
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the domain "probe.demo.test"
    And "demo-db" holds the orders "A-1001" and "A-1002"
    And the Dokploy server holds the unused image "busybox:1.35"
    When Jordan runs "Clean all" on the Dokploy server
    Then the image "busybox:1.35" should no longer be on the Dokploy server
    And the app "probe" should answer on "probe.demo.test"
    And "demo-db" should hold exactly the orders "A-1001" and "A-1002"
