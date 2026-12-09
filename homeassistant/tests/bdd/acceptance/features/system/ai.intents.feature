# UI: /config/ai (Settings > System > AI)
@surface-ai @P3
Feature: AI
  The owner decides which AI service Home Assistant uses and can let an
  outside AI app talk to the home. Both are optional, and the AI app should
  get connected in a click, not an afternoon.

  # The AI service is Ollama, a local AI beside Home Assistant (ha/sidecars/ollama):
  # picking it needs no answer from the model, only that it is set up.
  @sidecar @ai-service @intent-ai/default-ai
  Scenario: Jordan picks which AI service Home Assistant uses
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has set up an AI service named "Example AI"
    When Jordan picks "Example AI" as the AI service for AI tasks and suggestions
    Then Jordan should see "Example AI" as the chosen AI service
    When Jordan reloads the page
    Then the chosen AI service should still be "Example AI" after the reload

  # The last step turns the server off again: the shared instance is left the
  # way the scenario found it.
  @intent-ai/mcp @touted-2026.10 @container-partial
  Scenario: Jordan lets their AI app talk to Home Assistant in one click
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens AI in Settings
    And Jordan turns on the Model Context Protocol server
    Then Jordan should see the addresses to give an AI app, each with a way to copy it
    And only administrator accounts should be allowed to connect to the Model Context Protocol server
    When Jordan turns off the Model Context Protocol server
