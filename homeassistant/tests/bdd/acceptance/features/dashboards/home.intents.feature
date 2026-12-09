# UI: /home (Overview)
@surface-home @P1
Feature: Overview
  The Overview is the first screen of my home: every room and device is laid
  out for me without building anything. I want to land on it, see my home at a
  glance, keep my favorites close and tidy it my way.

  # @intent-home/landing is executable in tests/bdd/acceptance/features/onboarding/complete-onboarding.feature

  # The demo home has three rooms and keeps its devices outside them, so the
  # rooms are checked by name and a device is reached through a summary the
  # Overview shows. The "Walkman" player is reserved for this scenario: no
  # other feature may use it, so nothing else changes it while this runs.
  @intent-home/at-a-glance @touted-2026.2
  Scenario: Jordan sees the whole home at a glance, room by room
    Given Jordan is signed in to a Home Assistant with demo devices
    And the media player "Walkman" is playing
    When Jordan opens the Overview
    Then Jordan should see the rooms "Living Room", "Kitchen" and "Bedroom" on the Overview
    And Jordan should see the summaries "Lights", "Climate" and "Security" on the Overview
    When Jordan opens the "Media players" summary on the Overview
    And Jordan pauses the "Walkman" on the Media players page
    Then the "Walkman" should be paused in Home Assistant

  # Cross-step data loss replayed: home-assistant/frontend#54822 (fixed by
  # PR #54825), where dismissing the welcome note after a restart replaced
  # the saved favorites with nothing.
  @intent-home/favorites @restart
  Scenario: Jordan pins a favorite device and keeps it after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has no favorites pinned on the Overview yet
    When Jordan pins the "Pergola Roof" to the top of the Overview
    Then the "Pergola Roof" should be pinned at the top of the Overview, showing its current state
    When Home Assistant restarts
    Then the favorite "Pergola Roof" should still be at the top of the Overview after the restart
    When Jordan dismisses the note about the new Overview
    And Jordan reloads the page
    Then the favorite "Pergola Roof" should still be at the top of the Overview

  # The demo keeps its lights out of the rooms, so one is put in a room for
  # the scenario and taken out again at the end.
  # On a phone the Overview shows any favorites first, then the summaries,
  # then the rooms. The 2026.1 notes put the summaries at the top, but the
  # favorites moved above them in frontend PR #28665 ("Put favorite at the top
  # for home dashboard", 2025-12-22), which shipped in 2026.1.0 itself: a
  # deliberate design, not a bug.
  @intent-home/phone-summaries @touted-2026.1
  Scenario: Jordan jumps from a summary to the right room on a phone
    Given Jordan is signed in to a Home Assistant with demo devices
    And the light "Living Room RGBWW Lights" is in the room "Living Room"
    When Jordan opens the Overview on a phone-sized screen
    Then Jordan should see summaries for lights, climate and security below the favorites and above the rooms
    When Jordan chooses the room "Living Room" from the lights summary
    Then Jordan should see the lights in the room "Living Room"
    When Jordan takes the device "Living Room RGBWW Lights" out of its room again

  # The demo keeps every device out of the rooms. The scenario uses one of
  # them and takes it out of the room again at the end, so the device is left
  # as it was found.
  @intent-home/unassigned @touted-2026.1 @touted-2026.2
  Scenario: Jordan finds a device that is not in a room and puts it in one
    Given Jordan is signed in to a Home Assistant with demo devices
    And the device "Living Room Window" is not in any room
    When Jordan opens the Devices page of the Overview
    Then Jordan should see the device "Living Room Window" among the devices without a room
    When Jordan puts the device "Living Room Window" in the room "Living Room" from the Devices page
    Then Jordan should no longer see the device "Living Room Window" among the devices without a room
    And Jordan should see the device "Living Room Window" in the room "Living Room" on the Overview
    When Jordan takes the device "Living Room Window" out of its room again
    Then Jordan should see the device "Living Room Window" among the devices without a room

  # The Overview lists rooms in the order set on the areas page (Settings >
  # Areas > Reorder). A new room, tagged per run, is moved to the top of the
  # rooms on no floor, then deleted again at the end.
  @intent-home/customize @touted-2025.12
  Scenario: Jordan reorders rooms on the Overview
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a new room "Garage" on the Overview
    When Jordan moves the room "Garage" to the top of the Overview
    Then Jordan should see the room "Garage" first on the Overview
    When Jordan reloads the page
    Then the room "Garage" should still be first on the Overview after the reload
    When Jordan deletes the room "Garage"

  # Not in Home Assistant 2026.11.0: no way to hide a room from the Overview.
  # Checked in frontend 20261028.4: the Overview builds a card for every area
  # (home-overview-view-strategy.ts, no filter); its editor (Edit Overview
  # page) offers favorites, suggested entities, the welcome message,
  # summaries and shortcuts, and points to the areas page only to reorder; an
  # area's own settings have no hide option. Hiding areas (areas_display.hidden)
  # exists only in the separate Areas dashboard strategy.
  @pending @not-in-release @intent-home/customize
  Scenario: Jordan hides a room on the Overview
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a new room "Garage" on the Overview
    When Jordan hides the room "Garage" on the Overview
    Then Jordan should not see the room "Garage" on the Overview
    When Jordan reloads the page
    Then the room "Garage" should still be hidden from the Overview after the reload
