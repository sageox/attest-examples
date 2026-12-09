Feature: Scenes
  A scene remembers how things are set, so the owner can bring that back
  with one action later.

  Scenario: An owner saves how a light looks as a scene and brings it back later
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned on the "Ceiling Lights"
    When Jordan saves how the "Ceiling Lights" looks right now as a scene named "Reading"
    And Jordan turns off the "Ceiling Lights"
    And Jordan activates the scene
    Then Jordan should see the "Ceiling Lights" is on
