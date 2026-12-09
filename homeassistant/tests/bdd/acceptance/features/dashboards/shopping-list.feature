Feature: Keeping the shopping list
  A household keeps its shopping list in Home Assistant, adds to it as things
  run out and ticks items off in the shop. The list has to remember both.

  Scenario: An owner adds something to the shopping list and ticks it off
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds "Oat milk" to the "Shopping list"
    And Jordan marks that item as done
    Then that item should still be marked done when Jordan reloads the list
