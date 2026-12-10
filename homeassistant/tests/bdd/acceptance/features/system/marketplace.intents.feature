# UI: /marketplace, /marketplace/repository/<id>, /marketplace/repositories (Settings > Marketplace)
@surface-marketplace @P2
Feature: Marketplace
  The Marketplace is where an owner finds community integrations, cards and
  themes and installs them without setting up anything else first. These are
  community projects, so the owner should know what they are getting.

  # Not runnable here: needs a GitHub account a human owns.
  # Browsing and installing need no account, but every install reads GitHub's
  # API under its anonymous limit (60 requests an hour per public address),
  # which ran out mid-run. Only a connected account lifts it, and connecting is
  # GitHub's device sign-in, which a person must complete. "Never opened" also
  # needs a new administrator per run: the first-run warning is per account.
  @pending @intent-marketplace/browse-install @touted-2026.11 @container-partial
  Scenario: Jordan finds and installs a community integration
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has never opened the Marketplace
    And a community integration named "Example Community Thermostat" is available
    When Jordan opens the Marketplace
    Then Jordan should be told community projects are not tested or supported by Home Assistant
    And Jordan should be able to browse but not install until agreeing
    When Jordan agrees and finds "Example Community Thermostat"
    And Jordan installs "Example Community Thermostat"
    Then the setup for "Example Community Thermostat" should open without a restart

  # Not runnable here: needs a GitHub account a human owns.
  # Adding a repository is refused outright without a connected account
  # (Home Assistant answers github_not_connected), and connecting is GitHub's
  # device sign-in, which a person must complete.
  @pending @intent-marketplace/custom-repo @container-partial
  Scenario: Jordan adds a repository that is not listed
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan adds the repository "example-org/example-thermostat"
    Then Jordan should see the repository "example-org/example-thermostat" in the list of repositories
    And Jordan should find "Example Community Thermostat" in the Marketplace

  # Not runnable here: needs a GitHub account a human owns.
  # Listing a repository's versions reads GitHub's API under its anonymous
  # limit (60 requests an hour per public address): "GitHub limit reached"
  # mid-run.
  # Only a connected account lifts it, through GitHub's device sign-in, which
  # a person must complete. The steps and driver are ready for when it is:
  # Scheduler component is a small community integration that sets itself up
  # with no questions; installing, updating and uninstalling each leave a
  # "restart required" repair, so the scenario ends by uninstalling and
  # restarting.
  @pending @restart @intent-marketplace/update-remove @container-partial
  Scenario: Jordan updates something they installed and is warned before removing it while in use
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has installed and set up the community integration "Scheduler component" from the Marketplace
    Then a newer version of "Scheduler component" should be available in the Marketplace
    When Jordan updates "Scheduler component" from the Marketplace
    Then Jordan should see the newer version of "Scheduler component" installed in the Marketplace
    When Jordan removes "Scheduler component" from the Marketplace
    Then Jordan should be warned that "Scheduler component" is still in use
    When Jordan cancels the removal in the Marketplace
    Then Jordan should still see "Scheduler component" installed in the Marketplace
    When Jordan deletes and uninstalls "Scheduler component" from the Marketplace
    And Home Assistant restarts
