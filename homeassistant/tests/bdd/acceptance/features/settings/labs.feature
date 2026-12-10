Feature: Home Assistant Labs
  Labs lets an owner try a preview feature and turn it off again, without
  restarting Home Assistant.

  # Touted in 2025.12 as "Home Assistant Labs"; Winter mode is its built-in preview.
  Scenario: An owner tries Winter mode and turns it off again without a restart
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan turns on the "Winter mode" preview in Labs
    Then Jordan should see snow falling on the screen
    When Jordan turns off the "Winter mode" preview in Labs
    Then Jordan should see the snow stop
