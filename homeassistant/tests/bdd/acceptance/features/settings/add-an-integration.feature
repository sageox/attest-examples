Feature: Adding an integration
  Owners add what their home needs from Settings, answer the integration's own
  setup questions, and use it straight away: no YAML, no restart.

  Scenario: An owner adds a local to-do list and finds it ready to use
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds the Local to-do integration, naming the list "Chores"
    Then Jordan should find the new list among the integration's entries and in To-do lists
