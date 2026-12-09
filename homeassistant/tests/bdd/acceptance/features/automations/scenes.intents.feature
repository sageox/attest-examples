# UI: /config/scene/dashboard, /config/scene/edit/<id> (Settings > Automations & scenes > Scenes)
@surface-scenes @P2
Feature: Scenes
  A scene is a snapshot of how I want a room to look: these lights at these
  levels. I set it up once, then bring it back with one tap whenever I want
  that mood.

  # Lights are spread across scenarios so ones running side by side on the
  # shared instance leave each light in a state the others accept. Each
  # scenario sets the states it starts from.
  @intent-scenes/capture
  Scenario: Jordan captures how the lights are set right now as a scene
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Office RGBW Lights" are on at 20% brightness
    And Jordan has turned off the "Living Room RGBWW Lights"
    When Jordan creates a scene named "Movie night" that captures the "Office RGBW Lights" and the "Living Room RGBWW Lights" as they are right now
    And Jordan saves the scene
    Then Jordan should see the scene "Movie night" in the scene list
    And Jordan should see that the scene "Movie night" holds the "Office RGBW Lights" at 20% brightness and the "Living Room RGBWW Lights" off

  @intent-scenes/activate
  Scenario: Jordan activates a scene and gets exactly those states back
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Ceiling Lights" at 20% brightness and the "Entrance Color + White Lights" off
    And the "Ceiling Lights" are on at 100% brightness
    And the "Entrance Color + White Lights" are on at 100% brightness
    When Jordan activates the scene "Movie night"
    Then the "Ceiling Lights" should be at 20% brightness in Home Assistant
    And the "Entrance Color + White Lights" should be off in Home Assistant

  @intent-scenes/kit-create @kit-create
  Scenario: Jordan creates a new scene and finds it in the list
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned off the "Living Room RGBWW Lights"
    When Jordan creates a scene named "Reading nook" with the "Living Room RGBWW Lights" on
    And Jordan saves the scene
    Then Jordan should see the scene "Reading nook" in the scene list
    When Jordan activates the scene "Reading nook"
    Then the "Living Room RGBWW Lights" should be on in Home Assistant

  @intent-scenes/kit-edit @kit-edit
  Scenario: Jordan changes an existing scene and the change takes effect
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Entrance Color + White Lights" at 20% brightness
    And the "Entrance Color + White Lights" are on at 100% brightness
    When Jordan changes the scene "Movie night" so it holds the "Entrance Color + White Lights" at 10% brightness
    And Jordan saves the scene
    And Jordan activates the scene "Movie night"
    Then the "Entrance Color + White Lights" should be at 10% brightness in Home Assistant

  @intent-scenes/kit-rename @kit-rename
  Scenario: Jordan renames a scene
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness
    When Jordan renames the scene "Movie night" to "Film night"
    Then Jordan should see the scene "Film night" in the scene list
    And Jordan should not see the scene "Movie night" in the scene list
    When Jordan reloads the page
    Then the scene "Film night" should still be in the scene list after the reload

  @intent-scenes/kit-duplicate @kit-duplicate
  Scenario: Jordan duplicates a scene to make a variant
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness
    When Jordan duplicates the scene "Movie night" and names the copy "Movie night with kids"
    Then Jordan should see the scene "Movie night" in the scene list
    And Jordan should see the scene "Movie night with kids" in the scene list
    When Jordan changes the scene "Movie night with kids" so it holds the "Office RGBW Lights" at 60% brightness
    And Jordan saves the scene
    And Jordan activates the scene "Movie night"
    Then the "Office RGBW Lights" should be at 20% brightness in Home Assistant

  @restart @intent-scenes/kit-delete @kit-delete
  Scenario: Jordan deletes a scene and knows it is really gone
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness
    When Jordan deletes the scene "Movie night"
    Then Jordan should not see the scene "Movie night" in the scene list
    And the scene "Movie night" should no longer be offered when Jordan picks a scene for an automation
    When Home Assistant restarts
    Then Jordan should not see the scene "Movie night" in the scene list

  @intent-scenes/kit-yaml @kit-yaml
  Scenario: Jordan moves a scene between the visual editor and YAML without losing anything
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness and the "Living Room RGBWW Lights" off
    When Jordan switches the scene editor to YAML
    And Jordan switches the scene editor back to the visual editor
    Then Jordan should see the scene "Movie night" with the "Office RGBW Lights" at 20% brightness and the "Living Room RGBWW Lights" off exactly as before

  @restart @intent-scenes/kit-persists @kit-persists
  Scenario: Jordan's scenes are still there, unchanged, after a reload and a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness
    And the "Office RGBW Lights" are on at 100% brightness
    When Jordan opens Scenes
    And Jordan reloads the page
    Then the scene "Movie night" should still be in the scene list after the reload
    When Home Assistant restarts
    And Jordan activates the scene "Movie night"
    Then the "Office RGBW Lights" should be at 20% brightness in Home Assistant

  # Jordan makes the scene; Casey, signed in alongside, tries its address.
  @intent-scenes/kit-non-admin @kit-non-admin
  Scenario: Casey cannot open or change scenes
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a scene named "Movie night" that holds the "Office RGBW Lights" at 20% brightness
    And Casey is signed in as a household member without admin rights
    When Casey tries to open the scene "Movie night"
    Then Casey should be kept out of Scenes and returned to their dashboard
    When Casey opens Scenes
    Then Casey should be kept out of Scenes and returned to their dashboard
