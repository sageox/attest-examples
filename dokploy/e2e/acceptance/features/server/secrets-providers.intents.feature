# UI: /dashboard/settings/secrets (Secrets Providers; Application: Environment tab)
@surface-server @P2
Feature: External secrets providers
  Keep secrets in HashiCorp Vault and reference them from a service's
  variables, so Dokploy fetches the value at deploy time and never stores it.
  Checked in the running app, where the secret has to arrive.

  # Needs the Vault sidecar, a dev-mode Vault the suite seeds per scenario.
  @pending @sidecar-vault @intent-server/vault-connect
  Scenario: Jordan connects Vault, a wrong token fails the connection test with the reason, and the right one passes
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan tests a Vault provider for the test Vault with the token "not-the-token"
    Then Jordan should be told the connection failed, with the reason
    When Jordan adds the Vault provider "team-vault" for the test Vault, enabled for "Demo"
    And Jordan tests the connection of "team-vault"
    Then Jordan should be told the connection to "team-vault" works

  # Needs the Vault sidecar, a dev-mode Vault the suite seeds per scenario.
  @pending @sidecar-vault @intent-server/vault-secret-reaches-app
  Scenario: Jordan references a Vault secret in the app's variables, deploys, and the app sees the secret while Dokploy keeps only the reference
    Given Jordan is signed in to a Dokploy with a demo project
    And the test Vault holds "API_TOKEN" set to "token-one-not-real" at "demo/probe"
    And Jordan has the Vault provider "team-vault" for the test Vault, enabled for "Demo"
    When Jordan sets the variable "API_TOKEN" to "${{vault.team-vault.demo/probe:API_TOKEN}}" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "API_TOKEN" set to "token-one-not-real"
    When Jordan reloads the page
    Then Jordan should see "API_TOKEN" set to "${{vault.team-vault.demo/probe:API_TOKEN}}" in the environment of "probe"

  # Needs the Vault sidecar. Secrets are read at deploy time, so a running app keeps the old value.
  @pending @sidecar-vault @intent-server/vault-rotation
  Scenario: Jordan rotates the secret in Vault, the running app keeps the old value, and the next deploy picks up the new one
    Given Jordan is signed in to a Dokploy with a demo project
    And the test Vault holds "API_TOKEN" set to "token-one-not-real" at "demo/probe"
    And Jordan has the Vault provider "team-vault" for the test Vault, enabled for "Demo"
    When Jordan sets the variable "API_TOKEN" to "${{vault.team-vault.demo/probe:API_TOKEN}}" on "probe"
    And Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "API_TOKEN" set to "token-one-not-real"
    When "API_TOKEN" at "demo/probe" is changed to "token-two-not-real" in the test Vault
    Then the app "probe" should see "API_TOKEN" set to "token-one-not-real"
    When Jordan deploys "probe" and waits until it is running
    Then the app "probe" should see "API_TOKEN" set to "token-two-not-real"

  # Needs the Vault sidecar. Dokploy resolves every reference before it touches
  # the running service, so a bad one should fail the deploy and change nothing.
  @pending @sidecar-vault @intent-server/vault-unresolved-reference
  Scenario Outline: Jordan deploys with a Vault reference Dokploy cannot resolve, is told why, and the running app keeps its values
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second project named "Internal Tools"
    And the test Vault holds "API_TOKEN" set to "token-one-not-real" at "demo/probe"
    And Jordan has the Vault provider "team-vault" for the test Vault, enabled for "Demo"
    And Jordan has the Vault provider "tools-vault" for the test Vault, enabled only for "Internal Tools"
    And the app "probe" has the variable "GREETING" set to "before the bad reference"
    When Jordan sets the variable "API_TOKEN" to "<reference>" on "probe"
    And Jordan deploys "probe" and waits until the deployment fails
    Then Jordan should see the latest deployment of "probe" marked as failed, with a log saying <reason>
    And the app "probe" should see "GREETING" set to "before the bad reference"

    Examples:
      | reference                                       | reason                                                |
      | ${{vault.no-such-vault.demo/probe:API_TOKEN}}   | no provider named no-such-vault exists                |
      | ${{vault.tools-vault.demo/probe:API_TOKEN}}     | tools-vault is not enabled for this project           |
      | ${{vault.team-vault.demo/probe:NO_SUCH_FIELD}}  | demo/probe in team-vault has no field NO_SUCH_FIELD   |

  @pending @intent-server/vault-member-refused
  Scenario: Casey is kept out of Secrets and refused adding a provider, and no provider is created
    Given Casey is signed in as a member without admin rights
    When Casey opens "Secrets"
    Then Casey should be kept out of "Secrets"
    When Casey asks Dokploy's server directly to add a Vault provider named "casey-vault"
    Then Casey should be refused
    And Jordan should not see "casey-vault" on the "Secrets" page
