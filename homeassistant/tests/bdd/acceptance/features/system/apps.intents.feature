# UI: /config/apps/installed, /config/apps/available, /config/apps/repositories, /config/app/<slug>, /<slug> (Settings > Apps)
@surface-apps @P2
Feature: Apps
  Apps, once called add-ons, are the extra software that runs next to Home
  Assistant. The owner installs them, starts and stops them, opens their own
  screens from the sidebar and keeps them up to date.

  # Every scenario here runs on the Home Assistant OS VM and uses its own app,
  # because they share it. "Example app" lives in "Example apps", the suite's
  # app forge (ha/haos/forge): one repository per run, whose author can
  # publish a new version on cue. The others come from the official store.
  @intent-apps/install @touted-2026.2 @touted-2026.6 @supervised
  Scenario: Jordan finds and installs an app
    Given Jordan is signed in to Home Assistant OS
    And the app "Duck DNS" is not installed yet
    When Jordan opens Apps
    And Jordan finds "Duck DNS" among the available apps
    And Jordan installs "Duck DNS"
    Then Jordan should see "Duck DNS" among the installed apps
    And Jordan should see at a glance which apps are running

  @intent-apps/run-configure @supervised
  Scenario: Jordan starts, configures and stops an app and reads its log
    Given Jordan is signed in to Home Assistant OS
    And Jordan has installed the app "Mosquitto broker"
    When Jordan starts the app "Mosquitto broker"
    Then Jordan should see the app "Mosquitto broker" running
    And Jordan should be able to read the app's log
    When Jordan changes an option of the app "Mosquitto broker" and restarts it
    Then the app "Mosquitto broker" should be running with the changed option
    When Jordan stops the app "Mosquitto broker"
    Then Jordan should see the app "Mosquitto broker" stopped

  @intent-apps/open-ui @supervised
  Scenario: Jordan opens an app's own interface from the sidebar
    Given Jordan is signed in to Home Assistant OS
    And Jordan has installed and started the app "File editor"
    When Jordan shows the app "File editor" in the sidebar
    And Jordan opens the app "File editor" from the sidebar
    Then Jordan should see the app's own interface inside Home Assistant

  @intent-apps/update @supervised
  Scenario: Jordan updates an app with a backup first
    Given Jordan is signed in to Home Assistant OS
    And Jordan has installed the app "Example app"
    And a newer version of the app "Example app" is available
    When Jordan updates the app "Example app", choosing to back up first
    Then Jordan should see a new backup in the backup list
    And Jordan should see the app "Example app" on its newer version

  @intent-apps/repositories @supervised
  Scenario: Jordan adds an app repository
    Given Jordan is signed in to Home Assistant OS
    When Jordan adds the app repository "Example apps"
    Then Jordan should see the repository "Example apps" in the list of app repositories
    And Jordan should find "Example app" among the available apps

  # Known failure (@finding, expected to fail) with File editor 6.3.0 on
  # Supervisor 2026.10.5, Core 2026.11.0, HA OS 18.4: after Stop, the app's
  # state reads "Error", not "Stopped".
  @finding @intent-apps/run-configure @supervised
  Scenario: Jordan stops File editor and sees it stopped
    Given Jordan is signed in to Home Assistant OS
    And Jordan has installed and started the app "File editor"
    When Jordan stops the app "File editor"
    Then Jordan should see the app "File editor" stopped
