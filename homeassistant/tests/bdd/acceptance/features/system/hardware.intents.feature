# UI: /config/hardware (Settings > System > Hardware)
@surface-hardware @P3
Feature: Hardware
  Hardware shows what Home Assistant is running on and what is plugged in.
  The owner wants to check the board's load and see whether a USB stick is
  detected.

  # Home Assistant OS in a VM: its board is generic-aarch64, a supported board.
  @intent-hardware/board @supervised
  Scenario: Jordan sees their board and how hard it is working
    Given Jordan is signed in to Home Assistant OS
    When Jordan opens Hardware
    Then Jordan should see the name of the board
    And Jordan should see the board's CPU and memory use

  @intent-hardware/all-hardware @supervised
  Scenario: Jordan sees all detected hardware such as a USB stick
    Given Jordan is signed in to Home Assistant OS
    And a USB stick is plugged in to the machine running Home Assistant
    When Jordan opens Hardware
    And Jordan chooses to see all hardware
    Then Jordan should see the USB stick in the list of hardware
