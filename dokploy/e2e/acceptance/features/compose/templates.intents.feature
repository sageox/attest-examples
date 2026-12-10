# UI: /dashboard/project/<id>/environment/<id> (Project environment: Create Service, Template)
@surface-compose @P2
Feature: Create a compose from a template
  Deploy a ready-made open-source app from Dokploy's template catalog and open
  it on the domain the template generates.

  # Needs outbound internet: the catalog loads from templates.dokploy.com and the template's images come from public registries.
  @pending @intent-compose/template-deploy
  Scenario: Jordan deploys PocketBase from the template catalog and it answers on its generated domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan searches the template catalog for "PocketBase" and creates it in "Demo"
    And Jordan deploys "pocketbase" and waits until it is running
    Then "pocketbase" should answer on the domain its template generated
