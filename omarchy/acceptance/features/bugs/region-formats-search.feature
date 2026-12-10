Feature: Finding a region setting by its English name

  @control @region-formats-search
  Scenario: Ada finds Icelandic in the Language picker
    Given Ada is at a fresh Omarchy desktop
    When Ada searches the Region "Language" picker for "Icelandic"
    Then Ada sees a match in the picker

  @bug @region-formats-search
  Scenario: Ada finds Icelandic in the Formats picker
    Given Ada is at a fresh Omarchy desktop
    When Ada searches the Region "Formats" picker for "Icelandic"
    Then Ada sees a match in the picker
