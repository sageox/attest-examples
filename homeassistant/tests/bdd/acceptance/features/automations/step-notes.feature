Feature: Notes on the steps of an automation
  Owners leave themselves notes on why a step exists. A note is only useful
  if it is still there next time, and if it travels with a copy.

  # Touted in 2026.6, "Add notes to any step in your automation", combined
  # with a duplicate-and-rename flow (home-assistant/frontend#53082).
  Scenario: A note on a step stays with the automation and with its copy
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Kitchen lights at sunset"
    When Jordan opens the automation
    And Jordan adds the note "porch sensor misfires in winter" to the light step
    And Jordan saves the changes
    Then Jordan should see the note "porch sensor misfires in winter" on the light step after reopening the automation
    When Jordan duplicates the automation and saves the copy as "Kitchen lights at dusk"
    Then Jordan should see both the original and the copy in the automation list
    And Jordan should see the note "porch sensor misfires in winter" on the copy's light step too
