# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=backups (Compose: Backups tab)
@surface-databases @P2
Feature: Compose database backups
  Many apps ship their database inside a compose file. The owner wants that
  database backed up and restored like any other, picked by its service name.

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/compose-backup-restore
  Scenario Outline: Jordan backs up the <engine> service inside a compose app, restores it, and the deleted orders are back
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And Jordan has a compose service "shop" whose <engine> service "db" holds the orders "A-1001" and "A-1002"
    When Jordan adds a backup of the "db" service in "shop" to "offsite-backups"
    And Jordan runs the backup of the "db" service in "shop" now
    And Jordan deletes every order from the "db" service in "shop"
    And Jordan restores the "db" service in "shop" from its latest backup in "offsite-backups"
    Then the "db" service in "shop" should hold exactly the orders "A-1001" and "A-1002"

    Examples:
      | engine     |
      | PostgreSQL |
      | MySQL      |
      | MariaDB    |
      | MongoDB    |
