# UI: /media-browser (Media)
@surface-media-browser @P3
Feature: Media
  The Media page is where I find my own music and recordings, play them in
  the browser or on a speaker, and add new files to my media folder.

  # The files are synthetic tones from tests/bdd/acceptance/fixtures/. An
  # upload keeps the file's own name and overwrites a same-named file, so each
  # scenario deletes its upload at the end (and an upload first removes a copy
  # an interrupted run left).
  @intent-media-browser/browse-play
  Scenario: Jordan browses media and plays it in the browser
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the audio file "Morning chime" in the media folder
    When Jordan opens Media
    And Jordan browses the media folder and plays "Morning chime" in the browser
    Then Jordan should see "Morning chime" playing in the browser
    When Jordan deletes the file "Morning chime" from the media folder again

  # Media offers as players only those that can browse media, and no demo
  # player can both browse and play. The speaker is the suite's DLNA renderer
  # (ha/compose.yaml dlna-renderer): a real network renderer with no sound
  # card, which plays the file for its 8 seconds and reports it to Home
  # Assistant, as a speaker on the home network does.
  @intent-media-browser/browse-play @sidecar
  Scenario: Jordan plays a file from the media folder on a speaker
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has the audio file "Morning chime" in the media folder
    And Jordan has the network speaker "Living room speaker" set up in Home Assistant
    When Jordan opens Media
    And Jordan plays "Morning chime" from My media on the speaker "Living room speaker"
    Then the speaker "Living room speaker" should be playing "Morning chime" in Home Assistant
    When Jordan deletes the file "Morning chime" from the media folder again

  @intent-media-browser/upload
  Scenario: Jordan uploads a file to the media folder
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens Media
    And Jordan uploads the file "Doorbell chime" to the media folder
    Then Jordan should see the file "Doorbell chime" in the media folder
    When Jordan reloads the page
    Then the file "Doorbell chime" should still be in the media folder after the reload
    When Jordan deletes the file "Doorbell chime" from the media folder again
