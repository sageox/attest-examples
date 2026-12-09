# UI: /config/general (Settings > System > General)
@surface-system-general @P2
Feature: General settings
  This is where I tell Home Assistant about my home: its name, where it is, my
  time zone, my units and currency, my country and my language. Every page
  should then show times, temperatures and prices the way I expect.

  # These settings belong to the whole installation, so the scenario runs alone
  # (it restarts Home Assistant, proving the settings survive it) and puts each
  # one back. Pages show times in each person's own time zone setting, which
  # follows the browser unless they choose the server's, so the time zone is
  # checked where Home Assistant keeps it.
  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail): on
  # a home with no country set, the regional Save fails ("invalid ISO 3166
  # formatted country at 'country'. Got None") and nothing is saved; the time
  # zone step fails. Choosing a country first would avoid it, but a country can
  # never be cleared again, so the scenario could not put the shared instance
  # back. Upstream: home-assistant/frontend#51409.
  @finding @intent-system-general/location-units @restart
  Scenario: Jordan changes the home's name, time zone, units and currency
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan changes the name of the home to "Lakeside Cabin"
    And Jordan changes the time zone to "Pacific/Auckland"
    And Jordan changes the unit system to "US customary"
    And Jordan changes the currency to "NZD"
    Then Jordan should see temperatures such as the "Outside Temperature" in "°F"
    When Home Assistant restarts
    Then the home name "Lakeside Cabin" should still be set after the restart
    And the time zone "Pacific/Auckland" should still be set after the restart
    And the currency "NZD" should still be set after the restart
    And Jordan should see temperatures such as the "Outside Temperature" in "°F"
    When Jordan puts the home's name, time zone, units and currency back the way they were
    Then Jordan should see temperatures such as the "Outside Temperature" in "°C"

  # The language here is the one Home Assistant itself speaks: the names it gives
  # entities, its notifications, its voice. It translates entity names when it
  # starts, hence the restarts. Each person's own pages follow the language in
  # their profile, so the screens Jordan reads stay in Jordan's language.
  # Home Assistant 2026.11 cannot clear a country once one is set (the picker
  # has no clear button; config/core/update rejects an empty country), and the
  # shared demo instance must keep having none: settings-home.intents.feature
  # relies on its "country has not been configured" repair. So this runs on a
  # Home Assistant of its own, set up in the scenario and thrown away after it,
  # and puts the country and language back the way setting up left them.
  @intent-system-general/country-language @restart
  Scenario: Jordan changes the country and the language
    Given Jordan has just installed Home Assistant and set it up as "Jordan Example"
    When Jordan changes the country to "Canada"
    And Jordan changes the language to "Français"
    And Home Assistant restarts
    Then the country "Canada" and the language "Français" should still be set after the restart
    And Home Assistant should call the sun's next dawn "Prochaine aube"
    When Jordan puts the country and the language back the way they were
    And Home Assistant restarts
    Then Home Assistant should call the sun's next dawn "Next dawn"
    And the country and the language should be back the way they were
