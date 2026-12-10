# UI: /dashboard/settings/destinations (S3 Destinations)
@surface-databases @P2
Feature: S3 destinations
  An owner tells Dokploy where backups go: an S3-compatible bucket. They want
  a wrong key caught when they add it, not on the night the backup runs.

  # Needs MinIO as the S3-compatible bucket.
  @pending @sidecar-minio @intent-databases/s3-destination-works
  Scenario: Jordan adds the test bucket as a destination, the connection test passes, and backups can use it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an S3 destination "offsite-backups" for the test bucket
    And Jordan tests the connection of "offsite-backups"
    Then Jordan should be told the connection to "offsite-backups" works
    And "offsite-backups" should be offered as a destination for the backups of "demo-db"

  # Needs MinIO as the S3-compatible bucket.
  @pending @sidecar-minio @intent-databases/s3-destination-wrong-key
  Scenario: Jordan tests a destination with the wrong secret key and is told why it failed
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan tests an S3 destination for the test bucket with the secret key "not-the-secret"
    Then Jordan should be told the connection failed, with the reason the bucket gave
