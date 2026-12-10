# UI: /dashboard/docker?tab=containers (Docker: Containers)
@surface-observability @P2
Feature: Docker containers
  An operator looks at the raw containers on the server to see what is really
  running, and reaches into one without going through its service page.

  @pending @intent-observability/docker-containers-state
  Scenario: Jordan sees probe and demo-db running on the Docker page, and probe gone from it after stopping it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Docker"
    Then Jordan should see a running container for "probe" and for "demo-db"
    When Jordan stops "probe"
    And Jordan opens "Docker"
    Then Jordan should see no running container for "probe"
    And Jordan should see a running container for "demo-db"

  @pending @intent-observability/docker-container-upload
  Scenario: Jordan uploads a file into probe's running container from the Docker page and the app has it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan uploads the file "price-list.txt" containing "widget 4.20" to "/tmp" in the container of "probe"
    Then the app "probe" should have the file "/tmp/price-list.txt" containing "widget 4.20"
