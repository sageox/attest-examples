# UI: /config/voice-assistants/assistants, /config/voice-assistants/expose, /config/voice-assistants/debug/<pipeline> (Settings > Voice assistants)
@surface-voice-assistants @P2
Feature: Voice assistants
  The owner sets up the assistants the household talks to, chooses which
  devices Assist may control and gives them nicknames, works out why Assist
  misunderstood, and connects voice devices and other voice services.

  @intent-voice-assistants/create-pipeline @container-partial
  Scenario: Jordan creates an assistant in their own language
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates an assistant named "Assistent" that speaks German
    Then Jordan should see the assistant "Assistent" in the list of assistants
    When Jordan reloads the page
    Then the assistant "Assistent" should still be listed after the reload
    When Jordan opens Assist and switches to the assistant "Assistent"
    Then Assist should greet Jordan in German

  # Locks are not exposed to Assist by default, but the demo's locks cannot
  # carry a nickname (no unique ID), so this uses the demo's "Orchard" valve,
  # which is neither exposed nor named for Assist until Jordan does it. The last
  # step puts it back the way it was.
  @intent-voice-assistants/expose-aliases @container-partial
  Scenario: Jordan chooses what Assist can control and gives it a nickname
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Orchard" valve before exposing it to Assist
    When Jordan exposes the "Orchard" to Assist
    And Jordan gives the "Orchard" the nickname "Fruit tree tap" for Assist
    Then Jordan should see the nickname "Fruit tree tap" for the "Orchard" right away
    When Jordan asks Assist to "open the fruit tree tap"
    Then the "Orchard" should be open in Home Assistant
    When Jordan stops exposing the "Orchard" to Assist and removes its nicknames

  @intent-voice-assistants/debug @container-partial
  Scenario: Jordan sees why Assist misunderstood a sentence
    Given Jordan is signed in to a Home Assistant with demo devices
    And Assist did not understand when Jordan said "turn on the moon lights"
    When Jordan opens the debug view for the assistant
    Then Jordan should see the sentence "turn on the moon lights" among the recent conversations
    When Jordan opens the conversation where "turn on the moon lights" was said
    Then Jordan should see that Assist did not understand the sentence

  # The voice device is a mock Wyoming satellite beside Home Assistant
  # (ha/sidecars/voice_device.py), with openWakeWord and Whisper as the local
  # voice services. The person speaks to it on the mock-hardware page: Piper
  # says "Okay Nabu" and the command into the device's microphone.
  @sidecar @intent-voice-assistants/voice-device @touted-2026.3
  Scenario: Jordan sets up a voice device with a wake word
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a voice device on the network
    And Jordan has set up the wake word and speech-to-text services for voice devices
    And Jordan has switched off the "Kitchen Lights" before talking to the voice device
    When Jordan adds the voice device and chooses a wake word for it
    Then Jordan should see the voice device in the list of devices
    When Jordan says the wake word to the voice device and asks it to turn on the "Kitchen Lights"
    Then the "Kitchen Lights" should be on in Home Assistant

  # Not runnable here: Alexa control goes through a Home Assistant Cloud subscription and an Amazon account a person must own.
  @pending @intent-voice-assistants/alexa-google @container-no
  Scenario: Jordan lets Alexa control their devices
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a Home Assistant Cloud subscription linked to Alexa
    And the "Kitchen Lights" is off
    When Jordan lets Alexa control the "Kitchen Lights"
    And Jordan asks Alexa to turn on the "Kitchen Lights"
    Then the "Kitchen Lights" should be on in Home Assistant
