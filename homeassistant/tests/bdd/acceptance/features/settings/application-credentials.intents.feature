# UI: /config/application_credentials (Settings > Application credentials)
@surface-application-credentials @P3
Feature: Application credentials
  Some cloud services only let Home Assistant in through an app I register with
  them myself. I store that app's credentials here, so setting up the service
  uses my own app, and I remove them when I stop using it.

  # Finishing the cloud sign-in needs the real service, so only the Home Assistant side is provable offline.
  # The setup stops at Spotify's own sign-in, whose link shows which app it uses.
  @intent-application-credentials/add @container-partial
  Scenario: Jordan adds the credentials of an OAuth app for a cloud service
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds application credentials named "Home music app" for the service "Spotify"
    Then Jordan should see the credentials "Home music app" in the application credentials list
    When Jordan starts setting up the integration "Spotify" with application credentials
    Then Jordan should be able to choose the credentials "Home music app"

  @intent-application-credentials/remove @container-partial
  Scenario: Jordan removes credentials that are no longer used
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has application credentials named "Home music app" for the service "Spotify" that no integration uses
    When Jordan removes the application credentials "Home music app"
    Then Jordan should not see the credentials "Home music app" in the application credentials list
    And Jordan should not be offered the application credentials "Home music app" when starting to set up the integration "Spotify"
