Feature: Adding decimals in the Calculator

  @control @calculator-decimals
  Scenario: Ada works out 0.5 + 0.25 - 0.75 in the Calculator
    Given Ada is at a fresh Omarchy desktop
    And Ada has the Calculator open
    When Ada works out "0.5+0.25-0.75" in the Calculator
    Then Ada's Calculator answers "0"

  @bug @calculator-decimals
  Scenario: Ada works out 0.1 + 0.2 - 0.3 in the Calculator
    Given Ada is at a fresh Omarchy desktop
    And Ada has the Calculator open
    When Ada works out "0.1+0.2-0.3" in the Calculator
    Then Ada's Calculator answers "0"
