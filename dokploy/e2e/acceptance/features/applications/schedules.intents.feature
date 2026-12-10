# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=schedules (Application: Schedules tab)
@surface-applications @P2
Feature: Application schedules
  Run a command inside the app on a cron, such as a nightly report or a
  cleanup. The proof is what the command left inside the app's container,
  and a log for every run.

  # A one-minute cron keeps the wait short. The probe is busybox, which has sh but no bash.
  @pending @intent-applications/schedule-in-app-runs
  Scenario: Jordan schedules a command in the app every minute, it runs inside the app's container, and its log shows each run
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan schedules the command "echo probe heartbeat | tee -a /www/files/heartbeat.txt" with the shell "sh" in "probe" as "heartbeat" every minute
    And Jordan runs "heartbeat" now
    Then the app "probe" should have the file "/www/files/heartbeat.txt" containing "probe heartbeat"
    And Jordan should see "probe heartbeat" in the log of the latest run of "heartbeat"
    And Jordan should see "2" more successful runs of "heartbeat" within "3" minutes
    And the app "probe" should have one line in "/www/files/heartbeat.txt" for each run of "heartbeat"

  # Bash is the form's default shell, and the probe's busybox image has only sh.
  @pending @intent-applications/schedule-in-app-shell
  Scenario: Jordan's schedule fails in an image without bash, the run's log says why, and switching the shell to sh fixes it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan schedules the command "echo report ready | tee -a /www/files/report.txt" with the shell "bash" in "probe" as "nightly-report" every minute
    And Jordan runs "nightly-report" now
    Then Jordan should see the latest run of "nightly-report" marked as failed, with a log saying "bash" was not found
    And the app "probe" should not have the file "/www/files/report.txt"
    When Jordan changes the shell of "nightly-report" to "sh"
    And Jordan runs "nightly-report" now
    Then the app "probe" should have the file "/www/files/report.txt" containing "report ready"

  # A one-minute cron keeps the wait short.
  @pending @intent-applications/schedule-in-app-paused
  Scenario: Jordan switches a schedule off, nothing more runs in the app, and it is still off after a reload
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the schedule "heartbeat" on "probe", running "echo probe heartbeat | tee -a /www/files/heartbeat.txt" with the shell "sh" every minute
    When Jordan switches off "heartbeat"
    Then the app "probe" should get no new line in "/www/files/heartbeat.txt" during the next "2" minutes
    When Jordan reloads the page
    Then Jordan should see "heartbeat" switched off

  # Every deploy replaces the app's container; each run has to find the new one.
  @pending @intent-applications/schedule-in-app-after-redeploy
  Scenario: Jordan redeploys the app with a new value, and the schedule's next run happens in the new container and sees that value
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the variable "GREETING" set to "first release"
    And Jordan has the schedule "greeting-check" on "probe", running "printenv GREETING > /www/files/greeting.txt" with the shell "sh" every minute
    When Jordan sets the variable "GREETING" to "second release" on "probe"
    And Jordan deploys "probe" and waits until it is running
    And Jordan runs "greeting-check" now
    Then the app "probe" should have the file "/www/files/greeting.txt" containing "second release"

  # Dokploy re-arms enabled schedules from its database when it starts.
  @pending @restart @intent-applications/schedule-in-app-after-restart
  Scenario: Jordan's schedule keeps running in the app after Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the schedule "heartbeat" on "probe", running "echo probe heartbeat | tee -a /www/files/heartbeat.txt" with the shell "sh" every minute
    When Dokploy restarts
    Then Jordan should see "2" more successful runs of "heartbeat" within "3" minutes
    And the app "probe" should have one line in "/www/files/heartbeat.txt" for each run of "heartbeat"

  @pending @intent-applications/schedule-in-app-member-scope
  Scenario: Casey schedules a command in the app she was given, and is refused one in an app she was not
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    And Jordan has a second probe application "probe-two" running in "Demo"
    When Casey schedules the command "echo from Casey | tee -a /www/files/casey.txt" with the shell "sh" in "probe" as "casey-touch" every minute
    And Casey runs "casey-touch" now
    Then the app "probe" should have the file "/www/files/casey.txt" containing "from Casey"
    When Casey asks Dokploy's server directly to schedule the command "echo from Casey | tee -a /www/files/casey.txt" in "probe-two"
    Then Casey should be refused
    And the app "probe-two" should not have the file "/www/files/casey.txt"
