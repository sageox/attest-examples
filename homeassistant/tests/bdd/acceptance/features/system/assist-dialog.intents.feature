# UI: (global Assist button) (Assist)
@surface-assist-dialog @P2
Feature: Assist
  Assist lets anyone in the household talk to their home in plain words,
  typed or spoken. They ask it to do something, ask what is going on, and
  choose which assistant they are talking to.

  # The demo has no garage heater: Assist must say it cannot do that rather
  # than pretend. Fans keep these scenarios off the lights other scenarios use.
  @intent-assist-dialog/text-control
  Scenario: Casey asks Assist to turn something on and sees it happen
    Given Casey is signed in as a household member without admin rights
    And Casey has switched off the "Living Room Fan" before asking Assist
    And Assist has no device called "Garage heater" to control
    When Casey asks Assist to "turn on the living room fan"
    Then Casey should see Assist confirm it turned it on
    And the "Living Room Fan" should be on in Home Assistant
    When Casey asks Assist to "turn on the garage heater"
    Then Casey should be told Assist could not do that

  @intent-assist-dialog/ask-state
  Scenario: Casey asks Assist a question about the home
    Given Casey is signed in as a household member without admin rights
    And Casey has switched off the "Ceiling Fan" before asking Assist
    When Casey asks Assist "is the ceiling fan on?"
    Then Assist should tell Casey the "Ceiling Fan" is off
    When Casey asks Assist to "turn on the ceiling fan"
    And Casey asks Assist "is the ceiling fan on?"
    Then Assist should tell Casey the "Ceiling Fan" is on

  # Only an administrator may add an assistant, so Jordan sets it up and Casey
  # uses it.
  @intent-assist-dialog/pick-assistant
  Scenario: Casey switches to the assistant that speaks their language
    Given Casey is signed in as a household member without admin rights
    And Jordan has set up an assistant named "Assistent" that speaks German
    And Casey has switched off the "Percentage Limited Fan" before asking Assist
    When Casey opens Assist and switches to the assistant "Assistent"
    And Casey asks Assist to "Schalte Percentage Limited Fan ein"
    Then the "Percentage Limited Fan" should be on in Home Assistant
    And Assist's reply to Casey should be in German

  # "Helper" answers through a small local model (Ollama, ha/sidecars/ollama),
  # which takes minutes on a shared CPU. Only what Home Assistant shows is
  # checked: who answered, and the steps it took; never the model's wording.
  @sidecar @ai-service @intent-assist-dialog/ai-assistant @touted-2026.4
  Scenario: Casey uses an AI-powered assistant and sees what it is doing
    Given Casey is signed in as a household member without admin rights
    And Jordan has set up an AI-powered assistant named "Helper"
    When Casey opens Assist and switches to the assistant "Helper"
    And Casey asks the AI-powered assistant "which lights are on right now?"
    Then Casey should see the AI-powered assistant's answer
    And Casey should see the steps the assistant took to answer
