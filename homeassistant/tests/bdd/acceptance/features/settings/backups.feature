Feature: Backups
  Before a risky change an owner takes a backup they can recognize later, and
  keeps a copy somewhere else by downloading it.

  Scenario: An owner backs up before a risky change and downloads the backup
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan backs up now, naming the backup "Before the remodel"
    Then Jordan should find the backup listed with its size after a reload, as a manual backup of settings and history
    And Jordan should be able to download the backup as an archive file
