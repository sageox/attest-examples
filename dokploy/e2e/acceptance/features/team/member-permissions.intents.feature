# UI: /dashboard/settings/users (Users: Add permissions)
@surface-team @P1
Feature: Member permissions
  Owners decide which projects and services each member sees and what they may
  create or delete. A member sees exactly that, and the server refuses the rest.

  @pending @intent-team/project-access
  Scenario: Jordan gives Casey one project, and Casey sees only that one on Projects, on Home and in search
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has a second project named "Internal Tools"
    When Jordan gives Casey access to the project "Demo" and its services, and to nothing else
    And Casey signs in from their own browser
    Then Casey should see "Demo" but not "Internal Tools" on the "Projects" page
    And Casey's Home should count only the project "Demo"
    And searching for "Internal" should offer Casey nothing
    When Casey asks Dokploy's server directly for the project "Internal Tools"
    Then Casey should be refused

  @pending @intent-team/settings-toggles
  Scenario Outline: Casey reaches "<screen>" only once Jordan turns on "<permission>"
    Given Jordan is signed in to a Dokploy with a demo project
    When Casey signs in from their own browser
    And Casey opens "<screen>"
    Then Casey should be kept out of "<screen>"
    When Jordan turns on "<permission>" for Casey
    And Casey opens "<screen>"
    Then Casey should see <what> on "<screen>"

    Examples:
      | permission              | screen              | what                                                |
      | Access to Docker        | Docker              | the containers running on the server, with "probe" |
      | Access to Traefik Files | Traefik File System | Traefik's configuration files                       |
      | Access to SSH Keys      | SSH Keys            | a way to add an SSH key                             |
      | Access to Git Providers | Git                 | a way to connect a Git provider                     |

  # Each row checks a change, not a read. The other rows run in
  # member-permissions.feature; Registry waits for a registry sidecar, because
  # adding one logs in to it (registry.ts) and the owner's control needs that.
  @pending @intent-team/admin-screens-registry
  Scenario Outline: Casey is kept out of "<screen>" and refused when asking the server directly to <change>
    Given Casey is signed in as a member without admin rights
    When Casey opens "<screen>"
    Then Casey should be kept out of "<screen>"
    When Casey asks Dokploy's server directly to <change>
    Then Casey should be refused
    And nothing should have changed on "<screen>"

    Examples:
      | screen          | change                                           |
      | Registry        | add a registry named "private-registry"          |
