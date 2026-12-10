Feature: The Marketplace
  Community integrations, cards, themes and templates install from Settings,
  without setting up HACS. None of it is reviewed by Home Assistant, so each
  administrator first reads and accepts what that means.

  # Touted in 2026.11 as "Welcome to the Marketplace". Needs outbound internet:
  # the catalog and every project page come from GitHub.
  Scenario: A new administrator accepts the community notice, then sizes up a project before installing
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds "Avery Example" as a household administrator who can sign in
    And Jordan signs out
    And the new person signs in with their own account
    And the new person opens the Marketplace for the first time
    Then the new person should be told community projects are not reviewed by Home Assistant, and be unable to continue until they agree
    When the new person agrees to the risks
    Then the new person should be able to open the "Mushroom" project and see who made it, the Home Assistant version it needs, its downloads and stars, and an Install button
