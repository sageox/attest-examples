Feature: Opening the notification history

  @control @notification-history
  Scenario: Ada opens the notification history once
    Given Ada is at a fresh Omarchy desktop
    And Ada has two notifications in her notification history
    When Ada opens the notification history
    Then Ada sees 2 notifications

  @bug @notification-history
  Scenario: Ada opens the notification history twice
    Given Ada is at a fresh Omarchy desktop
    And Ada has two notifications in her notification history
    When Ada opens the notification history
    And Ada opens the notification history again
    Then Ada sees 2 notifications
