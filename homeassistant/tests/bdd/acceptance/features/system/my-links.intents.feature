# UI: /_my_redirect/<page> (My Home Assistant links)
@surface-my-links @P3
Feature: My Home Assistant links
  Docs and forum posts link to a page of the reader's own Home Assistant
  through a My link. Following one should land on the right page of their
  install, or say clearly why it cannot.

  @intent-my-links/follow-link
  Scenario: Jordan follows a My link from the docs and lands on the right page
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan follows a My Home Assistant link to the Backups page
    Then Jordan should see Backups

  # The app (add-on) store needs Home Assistant OS; this install is Home
  # Assistant Container.
  @intent-my-links/unsupported
  Scenario: Jordan follows a My link to something this install does not have
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan follows a My Home Assistant link to a page this install does not have
    Then Jordan should be told this Home Assistant does not support that My Home Assistant link
    And Jordan should not be left on a blank page by the My Home Assistant link
