# UI: /dashboard/settings/profile (Profile: API/CLI Keys)
@surface-team @P1
Feature: API keys
  Scripts and CI reach Dokploy with an API key instead of a password. A new key
  works at once, sees only what its owner may see, and stops working the moment
  it is deleted.

  @pending @intent-team/api-key-member
  Scenario: Casey can generate an API key only once Jordan turns on "Access to API/CLI", and the key sees only Casey's projects
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second project named "Internal Tools"
    When Jordan gives Casey access to the project "Demo" and its services, and to nothing else
    And Casey signs in from their own browser
    And Casey opens "Profile"
    Then Casey should not find a way to generate an API key
    When Jordan turns on "Access to API/CLI" for Casey
    And Casey reloads the page
    And Casey generates an API key named "casey-cli" expiring in "7 days"
    And Casey asks Dokploy's server for the projects using the "casey-cli" key
    Then the answer should include "Demo" but not "Internal Tools"
