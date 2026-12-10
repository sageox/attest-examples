# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=domains (Application: Domains tab)
@surface-domains @P1
Feature: Application domains
  Put the app on a host name and reach it through this server's Traefik. A
  domain counts when the app answers on it, not when its row shows in the list.
  HTTPS and Let's Encrypt need public DNS and are left out.

  # Application domains reach Traefik through its file provider, so they apply
  # without a redeploy; the redeploy afterwards checks they are not lost.
  @intent-domains/add-and-reach
  Scenario: Jordan adds a domain to the app and reaches the app on it, before and after a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "hello.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "hello.demo.test"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should answer on "hello.demo.test"

  # The domains changed below are ones each scenario adds first, so probe's own
  # domain stays as the other scenarios on this instance expect. Each one answers
  # before it is changed, so "no longer answers" cannot pass on a domain that
  # never worked.
  @intent-domains/edit-host
  Scenario: Jordan changes the domain's host and the app answers on the new host only
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "before.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "before.demo.test"
    When Jordan changes the host of the domain "before.demo.test" of "probe" to "after.demo.test"
    Then the app "probe" should answer on "after.demo.test"
    And the app "probe" should not answer on "before.demo.test"

  @intent-domains/delete
  Scenario: Jordan deletes a domain and the app stops answering on it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "short-lived.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "short-lived.demo.test"
    When Jordan deletes the domain "short-lived.demo.test" from "probe"
    Then the app "probe" should not answer on "short-lived.demo.test"
    When Jordan reloads the page
    Then Jordan should not see the domain "short-lived.demo.test" on "probe"

  @intent-domains/disable-enable
  Scenario: Jordan switches a domain off, the app stops answering on it, and switching it back on restores it unchanged
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the domain "switchable.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "switchable.demo.test"
    When Jordan disables the domain "switchable.demo.test" of "probe"
    Then the app "probe" should not answer on "switchable.demo.test"
    When Jordan reloads the page
    Then Jordan should still see the domain "switchable.demo.test" on "probe", switched off
    When Jordan enables the domain "switchable.demo.test" of "probe"
    Then the app "probe" should answer on "switchable.demo.test"

  # A generated name embeds the server IP from the Web Server settings. This
  # Dokploy is reached on a private address, so Jordan sets that address first,
  # as the domain dialog's own warning asks; the name then resolves through
  # sslip.io to this instance's Traefik.
  @intent-domains/generated-domain
  Scenario: Jordan generates a free domain for the app and the app answers on it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan sets the server IP to the address this Dokploy is reached on
    And Jordan adds a generated domain on port "80" to "probe"
    Then Jordan should see a generated host for "probe" ending in ".sslip.io"
    And the app "probe" should answer on the generated host
