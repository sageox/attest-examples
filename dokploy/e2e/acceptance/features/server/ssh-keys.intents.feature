# UI: /dashboard/settings/ssh-keys (SSH Keys)
@surface-server @P2
Feature: SSH keys
  An operator keeps one SSH key in Dokploy and uses it to reach their other
  servers, without copying private keys around.

  # Needs the second host, reachable over SSH.
  @pending @sidecar-host2 @intent-server/ssh-key-reaches-host
  Scenario: Jordan generates a key pair, puts its public key on a second host, and Dokploy reaches that host with it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan generates the SSH key "ops-key"
    And the public key of "ops-key" is added to the authorized keys of the second host
    And Jordan adds the second host as the server "edge-1" using "ops-key"
    Then Jordan should see "edge-1" pass its connection check
