# UI: /config/labels (Settings > Areas, labels & zones > Labels)
@surface-labels @P3
Feature: Labels
  Labels are tags I make up myself, like "Critical" or "Evening", to group
  devices, entities and automations any way I like. They let me find things
  together and act on them together.

  # Draws on the 2024.4 "Labels" headline: tag several things, then act on them together.
  @intent-labels/create-apply @touted-2024.4
  Scenario: Jordan creates a label and puts it on several things at once
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has switched on the "Decorative Lights"
    And Jordan has turned on the "Kitchen Lights"
    When Jordan creates a label named "Evening" with the color "orange"
    And Jordan adds the label "Evening" to the entities "Decorative Lights" and "Kitchen Lights"
    Then Jordan should see the label "Evening" in the labels list
    And Jordan should see the label "Evening" on the entities "Decorative Lights" and "Kitchen Lights"
    When Jordan turns off everything labeled "Evening"
    Then the "Decorative Lights" should be off in Home Assistant
    And the "Kitchen Lights" should be off in Home Assistant

  # Draws on the 2024.4 "Upgraded tables: filter panel" headline: filters combine.
  # labels/edit-delete labels the "Garage Door" and "Pergola Roof" at the same
  # time, so two other demo covers stand in for them here. An automation is an
  # entity too, so its label lists it among the entities.
  @intent-labels/filter @touted-2024.4
  Scenario: Jordan filters lists by label
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has labeled the entities "Kitchen Window" and "Hall Window" with the label "Critical"
    And Jordan has an automation named "Lock up at night" carrying the label "Critical"
    When Jordan filters the entities list by the label "Critical"
    Then Jordan should see only the entities "Kitchen Window" and "Hall Window" and the automation "Lock up at night" in the entities list
    When Jordan narrows the automations list to the label "Critical"
    Then Jordan should see only the automation "Lock up at night" in the automations list
    When Jordan goes to another page and comes back to the automations list
    Then the automations list should still show only the automation "Lock up at night" for the label "Critical"

  # The demo locks ("Front Door", "Kitchen Door") have no unique ID, so Home
  # Assistant cannot label them; two demo covers stand in.
  @intent-labels/edit-delete
  Scenario: Jordan renames, recolors and deletes a label
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has labeled the entities "Garage Door" and "Pergola Roof" with the label "Critical"
    When Jordan renames the label "Critical" to "Important"
    Then Jordan should see the label "Important" on the entities "Garage Door" and "Pergola Roof"
    When Jordan changes the color of the label "Important" to "blue"
    Then Jordan should see the label "Important" in blue in the labels list
    When Jordan deletes the label "Important"
    Then Jordan should not see the label "Important" in the labels list
    And Jordan should not see the label "Important" on the entities "Garage Door" and "Pergola Roof"
