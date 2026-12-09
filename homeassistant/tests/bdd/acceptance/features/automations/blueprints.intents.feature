# UI: /config/blueprint/dashboard, /config/blueprint/edit/<id> (Settings > Automations & scenes > Blueprints)
@surface-blueprints @P2
Feature: Blueprints
  A blueprint is a ready-made automation or script that only asks me the
  questions that matter for my home. I can pick one, import one a neighbor
  shared, and keep it up to date without breaking what already uses it.

  # Blueprints come from the suite's own blueprints web server
  # (ha/compose.yaml): each scenario imports a fixture from
  # tests/bdd/acceptance/fixtures/blueprints at a link with its own per-run
  # tag, so runs on one instance never meet, and the same link can later
  # serve the author's update (?version=2).

  # Blueprint inputs that only appear for some answers are new in 2026.11.
  @intent-blueprints/use @touted-2026.11
  Scenario: Jordan creates an automation from a blueprint and answers only the questions that apply
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has imported a blueprint that asks "Notify someone?" and, only if the answer is yes, asks "Who?"
    When Jordan creates an automation from that blueprint for the "Garage Door"
    And Jordan answers no to the blueprint's question "Notify someone?"
    Then Jordan should not be asked the blueprint's question "Who?"
    And Jordan should be able to save the automation made from the blueprint
    When Jordan answers yes to the blueprint's question "Notify someone?"
    Then Jordan should be asked the blueprint's question "Who?", and saving should wait for an answer
    When Jordan answers "Riley" to the blueprint's question "Who?"
    And Jordan saves the changes
    Then Jordan should see, after reopening the automation, that the blueprint's question "Who?" is answered "Riley"

  @intent-blueprints/import
  Scenario: Jordan imports a blueprint from a link
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a link to a shared blueprint named "Dishwasher done notification"
    When Jordan imports the blueprint from that link
    Then Jordan should see the blueprint "Dishwasher done notification" in the blueprint list
    And Jordan should be able to create an automation from that blueprint for the "Power consumption"

  @intent-blueprints/update-remove
  Scenario: Jordan re-imports an updated blueprint, or deletes one, and is told what still uses it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has imported the blueprint "Dishwasher done notification" from a link
    And Jordan has an automation named "Dishwasher alert" made from that blueprint for the "Power consumption"
    When Jordan re-imports the blueprint from the same link after its author has updated it
    Then Jordan should see that the automation now asks the blueprint's new question "Message"
    When Jordan deletes the blueprint
    Then Jordan should be told that the automation "Dishwasher alert" still uses it
    And Jordan should still see the blueprint "Dishwasher done notification" in the blueprint list
