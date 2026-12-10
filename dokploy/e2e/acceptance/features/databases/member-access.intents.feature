# UI: /dashboard/project/<id>/environment/<id>/services/<engine>/<id> (Database page, as a member)
@surface-databases @P1
Feature: What a member may do with a database
  A member given a database can deploy, stop and start it and read its
  credentials. Changing it, rebuilding it or deleting it stays with the owner,
  and the data must survive every refused attempt.

  @pending @intent-databases/member-run-not-reconfigure
  Scenario: Casey stops and starts demo-db and the orders survive, but changing its password is refused and the old one still works
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "demo-db" only
    And "demo-db" holds the orders "A-1001", "A-1002" and "A-1003"
    When Casey stops "demo-db"
    And Casey starts "demo-db"
    Then "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"
    When Casey changes the password of "demo-db" to "Lantern-Orchard-42"
    Then Casey should see the password change refused
    And "demo-db" should still accept its current password and refuse "Lantern-Orchard-42"

  @pending @intent-databases/member-cannot-delete-database
  Scenario: Casey, without "Delete Services", cannot delete demo-db, even by asking the server directly, and its orders stay
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "demo-db" only
    And "demo-db" holds the orders "A-1001", "A-1002" and "A-1003"
    When Casey opens "demo-db"
    Then Casey should not be offered a way to delete "demo-db"
    When Casey asks Dokploy's server directly to delete "demo-db"
    Then Casey should be refused
    And "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"
