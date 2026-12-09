# UI: /config/network (Settings > System > Network)
@surface-network @P2
Feature: Network
  This is how Home Assistant is reached: its web server port, the addresses I
  use inside and outside my home, the reverse proxy in front of it, and which
  of the computer's network connections it listens on. A wrong value here can
  lock me out, so changes must be safe and must stick.

  # The container has to publish both ports (or use host networking) for this to be provable.
  # The wrong port is one nothing outside can reach, so the five-minute fallback is what saves Jordan.
  # Here a forwarder beside the container publishes port 8196 and nothing
  # publishes 8197. Saving restarts Home Assistant; the scenario puts the
  # port back at the end.
  @intent-network/port @touted-2026.8 @restart @sidecar
  Scenario: Jordan changes the web server port and gets back in, or the old port is put back
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan changes the web server port to "8196" and saves, which restarts Home Assistant
    Then Jordan should be able to sign in on the port "8196" without being told the sign-in request is invalid
    When Jordan confirms the new web server settings
    And Jordan changes the web server port to "8197", which nothing outside can reach, and saves
    And Jordan cannot reach Home Assistant on the port "8197" to confirm the new settings
    Then after five minutes Home Assistant should restore the previous port "8196" and restart
    And Jordan should be able to sign in on the port "8196" again
    When Jordan puts the web server port back to "8123"

  # The addresses belong to the whole installation, so the scenario clears them
  # again at the end.
  # Known failure on Home Assistant 2026.11.0 (@finding, expected to fail):
  # after Save, the card shows the local address as "Automatic" again, and once
  # the Internet address is saved too, the check "both addresses shown" fails.
  @finding @intent-network/urls @restart
  Scenario: Jordan sets the addresses Home Assistant uses inside and outside the home
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan sets the address for use inside the home to "http://homeassistant.local:8123"
    And Jordan sets the address for use outside the home to "https://home.example.org"
    Then Jordan should see both addresses in the network settings
    When Home Assistant restarts
    Then both addresses should still be set after the restart
    When Jordan clears both addresses again

  # Saving the web server settings restarts Home Assistant, which then asks to
  # keep them (or reverts them by itself a few minutes later). Trusting a proxy
  # also means trusting the X-Forwarded-For header it adds.
  @intent-network/proxy @restart
  Scenario: Jordan configures the reverse proxy settings and they are kept
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds the trusted proxy "192.0.2.10" to the web server settings and saves
    And Jordan confirms the new web server settings
    And Jordan reloads the page
    Then the trusted proxy "192.0.2.10" should still be listed after the reload
    When Jordan removes the trusted proxy "192.0.2.10" and saves
    And Jordan confirms the new web server settings
    And Jordan reloads the page
    Then Jordan should not see the trusted proxy "192.0.2.10" in the web server settings after the reload

  # The container usually has one adapter, so choosing between several is only partly provable.
  # Here "only eth0" is the one choice there is; the scenario lets Home Assistant
  # choose automatically again at the end, as the fixture starts.
  @intent-network/adapters @container-partial @restart
  Scenario: Jordan picks which network adapters Home Assistant uses
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan picks only the network adapter "eth0" for Home Assistant to use
    Then Jordan should see only the network adapter "eth0" chosen in the network settings
    When Home Assistant restarts
    Then the network adapter "eth0" should still be the only one chosen after the restart
    And Jordan should still be able to reach Home Assistant
    When Jordan lets Home Assistant choose its network adapters automatically again
