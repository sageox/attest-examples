Feature: What the suite's Home Assistant comes with
  A container started minutes ago has no past and nothing downloaded. The
  fixture gives the set-up Home Assistant a past (the energy the home used,
  yesterday's readings, a household member whose phone reports where they
  are), and lets a scenario upload a file its browser downloaded. These
  scenarios prove each one, so the areas that rely on them can.

  # The demo's "Total energy 1" never moves by itself; `scripts/ha.sh up`
  # seeds 14 days of its statistics at 12 kWh a day.
  Scenario: The set-up Home Assistant knows how much energy the home used yesterday
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a dashboard named "Energy yesterday" showing what the "Total energy 1" used yesterday
    Then Jordan should see "12" kWh used yesterday on the card
    When Jordan deletes the dashboard "Energy yesterday"

  Scenario: The set-up Home Assistant has yesterday's outside temperature
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens yesterday's history of the "Outside Temperature"
    Then Jordan should see the history plotted across all of yesterday

  Scenario: A household member's phone puts them on the Map
    Given Jordan is signed in to a Home Assistant with demo devices
    Then the "Taylor Example" should be home in Home Assistant
    When Jordan opens the Map
    Then Jordan should see "Taylor Example" on the map

  # The download and the upload happen in the same browser: the file is the
  # one Home Assistant just handed it. The download must finish before the
  # backup is deleted, as it would for a person, or there is nothing to upload.
  Scenario: Jordan uploads a backup the browser downloaded a moment ago
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has a backup named "Round trip"
    When Jordan downloads the backup
    Then Jordan should have a backup file that is not empty
    When Jordan deletes the backup "Round trip"
    Then Jordan should not see the backup "Round trip" in the backup list
    When Jordan uploads the backup file the browser just downloaded
    Then Jordan should see the new backup in the backup list

  # Every scenario that starts from "has just installed Home Assistant" gets a
  # never-set-up instance of its own for as long as it runs, and the run
  # replaces it afterwards (tests/bdd/instance-pool.ts). So these two and the
  # journey in onboarding/complete-onboarding.feature all onboard in one run.
  Scenario: A second new owner sets up a brand-new Home Assistant in the same run
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan keeps the suggested home location
    And Morgan keeps the suggested country
    And Morgan keeps analytics sharing turned off
    And Morgan finishes onboarding
    Then Morgan should land on the Overview dashboard, greeted as "Morgan Example"

  Scenario: A third new owner sets up a brand-new Home Assistant in the same run
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan keeps the suggested home location
    And Morgan keeps the suggested country
    And Morgan keeps analytics sharing turned off
    And Morgan finishes onboarding
    Then Morgan should land on the Overview dashboard, greeted as "Morgan Example"
