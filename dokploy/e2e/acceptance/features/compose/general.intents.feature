# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=general (Compose: General tab)
@surface-compose @P1
Feature: Compose source, deploy and lifecycle
  Run a multi-container app from a compose file, as Docker Compose or as a
  Swarm stack, and change it later without leaving stale containers behind.
  The compose files named here are suite files whose services run the probe.

  # Replays Dokploy/dokploy#5230: a compose file kept in a repository subfolder was built from the repository root and ignored its .env.
  # Broken in v0.30.3; fixed in v0.30.4 (PR #5243).
  # Needs the Git server sidecar, holding the suite's repository "demo/compose-in-subfolder".
  @pending @regression @dokploy-5230 @intent-compose/git-subfolder @sidecar-git
  Scenario: Jordan deploys a compose file kept in a repository subfolder and its build context and variables resolve from that folder
    Given Jordan is signed in to a Dokploy with a demo project
    And the Git server has the sample repository "demo/compose-in-subfolder" with its compose file at "deploy/compose.yml"
    When Jordan adds a Compose service "subfolder" to "Demo"
    And Jordan sets "subfolder" to deploy from the Git server repository "demo/compose-in-subfolder", branch "main", compose path "deploy/compose.yml"
    And Jordan sets the variable "GREETING" to "from the environment tab" on "subfolder"
    And Jordan deploys "subfolder" and waits until it is running
    Then the service "web" of "subfolder" should have the file "/www/files/built-from.txt" containing "the deploy folder"
    And the service "web" of "subfolder" should see "GREETING" set to "from the environment tab"

  @pending @intent-compose/persists-restart @restart
  Scenario: Jordan's compose file is unchanged after a reload and a Dokploy restart, and its services keep running
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan reloads the page
    Then the compose file of "shop" should still read exactly as "two-probes.yml"
    When Dokploy restarts
    Then the compose file of "shop" should still read exactly as "two-probes.yml"
    And the services "web" and "worker" of "shop" should be running

  # Replays Dokploy/dokploy#3820: Cmd/Ctrl+F in the compose editor opened nothing, or only the browser's own search.
  # Broken in v0.28.0; fixed in v0.28.5 (PR #3912).
  @pending @regression @dokploy-3820 @intent-compose/editor-search
  Scenario: Jordan searches the compose file from the keyboard and the editor finds the match
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "two-probes.yml"
    When Jordan opens the "General" tab of "shop"
    And Jordan presses the search shortcut in the compose editor and searches for "worker"
    Then Jordan should see the compose editor's own search highlight "worker" in the compose file
