# UI: /dashboard/project/<id>/environment/<id>/services/application/<id>?tab=general (Application: General tab)
@surface-applications @P1
Feature: Application source, build and lifecycle
  Tell Dokploy where the app's code comes from and how to build it, then run,
  stop and start it. Each scenario ends at the app answering through Traefik,
  not at the toast that says it deployed.

  @pending @intent-applications/stopped-survives-restart @restart
  Scenario: Jordan stops the app and it is still stopped after Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan stops "probe"
    And Dokploy restarts
    Then Jordan should see "probe" as stopped
    And the app "probe" should not answer on "probe.demo.test"
    When Jordan starts "probe"
    Then the app "probe" should answer on "probe.demo.test"

  # Needs the Git server sidecar, holding the suite's sample repository "demo/site".
  @pending @intent-applications/local-git-deploy @sidecar-git
  Scenario: Jordan deploys from a Git server on the network and the built site answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    And the Git server has the sample repository "demo/site"
    When Jordan adds an application "site" to "Demo"
    And Jordan sets "site" to deploy from the Git server repository "demo/site", branch "main"
    And Jordan sets the build type of "site" to "Dockerfile"
    And Jordan adds the domain "site.demo.test" on port "80" to "site"
    And Jordan deploys "site" and waits until it is running
    Then the app "site" should answer on "site.demo.test" with a page containing "hello from demo/site"

  # Needs the Git server sidecar. Rebuild reuses the code already fetched; only
  # Deploy downloads new commits, which is easy to mix up.
  @pending @intent-applications/push-deploy-vs-rebuild @sidecar-git
  Scenario: Jordan pushes a change, Rebuild keeps the old code, and Deploy ships the push
    Given Jordan is signed in to a Dokploy with a demo project
    And Jordan has an application "site" deployed from the Git server repository "demo/site" on "site.demo.test"
    When a new commit to "demo/site" changes the page to "hello from the second commit"
    And Jordan rebuilds "site" and waits until it is running
    Then the app "site" should answer on "site.demo.test" with a page containing "hello from demo/site"
    When Jordan deploys "site" and waits until it is running
    Then the app "site" should answer on "site.demo.test" with a page containing "hello from the second commit"

  # Needs the Git server sidecar, serving the private repository over SSH.
  @pending @intent-applications/private-git-ssh-key @sidecar-git
  Scenario: Jordan deploys a private repository over SSH with a key made in Dokploy
    Given Jordan is signed in to a Dokploy with a demo project
    And the Git server has the private sample repository "demo/private-site"
    When Jordan creates the SSH key "deploy-key" in Dokploy
    And the Git server trusts the public half of "deploy-key" for "demo/private-site"
    And Jordan adds an application "private-site" to "Demo"
    And Jordan sets "private-site" to deploy from the SSH URL of "demo/private-site" with the key "deploy-key"
    And Jordan sets the build type of "private-site" to "Dockerfile"
    And Jordan adds the domain "private-site.demo.test" on port "80" to "private-site"
    And Jordan deploys "private-site" and waits until it is running
    Then the app "private-site" should answer on "private-site.demo.test" with a page containing "hello from demo/private-site"

  # Needs outbound internet: it clones Dokploy's public examples repository, as
  # Dokploy's own deploy tests do. The example picks its own port, so this checks
  # the clone, the build and the running container.
  @pending @intent-applications/public-git-url
  Scenario: Jordan deploys from a public Git URL and the built app is running
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "astro-example" to "Demo"
    And Jordan sets "astro-example" to deploy from the Git URL "https://github.com/Dokploy/examples.git", branch "main", build path "/astro"
    And Jordan sets the build type of "astro-example" to "Nixpacks"
    And Jordan deploys "astro-example" and waits until it is running
    Then the deployment log of "astro-example" should show the repository cloned and the build finished
    And the app "astro-example" should be running

  # Uploading a zip starts a deployment straight away, so the build type and
  # domain are set first.
  @pending @intent-applications/zip-dockerfile
  Scenario: Jordan uploads a zip with a Dockerfile and the built app answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "zip-dockerfile" to "Demo"
    And Jordan sets the build type of "zip-dockerfile" to "Dockerfile"
    And Jordan adds the domain "zip-dockerfile.demo.test" on port "80" to "zip-dockerfile"
    And Jordan uploads the zip "dockerfile-site.zip" to "zip-dockerfile" and waits until it is running
    Then the app "zip-dockerfile" should answer on "zip-dockerfile.demo.test" with a page containing "built from a Dockerfile"

  # The builder pulls its images from public registries.
  @pending @intent-applications/zip-nixpacks
  Scenario: Jordan uploads a zip of a small Node app, Nixpacks builds it, and it answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "zip-nixpacks" to "Demo"
    And Jordan sets the build type of "zip-nixpacks" to "Nixpacks"
    And Jordan adds the domain "zip-nixpacks.demo.test" on port "3000" to "zip-nixpacks"
    And Jordan uploads the zip "node-hello.zip" to "zip-nixpacks" and waits until it is running
    Then the app "zip-nixpacks" should answer on "zip-nixpacks.demo.test" with a page containing "hello from node"

  # The builder pulls its images from public registries.
  @pending @intent-applications/zip-railpack
  Scenario: Jordan uploads a zip of a small Node app, Railpack builds it, and it answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "zip-railpack" to "Demo"
    And Jordan sets the build type of "zip-railpack" to "Railpack"
    And Jordan adds the domain "zip-railpack.demo.test" on port "3000" to "zip-railpack"
    And Jordan uploads the zip "node-hello.zip" to "zip-railpack" and waits until it is running
    Then the app "zip-railpack" should answer on "zip-railpack.demo.test" with a page containing "hello from node"

  # The builder pulls its images from public registries.
  @pending @intent-applications/zip-buildpacks
  Scenario: Jordan uploads a zip of a small Node app, Heroku buildpacks build it, and it answers on its domain
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "zip-buildpacks" to "Demo"
    And Jordan sets the build type of "zip-buildpacks" to "Heroku Buildpacks"
    And Jordan adds the domain "zip-buildpacks.demo.test" on port "3000" to "zip-buildpacks"
    And Jordan uploads the zip "node-hello.zip" to "zip-buildpacks" and waits until it is running
    Then the app "zip-buildpacks" should answer on "zip-buildpacks.demo.test" with a page containing "hello from node"

  # The static build serves the files from a public web server image.
  @pending @intent-applications/zip-static
  Scenario: Jordan uploads a zip of plain HTML, builds it as a static site, and the page is served
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan adds an application "zip-static" to "Demo"
    And Jordan sets the build type of "zip-static" to "Static"
    And Jordan adds the domain "zip-static.demo.test" on port "80" to "zip-static"
    And Jordan uploads the zip "static-site.zip" to "zip-static" and waits until it is running
    Then the app "zip-static" should answer on "zip-static.demo.test" with a page containing "hello from a static build"
