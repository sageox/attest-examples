# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=advanced (Application: Advanced tab, Volumes)
@surface-applications @P2
Feature: Application volumes and file mounts
  Keep data across deploys and give the app config files written in Dokploy.
  Mounts apply on the next deploy, and the check is what the container sees.

  @pending @intent-applications/volume-survives-redeploy
  Scenario: Jordan stores a file in a volume and it is still there after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added the volume "probe-data" mounted at "/www/files/data" to "probe" and deployed it
    When Jordan writes "kept across deploys" to "/www/files/data/note.txt" from the terminal of "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should have the file "/www/files/data/note.txt" containing "kept across deploys"

  @pending @intent-applications/file-mount
  Scenario: Jordan writes a config file in Dokploy and the container sees it at the mount path
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds a file mount to "probe" at "/www/files/app.conf" with the content "feature_flags=beta"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should have the file "/www/files/app.conf" containing "feature_flags=beta"

  @pending @intent-applications/file-mount-edit
  Scenario: Jordan edits a mounted config file and the redeployed app reads the new content
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added a file mount to "probe" at "/www/files/app.conf" with the content "feature_flags=beta" and deployed it
    When Jordan changes the content of the file mount "/www/files/app.conf" of "probe" to "feature_flags=stable"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should have the file "/www/files/app.conf" containing "feature_flags=stable"

  @pending @intent-applications/mount-removed
  Scenario: Jordan removes a file mount and the redeployed app no longer has the file
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added a file mount to "probe" at "/www/files/app.conf" with the content "feature_flags=beta" and deployed it
    When Jordan removes the file mount "/www/files/app.conf" from "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should not have the file "/www/files/app.conf"
