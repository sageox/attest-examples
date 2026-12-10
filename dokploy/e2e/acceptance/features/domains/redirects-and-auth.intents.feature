# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=advanced (Application: Advanced tab, Redirects and Security; Domains tab, Middlewares)
@surface-domains @P2
Feature: Redirects, basic auth and middlewares
  Send www visitors to the bare domain, put an app behind a password, or add a
  Traefik middleware to a domain, and take each away again. Checked on the
  responses Traefik sends.

  # The preset rewrites to https; with no certificate here, the check reads the
  # redirect itself rather than following it.
  @pending @intent-domains/redirect-to-non-www
  Scenario: Jordan sends www visitors to the bare domain, and removing the redirect lets the www host answer again
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has added the domain "www.probe.demo.test" on port "80" to "probe"
    When Jordan adds the redirect preset "Redirect to non-www" to "probe"
    Then a request for "www.probe.demo.test" should be permanently redirected to "https://probe.demo.test/"
    And the app "probe" should answer on "probe.demo.test"
    When Jordan removes that redirect from "probe"
    Then the app "probe" should answer on "www.probe.demo.test"

  @pending @intent-domains/basic-auth
  Scenario: Jordan puts the app behind a username and password, and only visitors who give them get in
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan protects "probe" with the username "demo-viewer" and the password "correct-horse-battery"
    Then a request for "probe.demo.test" without credentials should be refused as unauthorized
    And the app "probe" should answer on "probe.demo.test" to "demo-viewer" with the password "correct-horse-battery"
    When Jordan removes the protection for "demo-viewer" from "probe"
    Then the app "probe" should answer on "probe.demo.test"

  # A domain names a middleware; the domain form says it must already be defined
  # in Traefik's configuration, so the setup defines one there first.
  @pending @intent-domains/middleware
  Scenario: Jordan adds a Traefik middleware to a domain and its responses carry the middleware's header
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has defined the middleware "demo-headers" in Traefik's file configuration, adding the header "X-Demo-Served-By: traefik"
    When Jordan adds the middleware "demo-headers@file" to the domain "probe.demo.test" of "probe"
    Then responses from "probe.demo.test" should carry the header "X-Demo-Served-By" set to "traefik"
    When Jordan removes the middleware "demo-headers@file" from the domain "probe.demo.test" of "probe"
    Then responses from "probe.demo.test" should no longer carry the header "X-Demo-Served-By"
