# UI: /dashboard/project/<id>/environment/<id>/services/<engine>/<id> (Database: General tab)
@surface-databases @P1
Feature: Database general
  A developer creates a database, deploys it and points an app at it with the
  credentials Dokploy shows. Later they open it to the outside, change its
  password, and expect the data to outlive stops and restarts.

  @pending @intent-databases/external-port
  Scenario: Jordan opens demo-db on an external port for a reporting tool, then closes it and the port stops answering
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the external port of "demo-db" to "15432"
    Then a client outside the server should connect to "demo-db" on port "15432" with the external connection URL Dokploy shows
    When Jordan removes the external port of "demo-db"
    Then the server should refuse connections on port "15432"

  # libSQL's General tab offers no password change, so it has no row here.
  @pending @intent-databases/change-password
  Scenario Outline: Jordan changes the <engine> password and only the new one is accepted, even after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a running "<engine>" database named "<name>"
    When Jordan changes the password of "<name>" to "Lantern-Orchard-42"
    Then "<name>" should accept the password "Lantern-Orchard-42" and refuse its previous password
    When Jordan deploys "<name>" and waits until it is running
    Then "<name>" should still accept the password "Lantern-Orchard-42"
    And Jordan should see "Lantern-Orchard-42" as the password in the internal credentials of "<name>"

    Examples:
      | engine     | name           |
      | PostgreSQL | orders-pg      |
      | MySQL      | orders-mysql   |
      | MariaDB    | orders-mariadb |
      | MongoDB    | orders-mongo   |
      | Redis      | orders-redis   |

  @pending @restart @intent-databases/data-survives-restart
  Scenario: Jordan stops and starts demo-db, then Dokploy restarts, and the orders are still there each time
    Given Jordan is signed in to a Dokploy with a demo project
    And "demo-db" holds the orders "A-1001", "A-1002" and "A-1003"
    When Jordan stops "demo-db"
    And Jordan starts "demo-db"
    Then "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"
    When Dokploy restarts
    Then "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"
