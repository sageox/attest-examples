# UI: /config/cloud/* (Settings > Home Assistant Cloud, also called Link)
@surface-cloud @P2
Feature: Home Assistant Cloud
  Home Assistant Cloud, now also called Link, is the paid service that
  reaches a home from anywhere and connects it to Alexa and Google. The
  owner wants an easy start and to know what each feature does.

  # Not runnable here: signing in needs a Home Assistant Cloud account and subscription a person must own.
  @pending @intent-cloud/sign-in @touted-2026.8 @touted-2026.10 @container-no
  Scenario: Jordan signs in to Home Assistant Cloud
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a Home Assistant Cloud account
    When Jordan opens Home Assistant Cloud
    Then Jordan should be guided through signing up or signing in
    When Jordan signs in to Home Assistant Cloud with their account
    Then Jordan should see that Home Assistant Cloud is connected
    When Home Assistant restarts
    Then Home Assistant Cloud should still be connected after the restart

  # Not runnable here: remote access is served by Home Assistant Cloud, which needs an account a person must own.
  @pending @intent-cloud/remote @container-no
  Scenario: Jordan reaches their home from anywhere
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan is signed in to Home Assistant Cloud
    When Jordan turns on remote access
    Then Jordan should see the address where Home Assistant can be reached from outside
    And Jordan should be able to open their home from that address while away from the home network

  # Not runnable here: Alexa and Google Assistant connect through Home Assistant Cloud and accounts a person must own.
  @pending @intent-cloud/voice @container-no
  Scenario: Jordan connects Alexa and Google Assistant through the cloud
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan is signed in to Home Assistant Cloud
    When Jordan turns on Google Assistant in Home Assistant Cloud
    Then Jordan should see Google Assistant connected
    When Jordan turns on Alexa in Home Assistant Cloud
    Then Jordan should see Alexa connected

  # Not runnable here: cloud webhooks are public addresses Home Assistant Cloud hands out to a subscribed account a person must own.
  @pending @intent-cloud/webhooks @container-no
  Scenario: Jordan lets an outside service start an automation through a webhook
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan is signed in to Home Assistant Cloud
    And Jordan has an automation named "Doorbell photo" that starts from a webhook
    When Jordan turns on the cloud webhook for the automation "Doorbell photo"
    Then Jordan should be given a public address for the webhook
    When an outside service calls that address
    Then the automation "Doorbell photo" should run
