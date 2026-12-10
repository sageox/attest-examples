# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=domains (Application: Domains tab, as a member)
@surface-domains @P1
Feature: What a member may do with domains
  A member given an app can put it on a host name and take it off again. They
  must not reach the domains of apps they were not given, or take over a host
  another app already answers on.

  @pending @intent-domains/member-adds-own-domain
  Scenario: Casey adds a domain to the app she was given, the app answers on it, and removing it takes the app off that host
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    When Casey adds the domain "casey.demo.test" on port "80" to "probe"
    Then the app "probe" should answer on "casey.demo.test"
    When Casey deletes the domain "casey.demo.test" from "probe"
    Then the app "probe" should not answer on "casey.demo.test"

  @pending @intent-domains/member-other-app-domains-refused
  Scenario: Casey asks the server directly to add or delete a domain on an app she was not given, is refused, and that app's hosts are unchanged
    Given Casey is signed in as a member without admin rights
    And Casey has been given access to "probe" only
    And Jordan has a second probe application "probe-two" running in "Demo"
    And the app "probe-two" has the domain "probe-two.demo.test"
    When Casey asks Dokploy's server directly to add the domain "casey-two.demo.test" to "probe-two"
    Then Casey should be refused
    And the app "probe-two" should not answer on "casey-two.demo.test"
    When Casey asks Dokploy's server directly to delete the domain "probe-two.demo.test" from "probe-two"
    Then Casey should be refused
    And the app "probe-two" should answer on "probe-two.demo.test"
