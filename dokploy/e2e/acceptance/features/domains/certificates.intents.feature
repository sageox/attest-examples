# UI: /dashboard/settings/certificates (Certificates; Application: Domains tab)
@surface-domains @P2
Feature: Custom certificates
  Bring your own TLS certificate, from a private CA or a wildcard bought
  elsewhere, and have Traefik serve it on a domain. Checked on the certificate
  Traefik presents to a visitor, not on the row in the list.
  "secure-demo-test.crt" is a long-lived self-signed suite file for
  "secure.demo.test"; the "renewed" pair is a second one for the same host.

  # Needs the instance's Traefik HTTPS port: the fixture publishes only Traefik's HTTP port today.
  # Certificate provider "None" leaves the choice to Traefik, which presents the uploaded certificate matching the host.
  @pending @intent-domains/custom-certificate-served
  Scenario: Jordan uploads a certificate and its key, turns on HTTPS for a domain, and visitors get that certificate from Traefik
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds the certificate "secure-demo" from the suite files "secure-demo-test.crt" and "secure-demo-test.key"
    Then Jordan should see "secure-demo" on the "Certificates" page with the expiry date of "secure-demo-test.crt"
    When Jordan adds the domain "secure.demo.test" on port "80" to "probe", with HTTPS on and the certificate provider "None"
    Then the app "probe" should answer over HTTPS on "secure.demo.test" with the certificate in "secure-demo-test.crt"
    And a request for "secure.demo.test" should be permanently redirected to "https://secure.demo.test/"

  # Needs the instance's Traefik HTTPS port: the fixture publishes only Traefik's HTTP port today.
  @pending @intent-domains/custom-certificate-replaced
  Scenario: Jordan replaces the certificate before it expires, and the domain presents the new one without a redeploy
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the certificate "secure-demo" from "secure-demo-test.crt" serving "secure.demo.test" on "probe"
    When Jordan replaces the certificate and key of "secure-demo" with the suite files "secure-demo-test-renewed.crt" and "secure-demo-test-renewed.key"
    Then the app "probe" should answer over HTTPS on "secure.demo.test" with the certificate in "secure-demo-test-renewed.crt"
    And Jordan should see "secure-demo" on the "Certificates" page with the expiry date of "secure-demo-test-renewed.crt"

  # Needs the instance's Traefik HTTPS port: the fixture publishes only Traefik's HTTP port today.
  @pending @intent-domains/custom-certificate-deleted
  Scenario: Jordan deletes the certificate, the domain stops presenting it, and it is gone after a reload
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the certificate "secure-demo" from "secure-demo-test.crt" serving "secure.demo.test" on "probe"
    When Jordan deletes the certificate "secure-demo"
    Then "secure.demo.test" should no longer be served over HTTPS with the certificate in "secure-demo-test.crt"
    When Jordan reloads the page
    Then Jordan should not see "secure-demo" on the "Certificates" page

  # Needs the instance's Traefik HTTPS port: the fixture publishes only Traefik's HTTP port today.
  @pending @restart @intent-domains/custom-certificate-after-traefik-restart
  Scenario: Jordan's domain still presents the uploaded certificate after Traefik restarts
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has the certificate "secure-demo" from "secure-demo-test.crt" serving "secure.demo.test" on "probe"
    When Traefik restarts
    Then the app "probe" should answer over HTTPS on "secure.demo.test" with the certificate in "secure-demo-test.crt"
