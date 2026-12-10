# UI: /dashboard/projects (Projects: Export project, Import project)
@surface-server @P2
Feature: Moving projects between instances
  An owner moves a project to another Dokploy by exporting it to a
  passphrase-protected file and importing it there, secrets included.

  # Needs a second Dokploy instance as the import target.
  @pending @intent-server/project-export-import
  Scenario: Jordan exports Demo with a passphrase, imports it into a second Dokploy, and the app there sees the same variable
    Given Jordan is signed in to a Dokploy with a demo project
    And the app "probe" has the variable "GREETING" set to "hello from the export"
    And a second Dokploy has been set up for Jordan
    When Jordan exports the project "Demo" with the passphrase "Harbor-Willow-73"
    And Jordan imports that file into the second Dokploy with the passphrase "Harbor-Willow-73"
    And Jordan deploys "probe" on the second Dokploy and waits until it is running
    Then the app "probe" on the second Dokploy should see "GREETING" set to "hello from the export"

  # Needs a second Dokploy instance as the import target.
  @pending @intent-server/project-import-wrong-passphrase
  Scenario: Jordan imports an exported project with the wrong passphrase, is refused, and nothing is created
    Given Jordan is signed in to a Dokploy with a demo project
    And a second Dokploy has been set up for Jordan
    When Jordan exports the project "Demo" with the passphrase "Harbor-Willow-73"
    And Jordan imports that file into the second Dokploy with the passphrase "Willow-Harbor-37"
    Then Jordan should be told the passphrase is wrong
    And the second Dokploy should have no project named "Demo"
