Feature: Notifications

  Scenario: Ada dismisses her notifications
    Given Ada is at a fresh Omarchy desktop
    And Ada has two notifications on screen
    When Ada dismisses the last notification
    Then Ada sees 1 notification
    When Ada dismisses all notifications
    Then Ada sees 0 notifications
