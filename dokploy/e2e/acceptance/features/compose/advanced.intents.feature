# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=advanced (Compose: Advanced tab, Volumes, Import, Fresh Volumes)
@surface-compose @P2
Feature: Compose mounts, volumes and template import
  Give compose services config files written in Dokploy, keep their volume data
  across deploys until it is wiped on purpose, and start a compose from a
  template configuration.

  # Dokploy writes compose file mounts to its files folder beside the compose
  # file; "file-mount-probes.yml" mounts "config/app/settings.yml" from there
  # into "web" at "/www/files/settings.yml".
  @pending @intent-compose/file-mount-nested
  Scenario: Jordan mounts a config file at a nested path and the service sees a file with that content, also after editing it
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "file-mount-probes.yml"
    When Jordan adds a file mount to "shop" at "config/app/settings.yml" with the content "mode: blue"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should have the file "/www/files/settings.yml" containing "mode: blue"
    When Jordan changes the content of the file mount "config/app/settings.yml" of "shop" to "mode: green"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should have the file "/www/files/settings.yml" containing "mode: green"

  # "volume-probe.yml" gives "web" a named volume at "/www/files/data".
  @pending @intent-compose/fresh-volumes
  Scenario: Jordan's compose keeps its volume data across a redeploy, and a deploy with fresh volumes empties it after a typed confirmation
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "notes" in "Demo" running "volume-probe.yml"
    When Jordan writes "kept across deploys" to "/www/files/data/note.txt" from the terminal of the service "web" of "notes"
    And Jordan deploys "notes" and waits until it is running
    Then the service "web" of "notes" should have the file "/www/files/data/note.txt" containing "kept across deploys"
    When Jordan deploys "notes" with fresh volumes, typing its name to confirm
    Then the service "web" of "notes" should not have the file "/www/files/data/note.txt"

  # "probe-template.b64" is a suite template configuration: the probe compose
  # file plus the domain "imported.demo.test" on "web".
  @pending @intent-compose/import-template-config
  Scenario: Jordan imports a template configuration and the compose it fills in answers on its domain once deployed
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds a Compose service "imported" to "Demo"
    And Jordan imports the template configuration "probe-template.b64" into "imported"
    Then Jordan should see the compose file and the domain "imported.demo.test" filled in on "imported"
    When Jordan deploys "imported" and waits until it is running
    Then the service "web" of "imported" should answer on "imported.demo.test"
