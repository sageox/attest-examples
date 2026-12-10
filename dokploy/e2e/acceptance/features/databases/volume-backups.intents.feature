# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=volume-backups (Application and Compose: Volume Backups tab)
@surface-databases @P2
Feature: Volume backups
  Not all data lives in a database. An owner backs up a named volume of an
  app or a compose service and restores it when a file is lost.

  # Needs MinIO as the S3 destination.
  @pending @sidecar-minio @intent-databases/volume-restore-in-use-refused
  Scenario: Jordan tries to restore a volume while probe still uses it, is told why, and the current files are untouched
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an S3 destination "offsite-backups"
    And the app "probe" has the named volume "probe-data" at "/data" holding "/data/notes.txt" with "first draft"
    And "probe-data" has a volume backup in "offsite-backups" taken now
    When Jordan changes "/data/notes.txt" in "probe" to "second draft"
    And Jordan restores "probe-data" from its latest volume backup in "offsite-backups"
    Then Jordan should be told the volume "probe-data" is in use and was not restored
    And the app "probe" should have the file "/data/notes.txt" containing "second draft"
