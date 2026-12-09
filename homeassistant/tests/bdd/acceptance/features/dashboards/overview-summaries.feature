Feature: Looking after the house from the Overview
  The Overview sums the home up: how many lights are on, how warm it is,
  which doors are unlocked, which batteries are running low. Each summary opens a page where
  the owner can act on what it counted, and what they change is real: it holds
  after a reload and shows up in the home's activity.

  # The new Overview became the default home page in 2026.2, with the Lights,
  # Climate and Security summaries and their pages; the Maintenance dashboard
  # and the Security page's activity card followed in 2026.5.

  Scenario: An owner switches off a light left on, straight from the Overview
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Entrance Color + White Lights" are on
    When Jordan opens the "Lights" card on the Overview
    And Jordan switches off the "Entrance Color + White Lights"
    Then the "Entrance Color + White Lights" should still be off when Jordan reloads the page
    And Activity should show that "Jordan Example" switched the "Entrance Color + White Lights" off

  Scenario: An owner locks a door left unlocked, from the Security summary
    Given Jordan is signed in to a Home Assistant with demo devices
    And the "Kitchen Door" is unlocked
    When Jordan opens the "Security" card on the Overview
    And Jordan locks the "Kitchen Door"
    Then the "Kitchen Door" should still be locked after a reload, and listed as locked in the Security activity

  Scenario: An owner turns the heating up a notch from the Climate summary
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the "Climate" card on the Overview
    And Jordan turns the "HeatPump" up a notch
    Then the "HeatPump" should still be set to the new temperature when Jordan reloads the page

  Scenario: An owner finds which battery needs replacing
    Given Jordan is signed in to a Home Assistant with demo devices
    Then the Overview's "Maintenance" summary should say "1 low battery"
    When Jordan opens the "Maintenance" card on the Overview
    Then the battery at "Outside Temperature 12%" should be flagged as low, and the one at "Carbon dioxide 99%" should not
