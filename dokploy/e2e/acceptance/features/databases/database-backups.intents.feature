# UI: /dashboard/project/<id>/environment/<id>/services/<engine>/<id>?tab=backups (Database: Backups tab)
@surface-databases @P1
Feature: Database backups and restore
  An owner backs up a database to an S3 bucket on a schedule and, on a bad day,
  restores it. A backup only counts when its restore brings the rows back.

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/restore-rows
  Scenario: Jordan deletes orders by mistake, restores demo-db from its backup, and the orders are back
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And "demo-db" holds the orders "A-1001", "A-1002" and "A-1003"
    When Jordan adds a backup of "demo-db" to "offsite-backups"
    And Jordan runs the backup of "demo-db" now
    Then a new backup file of "demo-db" should appear in "offsite-backups"
    When Jordan deletes every order from "demo-db"
    And Jordan restores "demo-db" from its latest backup in "offsite-backups"
    Then "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/restore-rows-other-engines
  Scenario Outline: Jordan restores a <engine> database from its backup and the deleted orders are back
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And Jordan has a "<engine>" database named "<name>" holding the orders "A-1001", "A-1002" and "A-1003"
    When Jordan adds a backup of "<name>" to "offsite-backups"
    And Jordan runs the backup of "<name>" now
    And Jordan deletes every order from "<name>"
    And Jordan restores "<name>" from its latest backup in "offsite-backups"
    Then "<name>" should hold exactly the orders "A-1001", "A-1002" and "A-1003"

    Examples:
      | engine  | name           |
      | MySQL   | orders-mysql   |
      | MariaDB | orders-mariadb |
      | MongoDB | orders-mongo   |
      | libSQL  | orders-libsql  |

  # Needs MinIO as the S3 destination.
  # Large enough that a truncated dump visibly loses rows, small enough to restore in seconds.
  @pending @sidecar-minio @intent-databases/restore-every-row
  Scenario: Jordan backs up a table of 10,000 orders and the restore brings back every one of them
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And "demo-db" holds "10000" generated orders
    When Jordan adds a backup of "demo-db" to "offsite-backups"
    And Jordan runs the backup of "demo-db" now
    And Jordan deletes every order from "demo-db"
    And Jordan restores "demo-db" from its latest backup in "offsite-backups"
    Then "demo-db" should hold the same "10000" orders it held before the backup

  # Needs MinIO as the S3 destination. A one-minute cron keeps the wait short.
  @pending @sidecar-minio @intent-databases/scheduled-backup
  Scenario: Jordan schedules demo-db's backup every minute, files arrive on their own, and switching it off stops them
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    When Jordan adds a backup of "demo-db" to "offsite-backups" on the schedule "* * * * *"
    Then a new backup file of "demo-db" should appear in "offsite-backups" within "2" minutes
    When Jordan switches off the backup of "demo-db"
    Then no new backup file of "demo-db" should appear in "offsite-backups" during the next "2" minutes

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/keep-latest
  Scenario: Jordan keeps the latest 2 backups and after a third run only the 2 newest are left in the bucket
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    When Jordan adds a backup of "demo-db" to "offsite-backups" keeping the latest "2"
    And Jordan runs the backup of "demo-db" now "3" times
    Then "offsite-backups" should hold exactly the "2" newest backup files of "demo-db"

  # Needs MinIO as the S3 destination. Custom file names and downloads arrived in v0.31.0.
  @pending @sidecar-minio @intent-databases/named-backup-download
  Scenario: Jordan names a backup "before-migration", downloads that file, and it holds the orders
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And "demo-db" holds the orders "A-1001" and "A-1002"
    When Jordan adds a backup of "demo-db" to "offsite-backups" with the file name "before-migration"
    And Jordan runs the backup of "demo-db" now
    Then Jordan should see a file starting with "before-migration" in the backup files of "demo-db"
    When Jordan downloads that backup file
    Then the downloaded backup should contain the orders "A-1001" and "A-1002"

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/restore-into-new-database
  Scenario: Jordan restores yesterday's backup into a separate database to compare, and the live one is left alone
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And "demo-db" holds the orders "A-1001" and "A-1002"
    And "demo-db" has a backup in "offsite-backups" taken now
    When Jordan adds the order "A-1003" to "demo-db"
    And Jordan restores the latest backup of "demo-db" into the database "orders_before"
    Then the database "orders_before" in "demo-db" should hold exactly the orders "A-1001" and "A-1002"
    And "demo-db" should hold exactly the orders "A-1001", "A-1002" and "A-1003"
