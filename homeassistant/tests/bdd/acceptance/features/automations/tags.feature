Feature: Tags
  A tag (an NFC sticker or a QR code) starts an automation when a phone
  scans it. Settings > Tags registers the tag and starts that automation.

  Scenario: An owner makes scanning a tag open the garage door
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Garage Door"
    When Jordan adds a tag named "Car keys"
    And Jordan creates an automation from the tag that opens the "Garage Door"
    Then Jordan should see the saved automation in the automation list
    When Jordan scans the tag
    Then Jordan should see the "Garage Door" is open
    And Jordan should see in the automation's last run that scanning the tag started it and the cover was opened
