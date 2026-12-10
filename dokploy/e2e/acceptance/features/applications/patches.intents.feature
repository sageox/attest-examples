# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=patches (Application: Patches tab)
@surface-applications @P3
Feature: Application patches
  Change a file of the repository at build time without committing it, and have
  every later build include the change until the patch is switched off.

  # Needs the Git server sidecar: the Patches tab is offered only for Git sources.
  @pending @intent-applications/patch-applied @sidecar-git
  Scenario: Jordan patches a file of the repository and the deployed app serves the patched version
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an application "site" deployed from the Git server repository "demo/site" on "site.demo.test"
    When Jordan patches the file "index.html" of "site" so the page says "hello from a patch"
    And Jordan deploys "site" and waits until it is running
    Then the app "site" should answer on "site.demo.test" with a page containing "hello from a patch"

  # Needs the Git server sidecar.
  @pending @intent-applications/patch-switched-off @sidecar-git
  Scenario: Jordan switches a patch off and the next build uses the repository's own file again
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an application "site" deployed from the Git server repository "demo/site" with a patch to "index.html" that says "hello from a patch"
    When Jordan switches off the patch to "index.html" of "site"
    And Jordan deploys "site" and waits until it is running
    Then the app "site" should answer on "site.demo.test" with a page containing "hello from demo/site"
