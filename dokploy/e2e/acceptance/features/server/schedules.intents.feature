# UI: /dashboard/schedules (Schedules)
@surface-server @P2
Feature: Host schedules
  An operator runs a maintenance script on the Dokploy host on a cron. They
  want proof in its log that it ran, and that switching it off stops it.

  # A one-minute cron keeps the wait short.
  @pending @intent-server/schedule-runs
  Scenario: Jordan schedules a script on the Dokploy host every minute and its log shows each run
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan schedules the script "echo disk check done" on the Dokploy host as "disk-check" every minute
    And Jordan runs "disk-check" now
    Then Jordan should see "disk check done" in the log of the latest run of "disk-check"
    And Jordan should see "2" more successful runs of "disk-check" within "3" minutes

  # A one-minute cron keeps the wait short.
  @pending @intent-server/schedule-switched-off
  Scenario: Jordan switches a schedule off, it stops running, and it is still off after a reload
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the schedule "disk-check" on the Dokploy host running every minute
    When Jordan switches off "disk-check"
    Then "disk-check" should not run again during the next "2" minutes
    When Jordan reloads the page
    Then Jordan should see "disk-check" switched off

  @pending @intent-server/schedule-member-refused
  Scenario: Casey opens host schedules and is kept out
    Given Casey is signed in as a member without admin rights
    When Casey opens "Schedules"
    Then Casey should be kept out of "Schedules"
