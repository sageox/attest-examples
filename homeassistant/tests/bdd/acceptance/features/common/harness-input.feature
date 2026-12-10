Feature: Dragging, sliding, scrolling, pointing, keys, screen sizes and files
  Beyond clicking and typing, people drag cards into order, slide a light's
  brightness, zoom a chart with the mouse wheel, point at a card to reveal its
  menu, pick and close things with the keyboard, use Home Assistant on a
  phone-sized screen, and put photos from their computer on a dashboard. These scenarios prove the shared input every area
  of the suite uses for each of those, on real Home Assistant screens.

  Scenario: Jordan drags a card in front of another and the new order survives a reload
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Card order" with the cards "Kitchen Lights" and "Ceiling Lights"
    When Jordan drags the "Ceiling Lights" card in front of the "Kitchen Lights" card on the dashboard "Card order"
    And Jordan reloads the page
    Then the dashboard should show the "Ceiling Lights" card before the "Kitchen Lights" card
    When Jordan deletes the dashboard "Card order"

  # Other scenarios share the demo lights, so this one turns the light on
  # first (it may have been left off) and changes only its brightness.
  Scenario: Jordan dims a light with the slider on its tile card
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Kitchen Lights" are on
    And Jordan has a dashboard named "Dimmer" with a brightness slider for the "Kitchen Lights"
    When Jordan slides the brightness of the "Kitchen Lights" to 30% on its tile card
    Then the "Kitchen Lights" should be at 30% brightness in Home Assistant
    When Jordan deletes the dashboard "Dimmer"

  Scenario: Jordan zooms into a history chart with the mouse wheel
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan zooms into the "Outside Temperature" history with the mouse wheel
    Then the history chart should show a shorter stretch of time, with a way to reset the zoom

  Scenario: Pointing at a card while editing a dashboard reveals the card's menu
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Card menu" with the cards "Kitchen Lights" and "Ceiling Lights"
    When Jordan points at the "Ceiling Lights" card while editing the dashboard "Card menu"
    And Jordan opens the menu of the card under the pointer
    Then the card menu should offer "Duplicate"
    When Jordan deletes the dashboard "Card menu"

  Scenario: On a phone-sized screen the sidebar folds behind the menu button, and returns on a wide screen
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the Overview
    And Jordan looks at Home Assistant on a phone-sized screen
    Then the sidebar should be folded away behind the menu button
    When Jordan opens the sidebar with the menu button
    Then the sidebar should slide in over the page
    When Jordan goes back to a wide screen
    Then the sidebar should sit beside the page again

  # Quick search keeps the caret in its box while the arrow keys move the
  # highlight; Enter picks the highlighted row, and Escape closes the details
  # it opened. Narrowed to entities, every row opens a details dialog.
  Scenario: Jordan picks a quick search result with the arrow keys and Enter, then closes it with Escape
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan looks up the entities matching "Lights" in quick search
    And Jordan moves down one result in quick search with the arrow key
    Then the result after the first should be highlighted in quick search
    When Jordan opens the highlighted quick search result with Enter
    Then Jordan should see the details of the highlighted quick search result
    When Jordan closes the details with Escape
    Then the details should be closed after Escape

  # The photo ships with the corpus (tests/bdd/acceptance/fixtures/); the
  # scenario removes it from My media again so the next run uploads afresh.
  Scenario: Jordan puts a photo from their computer on a dashboard with a picture card
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Photo wall" open for editing
    When Jordan adds a picture card showing the photo "harness-test-card.png" from their computer
    Then the dashboard "Photo wall" should show the photo "harness-test-card.png"
    When Jordan deletes the photo "harness-test-card.png" from their media
    And Jordan deletes the dashboard "Photo wall"
