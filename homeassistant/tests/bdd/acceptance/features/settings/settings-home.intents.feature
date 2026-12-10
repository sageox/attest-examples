# UI: /config/dashboard (Settings)
@surface-settings-home @P2
Feature: Settings home
  Settings is the front door to everything I can change in Home Assistant. It
  should tell me what needs my attention first, and let me type my way to the
  setting I want instead of hunting through menus.

  # Draws on the 2024.10 "The source of a repair" headline: a repair names who raised it.
  # The demo integration raises no repair of its own on 2026.11; Home Assistant
  # raises this one for any home whose country was never set.
  @intent-settings-home/attention @touted-2024.10
  Scenario: Jordan sees what needs attention as soon as Settings opens
    Given Jordan is signed in to a Home Assistant with demo devices
    And nobody has set the home's country, so Home Assistant has raised a repair about it
    When Jordan opens Settings
    Then Jordan should see the repair "The country has not been configured" at the top of Settings, without opening any other page
    When Jordan opens the repair "The country has not been configured" from Settings
    Then Jordan should see that the repair was reported by "Home Assistant Core Integration"

  # The search opens from the magnifier in Settings' top bar, the same search
  # the keyboard shortcut opens; the session cannot press a shortcut key.
  @intent-settings-home/find-setting @touted-2026.2
  Scenario: Jordan finds a setting by searching for it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan searches for "network" from Settings
    Then Jordan should see the Network settings page in the Settings search results
    When Jordan opens the Network settings page from the Settings search results
    Then Jordan should land on the Network settings page
    When Jordan searches for "kitchen" from Settings
    Then Jordan should see matching devices, entities and areas in the Settings search results
