Feature: Keeping many automations organized
  Owners with dozens of automations file them under categories and filter
  the list to find one again.

  Scenario: An owner files an automation under a new category and finds it with the category filter
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Garden lights at sunset"
    When Jordan opens the automation
    And Jordan files the automation under a new category named "Garden"
    And Jordan filters the automation list by that category
    Then Jordan should find the automation under that category's heading
