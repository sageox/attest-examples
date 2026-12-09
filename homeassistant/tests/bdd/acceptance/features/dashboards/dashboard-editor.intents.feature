# UI: /lovelace/<view>?edit=1 (dashboard edit mode)
@surface-dashboard-editor @P1
Feature: Dashboard editor
  The editor is where I make a dashboard mine: take control of the automatic
  one, add and arrange cards, rename things and fix mistakes. What I save has
  to look like what I previewed and has to survive a reload and a restart.

  # Replays home-assistant/frontend#55511: in a card editor's entity picker,
  # typing a search term, scrolling the list and clicking an entity sent the
  # list back to the top and lost the click. Broken in Core 2026.11.0b2; fixed
  # in 2026.11.0 (frontend 20261028.3, PR #55556).
  # The 2026.11 Overview cannot be taken over. The dashboard Home Assistant
  # still builds and keeps up to date by itself is the ready-made "Overview
  # (Legacy)" one, so the scenario takes control of a copy of it.
  # Entity picker regression: in 2026.11.0b2, picking from the tile card's
  # entity list after searching lost the click (fixed in 2026.11.0 by
  # home-assistant/frontend PR #55556).
  @intent-dashboard-editor/take-control @regression @frontend-55511
  Scenario: Jordan takes control of a dashboard Home Assistant made and adds a first card
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Family room" made from the ready-made "Overview (Legacy)" dashboard
    When Jordan takes control of the dashboard "Family room"
    And Jordan adds a tile card for the light "Kitchen Lights" to the dashboard "Family room" by searching for its name
    And Jordan saves the dashboard
    Then Jordan should see the tile card for "Kitchen Lights" on the dashboard "Family room"
    When Jordan reloads the page
    Then the tile card for "Kitchen Lights" should still be on the dashboard "Family room" after the reload

  # The demo has no floors and keeps its lights out of the rooms. The scenario
  # makes a "Ground floor" with a hall on it (tagged per run), moves demo
  # lights into the hall, and takes them out again at the end. The two
  # sections start in the dashboard; adding sections is kit-create's job.
  @intent-dashboard-editor/layout @touted-2026.4 @touted-2026.11
  Scenario: Jordan lays out cards in sections, colors one and fills one automatically
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Ground floor" has a room "Hall" holding the light "Office RGBW Lights"
    And Jordan has a dashboard named "Home panel" with the sections "Kitchen" and "Living room", each with a card, open for editing
    When Jordan makes the card in the section "Kitchen" wider
    And Jordan gives the section "Kitchen" a half-transparent background color
    And Jordan adds an automatic section for the lights on the "Ground floor"
    Then Jordan should see the section "Kitchen" with its background color and its wider card
    And Jordan should see every light of the "Ground floor" in the automatic section
    When the light "Entrance Color + White Lights" is moved into the room "Hall"
    Then Jordan should see the new light in the automatic section without editing it
    When Jordan takes the lights out of the room again

  @intent-dashboard-editor/kit-create @kit-create @touted-2026.6
  Scenario: Jordan adds a card by picking the device or by picking the card type
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan adds a card by searching for the light "Living Room RGBWW Lights"
    Then Jordan should see previews of cards that fit the light "Living Room RGBWW Lights"
    When Jordan chooses the suggested card "Tile - Light brightness"
    Then Jordan should see a tile for "Living Room RGBWW Lights" showing its current brightness on the dashboard "Home panel"
    When Jordan adds a card by choosing the card type "Weather forecast"
    Then Jordan should see a weather forecast card on the dashboard "Home panel"

  # Replays home-assistant/frontend#55511 (see take-control above).
  @intent-dashboard-editor/kit-edit @kit-edit @regression @frontend-55511
  Scenario: Jordan changes a card and the saved card matches the preview
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with a tile card for the light "Kitchen Lights"
    When Jordan edits the tile card "Kitchen Lights" to show the light "Bed Light" instead
    Then Jordan should see "Bed Light" in the card preview
    When Jordan saves the card
    Then Jordan should see the tile card for "Bed Light" on the dashboard "Home panel" after opening it again
    And the saved card for "Bed Light" should look the same as its preview

  @intent-dashboard-editor/kit-rename @kit-rename
  Scenario: Jordan renames a view and a section heading
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with the view "Home" and a section headed "Kitchen"
    When Jordan renames the view "Home" to "Downstairs"
    And Jordan renames the section heading "Kitchen" to "Cooking"
    Then Jordan should see the view "Downstairs" among the views of the dashboard "Home panel"
    And Jordan should see the section heading "Cooking" on the view "Downstairs"

  # Copy and paste of sections is new in 2026.11. A card's own menu appears
  # only while the mouse is over it, which the harness cannot do, so the
  # duplicate is made from the section's menu.
  @intent-dashboard-editor/kit-duplicate @kit-duplicate @touted-2026.11
  Scenario: Jordan duplicates a section and copies it to another dashboard
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Tablet" with a view "Tablet home"
    And Jordan has a dashboard named "Home panel" with a section "Kitchen" holding the card "Kitchen Lights"
    When Jordan copies the section "Kitchen" and pastes it into the view "Tablet home" of the dashboard "Tablet"
    Then Jordan should see the section "Kitchen" with the card "Kitchen Lights" on the view "Tablet home" of the dashboard "Tablet"
    And Jordan should still see the section "Kitchen" with the card "Kitchen Lights" on the dashboard "Home panel"
    When Jordan duplicates the section "Kitchen"
    Then Jordan should see two sections "Kitchen" with the card "Kitchen Lights" on the dashboard "Home panel"

  # A card's own menu shows only while the pointer rests on the card.
  @intent-dashboard-editor/kit-delete @kit-delete @touted-2025.12
  Scenario: Jordan deletes a card and a view and undoes a slip
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with the card "Home weather" and the views "Downstairs" and "Old rooms"
    When Jordan deletes the card "Home weather"
    Then Jordan should not see the card "Home weather" on the dashboard "Home panel"
    When Jordan undoes the deletion
    Then Jordan should see the card "Home weather" back where it was
    When Jordan redoes the deletion
    Then Jordan should not see the card "Home weather" on the dashboard "Home panel"
    When Jordan deletes the view "Old rooms"
    Then Jordan should not see the view "Old rooms" among the views of the dashboard "Home panel"

  @intent-dashboard-editor/kit-yaml @kit-yaml
  Scenario: Jordan edits a dashboard as YAML and switches back without losing anything
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" with the cards "Kitchen Lights" and "Home weather"
    When Jordan switches the dashboard editor to YAML
    And Jordan renames the card "Home weather" to "Weather now" in the YAML
    And Jordan switches the dashboard editor back to the visual editor
    Then Jordan should see the card "Weather now" in the visual editor
    And Jordan should still see the card "Kitchen Lights" in the visual editor
    When Jordan saves the dashboard
    And Jordan reopens the dashboard in YAML
    Then Jordan should see the card "Weather now" in the YAML

  @intent-dashboard-editor/kit-persists @kit-persists @restart
  Scenario: Jordan's dashboard changes survive a reload and a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Home panel" open for editing
    When Jordan adds a tile card for the light "Kitchen Lights" to the dashboard "Home panel"
    And Jordan saves the dashboard
    And Jordan reloads the page
    Then the tile card for "Kitchen Lights" should still be on the dashboard "Home panel" after the reload
    When Home Assistant restarts
    Then the tile card for "Kitchen Lights" should still be on the dashboard "Home panel" after the restart

  # The owner makes the dashboard; Casey, without admin rights, uses it.
  @intent-dashboard-editor/kit-non-admin @kit-non-admin
  Scenario: Casey can use a dashboard but cannot edit it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Family" with a tile card for the light "Kitchen Lights"
    And Casey is signed in as a household member without admin rights
    When Casey opens the dashboard "Family"
    Then Casey should see the tile card for "Kitchen Lights" on the dashboard "Family"
    And Casey should not be offered a way to edit the dashboard "Family"
