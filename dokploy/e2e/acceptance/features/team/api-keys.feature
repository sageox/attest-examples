# UI: /dashboard/settings/profile (Profile: API/CLI Keys)
@surface-team @P1
Feature: API keys
  Scripts and CI reach Dokploy with an API key instead of a password. A new key
  works at once, sees only what its owner may see, and stops working the moment
  it is deleted.

  # Replays Dokploy/dokploy#4024: generating a new API key failed after upgrading.
  # Broken in v0.28.7; fixed in v0.28.8 (PR #4028).
  @regression @dokploy-4024 @intent-team/api-key-create
  Scenario: Jordan generates an API key and uses it to list the projects, which include "Demo"
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan generates an API key named "ci-deploy" expiring in "90 days"
    Then Jordan should be shown the new key once, to copy
    And Jordan should see "ci-deploy" among the API/CLI keys, with its expiry
    When Jordan asks Dokploy's server for the projects using the "ci-deploy" key
    Then the answer should include the project "Demo"

  @intent-team/api-key-delete
  Scenario: Jordan deletes an API key and a script using it is refused from then on
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan generates an API key named "old-script" expiring in "Never"
    And Jordan asks Dokploy's server for the projects using the "old-script" key
    Then the answer should include the project "Demo"
    When Jordan deletes the API key "old-script"
    And Jordan asks Dokploy's server for the projects using the "old-script" key
    Then Jordan should be refused
    And Jordan should no longer see "old-script" among the API/CLI keys after a reload
