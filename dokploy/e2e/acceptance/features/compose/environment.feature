# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id>?tab=environment (Compose: Environment tab)
@surface-compose @P1
Feature: Compose environment
  Set variables once and have the compose file and its containers read them
  exactly as written, as Docker Compose and as a Swarm stack. Dokploy writes them
  to a .env beside the compose file; the check is the value inside the container.
  "env-file-probes.yml" reads that .env into each service; "interpolated-probes.yml"
  uses ${GREETING} in the file itself.

  @intent-compose/env-round-trip
  Scenario: Jordan sets a variable on a compose and the service reads it inside its container
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "env-file-probes.yml"
    When Jordan sets the variable "GREETING" to "hello from compose" on "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "GREETING" set to "hello from compose"
    When Jordan reloads the page
    Then Jordan should see "GREETING" set to "hello from compose" in the environment of "shop"

  # Replays Dokploy/dokploy#5110: in a stack, every variable reached the container wrapped in literal double quotes.
  # Broken in v0.30.0; fixed in v0.30.2 (PR #5125).
  @regression @dokploy-5110 @intent-compose/env-round-trip-stack
  Scenario: Jordan deploys the compose as a stack and the service reads each value without added quotes
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop-stack" of type "Stack" in "Demo" running "env-file-probes.yml"
    When Jordan sets the variable "GREETING" to "hello from the stack" on "shop-stack"
    And Jordan deploys "shop-stack" and waits until it is running
    Then the service "web" of "shop-stack" should see "GREETING" set to "hello from the stack"

  # Replays Dokploy/dokploy#5151: a ${BASE_URL} reference inside another variable stayed literal instead of resolving.
  # Broken in v0.30.2; fixed in v0.30.3 (PR #5197).
  @regression @dokploy-5151 @intent-compose/env-self-reference
  Scenario: Jordan builds one variable from another and the service reads the resolved value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "env-file-probes.yml"
    When Jordan sets the variable "BASE_URL" to "http://api.demo.test" on "shop"
    And Jordan sets the variable "HEALTH_URL" to "${BASE_URL}/health" on "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "HEALTH_URL" set to "http://api.demo.test/health"

  @intent-compose/interpolate-compose-file
  Scenario: Jordan uses a variable inside the compose file and the deployed service gets its value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "interpolated-probes.yml"
    When Jordan sets the variable "GREETING" to "interpolated by compose" on "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "GREETING" set to "interpolated by compose"

  # A stack does not read the .env for ${...} in the file; Dokploy passes the
  # variables to the deploy command instead, which is a separate path to check.
  @intent-compose/interpolate-stack-file
  Scenario: Jordan uses a variable inside a stack's compose file and the deployed service gets its value
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop-stack" of type "Stack" in "Demo" running "interpolated-probes.yml"
    When Jordan sets the variable "GREETING" to "interpolated by the stack" on "shop-stack"
    And Jordan deploys "shop-stack" and waits until it is running
    Then the service "web" of "shop-stack" should see "GREETING" set to "interpolated by the stack"

  # Compose treats "$" in a .env value as the start of a reference, so Dokploy
  # has to escape it; a password must still arrive exactly as typed.
  @intent-compose/env-special-characters
  Scenario: Jordan's password with "$" and "#" reaches the service exactly as typed
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a Compose service "shop" in "Demo" running "env-file-probes.yml"
    When Jordan sets the variable "DB_PASSWORD" to "pa$word#42" on "shop"
    And Jordan deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "DB_PASSWORD" set to "pa$word#42"
