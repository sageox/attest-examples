# UI: /config/info (Settings > About)
@surface-about @P3
Feature: About
  About says which version of Home Assistant is running and where to go for
  help. It is the first place an owner looks before asking for support.

  @intent-about/version
  Scenario: Jordan sees which version of Home Assistant is running
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens About in Settings
    Then Jordan should see on About the version of Home Assistant that is running

  # About's documentation link is the Home Assistant logo; the community forum
  # is "Help" and the issue tracker is "Bug reports".
  @intent-about/get-help
  Scenario: Jordan gets to the docs, forum and issue tracker from About
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens About in Settings
    Then Jordan should see About's links to the documentation, the community forum and the issue tracker
    When Jordan follows About's link to the documentation
    Then Jordan should be on the Home Assistant documentation that About linked to
