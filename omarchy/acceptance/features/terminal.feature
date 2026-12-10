Feature: Working in a terminal

  Scenario: Ada opens a terminal and runs a command
    Given Ada is at a fresh Omarchy desktop
    When Ada opens a terminal
    And Ada runs "echo hello from Ada | tee hello.txt" in the terminal
    Then Ada finds "hello from Ada" in her file "hello.txt"
