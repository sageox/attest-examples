# UI: /config/tags (Settings > Tags)
@surface-tags @P3
Feature: Tags
  A tag is a small sticker or card I can tap with my phone to make something
  happen at home. I give each one a name, then choose what it does.

  # Adding and naming a tag needs no phone; only scanning one does.
  @intent-tags/add-tag @container-partial
  Scenario: Jordan adds a tag and gives it a name
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds a tag named "Front door fob"
    Then Jordan should see the tag in the tag list
    When Jordan reloads the page
    Then Jordan should see the tag in the tag list

  # @intent-tags/automate is executable in tests/bdd/acceptance/features/automations/tags.feature
