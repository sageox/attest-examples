# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=environment (Compose: Environment tab)
@surface-compose @P1
Feature: Compose environment
  Set variables once and have the compose file and its containers read them
  exactly as written, as Docker Compose and as a Swarm stack. Dokploy writes them
  to a .env beside the compose file; the check is the value inside the container.
  "env-file-probes.yml" reads that .env into each service; "interpolated-probes.yml"
  uses ${GREETING} in the file itself.

  @pending @intent-compose/env-project-reference
  Scenario: Jordan points a compose variable at a project variable and the service reads the project's value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has set the project variable "API_BASE" to "http://api.demo.test" on "Demo"
    And Jordan has a Compose service "shop" in "Demo" running "env-file-probes.yml"
    When Jordan sets the variable "API_URL" to "${{project.API_BASE}}" on "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "API_URL" set to "http://api.demo.test"
