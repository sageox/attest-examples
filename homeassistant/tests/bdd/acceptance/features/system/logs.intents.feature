# UI: /config/logs (Settings > System > Logs)
@surface-logs @P2
Feature: Logs
  When something misbehaves, the owner opens the logs to find the error and
  read all of it. They also want to hand the full log to someone else, or
  clear it to start fresh.

  @intent-logs/find-error
  Scenario: Jordan finds an error in the logs and reads it in full
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant has logged an error mentioning "porch sensor offline"
    When Jordan opens the logs
    And Jordan searches the logs for "porch sensor offline"
    And Jordan opens the log entry
    Then Jordan should see the error "porch sensor offline" in the logs
    And Jordan should be able to read the full error, not a cut-off line

  # The error is logged with a per-run tag so this run finds its own entry.
  # Clear empties the system log for everyone on the shared instance.
  @intent-logs/download-clear
  Scenario: Jordan downloads the full log and clears it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant has logged an error mentioning "porch sensor offline"
    When Jordan downloads the full log
    Then Jordan should have a log file that mentions "porch sensor offline"
    When Jordan clears the logs
    Then Jordan should not see the error "porch sensor offline" in the logs
