# UI: /dashboard/settings/server (Web Server: Backups)
@surface-server @P2
Feature: Dokploy backups
  An owner backs up Dokploy itself so that, if the server dies, a fresh install
  comes back with every project, setting and secret.

  # Needs MinIO and a second Dokploy instance as the restore target.
  @pending @sidecar-minio @intent-server/web-server-restore
  Scenario: Jordan backs up Dokploy with its encryption key, restores it onto a fresh install, and the app there sees its variable
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And the app "probe" has the variable "GREETING" set to "hello from the backup"
    And a second Dokploy has been set up for Jordan
    When Jordan runs a Dokploy backup to "offsite-backups" now, including the encryption key
    And Jordan restores that backup onto the second Dokploy
    Then Jordan should be able to sign in to the second Dokploy with the same email and password
    And the second Dokploy should list the project "Demo" with "probe" and "demo-db"
    When Jordan deploys "probe" on the second Dokploy and waits until it is running
    Then the app "probe" on the second Dokploy should see "GREETING" set to "hello from the backup"

  # Replays Dokploy/dokploy#3971: after an update, each Dokploy backup grew from about 500 KB to about 4 GB.
  # Broken in v0.28.5; fixed in v0.28.7 (PR #4015).
  # Needs MinIO; the archive's contents are only visible in the bucket.
  @pending @regression @dokploy-3971 @sidecar-minio @intent-server/web-server-backup-own-data-only
  Scenario: Jordan backs up Dokploy after a volume backup has run and the archive holds only Dokploy's own data
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And the app "probe" has a volume backup of "probe-data" in "offsite-backups" that has run once
    When Jordan runs a Dokploy backup to "offsite-backups" now
    Then the newest Dokploy backup in "offsite-backups" should not contain the volume backup of "probe-data"
