# UI: /dashboard/project/<id>/environment/<id>/services/<engine>/<id> (Database: General tab)
@surface-databases @P1
Feature: Database general
  A developer creates a database, deploys it and points an app at it with the
  credentials Dokploy shows.

  # The app is a compose service beside the database, running the engine's own
  # client (libSQL: curl over its HTTP API) with the URL copied from the page.
  # An Examples row reaches a step only through a capture of the same name,
  # so the columns are named {engine} and {service}.
  @intent-databases/create-and-connect
  Scenario Outline: Jordan creates a <engine> database and an app in the same environment stores and reads back a value in it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates a "<engine>" database named "<service>" in "production"
    And Jordan deploys "<service>" and waits until it is running
    Then an app in "production" should store "order A-1001" in "<service>" and read it back using the internal connection URL Dokploy shows

    Examples:
      | engine     | service        |
      | PostgreSQL | orders-pg      |
      | MySQL      | orders-mysql   |
      | MariaDB    | orders-mariadb |
      | MongoDB    | orders-mongo   |
      | Redis      | orders-redis   |
      | libSQL     | orders-libsql  |
