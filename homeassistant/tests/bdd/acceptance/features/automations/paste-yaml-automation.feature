Feature: Writing automations in YAML
  Owners often copy a working automation from notes, a forum post or another
  install, paste it into the YAML editor, and save it as-is.

  # Replays home-assistant/frontend#52987: pasting YAML that carries its own
  # `alias:` opened a Rename dialog whose submit stayed disabled. Broken in
  # Core 2026.7.0 and 2026.7.1 (frontend 20260624.3/.4); fixed in 2026.7.2
  # (frontend 20260624.5, PR #53003), where no dialog appears at all.
  @regression @frontend-52987
  Scenario: An owner saves a pasted YAML automation that already names itself
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a new automation
    And Jordan switches the automation editor to YAML
    And Jordan pastes a complete automation named "Porch light at sunset"
    And Jordan saves the automation, keeping the pasted name
    Then Jordan should see the pasted automation in the automation list
