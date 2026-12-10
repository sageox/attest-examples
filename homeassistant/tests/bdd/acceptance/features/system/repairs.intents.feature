# UI: /config/repairs (Settings > System > Repairs)
@surface-repairs @P2
Feature: Repairs
  Repairs is where Home Assistant says what needs the owner's attention.
  The owner wants to fix a problem or set it aside, and to hand over the
  system details when asking for help.

  # Home Assistant raises a repair only when something really goes wrong: here
  # an automation calling an action no integration provides (a repair it can
  # fix) and a sensor group averaging a temperature with a humidity (one it
  # cannot, which the owner can only ignore).
  @intent-repairs/fix-ignore
  Scenario: Jordan fixes one repair and ignores another
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant has raised a repair because the automation "Porch chime" uses an unknown action
    And Home Assistant has raised a repair because the sensor group "Outdoor mix" mixes a temperature with a humidity
    When Jordan opens the repairs
    Then Jordan should see the repair for the automation "Porch chime" in the repairs list
    When Jordan fixes the repair for the automation "Porch chime"
    Then Jordan should not see the repair for the automation "Porch chime" in the repairs list
    When Jordan ignores the repair for the sensor group "Outdoor mix"
    Then Jordan should not see the repair for the sensor group "Outdoor mix" in the repairs list
    When Jordan shows the ignored repairs
    Then Jordan should see the repair for the sensor group "Outdoor mix" in the repairs list

  @intent-repairs/system-info
  Scenario: Jordan copies system information for a bug report
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the system information
    And Jordan copies the system information
    Then the copied text should name the version of Home Assistant that is running

  @intent-repairs/startup
  Scenario: Jordan sees which integrations slow down startup
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the integration startup times
    Then Jordan should see the integrations that started
    And Jordan should see how long each integration took to start
