# UI: /config/person (Settings > People > People)
@surface-people @P2
Feature: People
  People are the members of my household as Home Assistant sees them. I link
  each person's phone to them so I can tell who is home, give them a face on
  the map, and decide whether they can log in.

  # The phone is simulated: its reports are made with the device_tracker.see
  # action from Settings > Tools > Actions, as a phone integration would send them.
  @restart @intent-people/track
  Scenario: Jordan adds a person and links their phone to see home and away
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a device tracker named "Pixel phone" that reports it is home
    When Jordan creates a person named "Alex Example" tracked by the device tracker "Pixel phone"
    Then Jordan should see the person "Alex Example" in the people list
    And the person "Alex Example" should be home in Home Assistant
    When the device tracker "Pixel phone" reports it has left home
    Then the person "Alex Example" should be away in Home Assistant
    When Home Assistant restarts
    Then the person "Alex Example" should still be tracked by the device tracker "Pixel phone" after the restart

  # The picture is the harness's synthetic fixture image.
  @intent-people/picture
  Scenario: Jordan gives a person a picture
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a person named "Alex Example" who cannot log in yet
    When Jordan gives the person "Alex Example" a picture from the file "harness-test-card.png"
    Then Jordan should see the picture of the person "Alex Example" in the people list
    When Jordan reloads the page
    Then the picture of the person "Alex Example" should still be shown after the reload

  @intent-people/allow-login
  Scenario: Jordan lets a person log in and their user is created
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a person named "Alex Example" who cannot log in yet
    When Jordan lets the person "Alex Example" log in with the username "alex-example"
    Then Jordan should see the user "Alex Example" in the users list
    And the person "Alex Example" should be able to sign in with the username "alex-example"
