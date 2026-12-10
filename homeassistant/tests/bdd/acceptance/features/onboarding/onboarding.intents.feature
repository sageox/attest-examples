# UI: /onboarding.html (Onboarding, first-run setup)
@surface-onboarding @P1
Feature: Onboarding
  A brand-new Home Assistant walks its owner through the first-run wizard.
  The owner creates an account, says where home is, chooses whether to share
  analytics and sees what was found, without touching a config file.

  # @intent-onboarding/greeted is executable in tests/bdd/acceptance/features/onboarding/first-visit.feature
  # @intent-onboarding/create-owner is executable in tests/bdd/acceptance/features/onboarding/complete-onboarding.feature

  # Every scenario below completes onboarding (or restores over it). Each one
  # holds a never-set-up instance of its own while it runs, and the run
  # replaces it afterwards (tests/bdd/instance-pool.ts), so all of them and
  # complete-onboarding.feature onboard in the same run.

  # Home Assistant takes the country from the place found, the units and
  # currency from that country, and the time zone from the device onboarding
  # runs on (the session browser, UTC here). The search goes from the browser
  # to OpenStreetMap, as it does for a person.
  #
  # Not replayed here: home-assistant/frontend#55534 (fixed in 2026.11.0,
  # frontend PR #55535), where locating the home with the crosshair left a
  # metric country on US customary units. The crosshair on this plain-HTTP
  # instance falls back to Home Assistant's own location detection, which
  # looks up the test machine's public IP: it cannot be pinned to Germany and
  # would put the machine's real location in the evidence.
  @intent-onboarding/location-units
  Scenario: Morgan sets where home is and gets the right time zone and units
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan searches for the home address "Berlin" and picks the first place found
    And Morgan keeps analytics sharing turned off
    And Morgan finishes onboarding
    Then Morgan should see the country "Germany", "Metric" units, the currency "Euro" and the device's own time zone in the general settings after onboarding

  # Sharing usage makes Home Assistant plan its first report to the analytics
  # service 15 minutes later. The last step turns sharing off again, long
  # before then, so this disposable instance never reports itself (the run
  # also replaces it right after the scenario).
  @intent-onboarding/analytics
  Scenario: Morgan chooses to share usage analytics and sees the choice kept
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan keeps the suggested home location
    And Morgan keeps the suggested country
    And Morgan chooses to share usage analytics
    And Morgan finishes onboarding
    Then Morgan should find usage analytics turned on in the analytics settings, as chosen during onboarding
    And the analytics options Morgan left off during onboarding should still be off
    When Morgan turns all analytics sharing off again

  # The old home is a set-up instance of this run: Morgan saves an automation
  # there, backs it up and downloads the backup, then restores it on a
  # never-set-up instance, the way someone moving to new hardware does.
  # Home Assistant decrypts a backup it holds the key to as it hands it over,
  # so the downloaded file needs no encryption key to restore.
  @intent-onboarding/restore
  Scenario: Morgan restores an old home from a backup instead of starting over
    Given Morgan is signed in to a Home Assistant with demo devices
    And Morgan has an automation named "Porch light at sunset"
    And Morgan has a backup named "Old home"
    And Morgan downloads the backup
    And Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan chooses to restore from a backup instead of creating a new smart home
    And Morgan uploads the backup of the old home that the browser downloaded
    And Morgan restores the old home from the uploaded backup
    And Morgan waits for Home Assistant to start again from the old home's backup
    And Morgan signs in with the owner account from the old home
    Then Morgan should see the automation "Porch light at sunset" from the old home in the automation list

  # "Garden hub" is a sidecar on the instance's network announcing an unpaired
  # HomeKit accessory over mDNS (ha/sidecars/), which Home Assistant offers
  # to set up with its HomeKit Device integration.
  @intent-onboarding/found-integrations @sidecar
  Scenario: Morgan sees the devices and services Home Assistant already found
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan keeps the suggested home location
    And Morgan keeps the suggested country
    And Morgan keeps analytics sharing turned off
    Then Morgan should see "HomeKit Device" among the devices and services Home Assistant found during onboarding
    When Morgan finishes onboarding
    Then Morgan should land on the Overview dashboard, greeted as "Morgan Example"
    And Morgan should see which integration the device "Garden hub" was matched to
