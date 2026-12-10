# UI: /config/apps/repositories, /config/apps/available, /config/app/<slug>, the Home Assistant OS console (Home Assistant OS)
@surface-config-access @docs
Feature: Home Assistant OS, as the docs describe it
  On Home Assistant OS the owner adds and removes app repositories and, when
  locked out, resets the owner's password from the machine's own console.

  # https://www.home-assistant.io/common-tasks/os/apps/
  # "You can only remove a repository if none of its apps are installed."
  # "Example apps" is the suite's app forge (ha/haos/forge): one repository
  # per run, so this scenario adds and removes its own.
  @intent-docs-app-repository-removal @supervised
  Scenario: Jordan removes an app repository he added, once none of its apps is installed
    Given Jordan is signed in to Home Assistant OS
    And Jordan has installed the app "Example app"
    When Jordan tries to remove the app repository "Example apps"
    Then Jordan should be told the repository cannot be removed while an app from it is installed
    And Jordan should see the repository "Example apps" in the list of app repositories
    When Jordan uninstalls the app "Example app"
    And Jordan removes the app repository "Example apps"
    Then Jordan should no longer see the repository "Example apps" in the list of app repositories
    And Jordan should no longer find "Example app" among the available apps

  # https://www.home-assistant.io/docs/locked_out/#to-reset-an-owners-password-via-console
  # "You cannot recover an owner password from within Home Assistant."
  # Not runnable here: the reset happens at the machine's console (the `ha >`
  # prompt), and the suite's VM sends its console to a log file only
  # (scripts/haos.sh `-serial file:`), with no executor that types on it.
  # The app terminal is no substitute: the docs say `auth` is not a command
  # there, and an owner who is locked out cannot open it.
  @intent-docs-owner-password-console @supervised @pending
  Scenario: Jordan forgot the owner's username and password and gets back in from the console
    Given Jordan's Home Assistant OS has an automation named "Porch light at sunset"
    And Jordan has forgotten the owner's username and password
    When Jordan lists the users at the Home Assistant OS console
    Then Jordan should see the owner's username in the list
    When Jordan resets the owner's password at the console, choosing the owner from the list
    And Jordan signs in to Home Assistant OS with the new password
    Then Jordan should see the automation "Porch light at sunset" from before in the automation list
