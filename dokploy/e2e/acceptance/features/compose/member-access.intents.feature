# UI: /dashboard/project/<id>/environment/<id>/services/compose/<id> (Compose page, as a member)
@surface-compose @P1
Feature: What a member may do with a compose
  A member given a compose can set its variables and deploy it. Editing the
  compose file, wiping its volumes and looking into composes they were not
  given stay out of reach, even by asking the server directly.

  @pending @intent-compose/member-variables-not-file
  Scenario: Casey sets a variable on shop and deploys it, but is refused replacing its compose file, which stays as it was
    Given Casey is signed in as a member without admin rights
    And Jordan has a Compose service "shop" in "Demo" running "env-file-probes.yml"
    And Casey has been given access to "shop" only
    When Casey sets the variable "GREETING" to "set by Casey" on "shop"
    And Casey deploys "shop" and waits until it is running
    Then the service "web" of "shop" should see "GREETING" set to "set by Casey"
    And Casey should not be offered a way to save changes to the compose file of "shop"
    When Casey asks Dokploy's server directly to replace the compose file of "shop" with "web-and-cache.yml"
    Then Casey should be refused
    And the compose file of "shop" should still read exactly as "env-file-probes.yml"
