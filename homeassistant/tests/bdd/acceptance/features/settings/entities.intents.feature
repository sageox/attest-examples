# UI: /config/entities (Settings > Devices & services > Entities)
@surface-entities @P1
Feature: Entities
  Everything Home Assistant can read or control is an entity: a light, a sensor,
  a switch. This is where I find one, rename it, tidy away the ones I never use
  and clear out the leftovers of things I removed.

  # The label is this run's own, so "only" means only this run's entity; no
  # other scenario labels the "Ceiling Lights".
  @intent-entities/find-filter
  Scenario: Jordan finds entities by name, integration, label or status and the filters stay put
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has labeled the entity "Ceiling Lights" with the label "Evening"
    When Jordan searches the entities list for "lights"
    Then Jordan should see the entity "Ceiling Lights" in the entities list
    When Jordan filters the entities list to the integration "Demo" and the label "Evening"
    And Jordan groups the entities list by integration
    Then Jordan should see only the entity "Ceiling Lights" in the entities list
    When Jordan goes to another page and comes back to the entities list
    Then the entities list should still be filtered to the integration "Demo" and the label "Evening"

  # Reworded to what Home Assistant does. Renaming keeps the entity ID, so the
  # automation keeps working. The ID follows the new name through the device
  # page's Recreate entity IDs, which warns that automations, scripts and
  # dashboards keep the old ID; HA never rewrites them.
  # 2026.11 names a light after its device; turning off "Main entity of the
  # device" gives it a name of its own. Runs alone (@restart: it changes an ID
  # other scenarios use) and puts the name and ID back.
  @intent-entities/rename-id @restart
  Scenario: Jordan renames an entity and is warned before its entity ID changes
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Evening glow" that turns on the "Living Room RGBWW Lights"
    When Jordan opens the settings of the entity "Living Room RGBWW Lights"
    And Jordan renames the entity "Living Room RGBWW Lights" to "Sofa Lights"
    And Jordan looks at its voice assistant settings and comes back
    And Jordan updates the entity settings
    Then the automation "Evening glow" should still turn on the "Sofa Lights"
    When Jordan asks to recreate the entity IDs on the device page of the "Sofa Lights"
    Then Home Assistant should warn that automations and dashboards keep the old entity IDs
    When Jordan confirms the new entity IDs
    Then Jordan should see the entity "Sofa Lights" in the entities list, with an entity ID that matches the new name
    When Jordan reloads the page
    Then the entity "Sofa Lights" should still have its new name and entity ID after the reload
    When Jordan puts the entity "Living Room RGBWW Lights" back the way it was
    Then the "Living Room RGBWW Lights" should have its original entity ID again

  # Disabling an entity makes Home Assistant reload the whole demo integration
  # 30 seconds later, which resets every demo device. Tagged @restart so it runs
  # in the one-at-a-time pass, not under concurrent scenarios; it puts both
  # entities back the way it found them.
  @restart @intent-entities/hide-disable
  Scenario: Jordan hides one entity and disables another
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan hides the entity "Decorative Lights"
    Then Jordan should not see the "Decorative Lights" on the Overview dashboard
    And Jordan should still see the entity "Decorative Lights" in the entities list
    When Jordan disables the entity "AC"
    Then Jordan should see the entity "AC" marked as disabled in the entities list
    And the entity "AC" should no longer be available in Home Assistant
    When Jordan shows the entity "Decorative Lights" again
    And Jordan re-enables the entity "AC"
    Then the entity "AC" should be available again in Home Assistant

  # Draws on the 2024.4 "upgraded tables: selection mode and batch actions" headline.
  # Disabling demo entities makes Home Assistant reload the whole demo
  # integration 30 seconds later, which resets every demo device, so this runs
  # alone (@restart) and enables them again at the end. Three demo windows
  # stand in for the intent's mix; their names share a word to find them by.
  @intent-entities/bulk @touted-2024.4 @restart
  Scenario: Jordan labels and disables several entities at once
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a label named "Unused"
    When Jordan selects the entities "Kitchen Window", "Hall Window" and "Living Room Window" in the entities list
    And Jordan adds the label "Unused" to the selected entities
    Then Jordan should see the label "Unused" on all three entities
    When Jordan disables the selected entities together
    Then Jordan should see all three entities marked as disabled in the entities list
    And no other entity should have changed
    When Jordan enables the three entities again together
    Then the three entities should be available again in Home Assistant

  # The sensor announced itself over MQTT once, without asking the broker to
  # keep the announcement; when MQTT next started, nothing announced it again.
  # That is how an entity no integration provides any more comes about.
  @intent-entities/remove-orphan @sidecar
  Scenario: Jordan removes an entity that nothing provides any more
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has an entity named "Old Porch Sensor" that no integration provides any more
    When Jordan opens the entity "Old Porch Sensor" from the entities list
    Then Jordan should see that the entity "Old Porch Sensor" is no longer provided by any integration
    When Jordan removes the entity "Old Porch Sensor"
    Then Jordan should not see the entity "Old Porch Sensor" in the entities list
    When Jordan reloads the page
    Then the entity "Old Porch Sensor" should still be gone after the reload
