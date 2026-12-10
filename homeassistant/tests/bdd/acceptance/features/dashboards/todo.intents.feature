# UI: /todo (To-do lists)
@surface-todo @P2
Feature: To-do lists
  The household keeps shopping lists and chore lists here. I add things,
  tick them off, change them and reorder them, and they are still there
  tomorrow.

  @intent-todo/add-complete @restart
  Scenario: Jordan adds items to a list, ticks them off and keeps them after a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a to-do list named "Shopping"
    When Jordan adds the items "Milk" and "Crème fraîche" to the list "Shopping"
    Then Jordan should see the items "Milk" and "Crème fraîche" in the list "Shopping"
    And Jordan should see the field for adding items empty again
    When Jordan ticks off the item "Milk"
    Then Jordan should see "Milk" among the completed items of the list "Shopping"
    When Home Assistant restarts
    Then the item "Crème fraîche" should still be on the list "Shopping" after the restart
    And the item "Milk" should still be ticked off after the restart

  # Moving an item is drag-only in HA 2026.11: reorder mode (the list's menu)
  # shows a handle on each open item.
  @intent-todo/edit-reorder @restart
  Scenario: Jordan edits an item and reorders the list
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a to-do list named "Shopping" with the items "Milk", "Eggs" and "Bread"
    When Jordan adds the note "Whole milk" and a due date of tomorrow to the item "Milk"
    Then Jordan should see the item "Milk" with the note "Whole milk" and due tomorrow
    When Jordan moves the item "Bread" above the item "Milk"
    Then Jordan should see the item "Bread" first in the list "Shopping"
    When Home Assistant restarts
    Then the item "Bread" should still be first on the list "Shopping" after the restart

  @intent-todo/new-list @restart
  Scenario: Jordan creates a new list
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a to-do list named "Weekend chores"
    Then Jordan should see the to-do list "Weekend chores" in the list of to-do lists
    When Jordan adds the item "Mow the lawn" to the list "Weekend chores"
    And Home Assistant restarts
    Then the item "Mow the lawn" should still be on the list "Weekend chores" after the restart

  @intent-todo/clear-completed
  Scenario: Jordan clears the items they have finished
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a to-do list named "Shopping" with the items "Milk" and "Eggs" ticked off and "Bread" not yet ticked off
    When Jordan clears the completed items from the list "Shopping"
    Then Jordan should not see "Milk" or "Eggs" in the list "Shopping"
    But Jordan should still see "Bread" in the list "Shopping"
