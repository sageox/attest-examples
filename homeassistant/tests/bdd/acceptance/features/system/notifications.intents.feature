# UI: (sidebar Notifications)
@surface-notifications @P2
Feature: Notifications
  Home Assistant leaves short messages for the household when something
  needs a look. The owner wants to read them, clear the ones that are done
  and jump to the page that fixes a problem.

  @intent-notifications/see-dismiss
  Scenario: Jordan sees a notification and dismisses it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant has raised a notification titled "Welcome home"
    When Jordan opens the notifications
    Then Jordan should see the notification "Welcome home" in the notifications
    When Jordan dismisses the notification "Welcome home"
    Then Jordan should not see the notification "Welcome home" in the notifications
    When Jordan reloads the page
    Then Jordan should still not see the notification "Welcome home" in the notifications after the reload

  @intent-notifications/follow
  Scenario: Jordan follows a notification to the page that fixes the problem
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant has raised a notification titled "New device found" that points to Devices & services
    When Jordan opens the notifications
    And Jordan follows the link in the notification "New device found"
    Then Jordan should land on Devices & services
