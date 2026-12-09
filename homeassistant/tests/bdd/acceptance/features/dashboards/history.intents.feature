# UI: /history (History)
@surface-history @P2
Feature: History
  History shows what my sensors and devices did over time. I pick what to
  look at and when, zoom into the interesting part, and take the data with me.

  # Today rather than yesterday: the sensors are made by this run, so they have
  # no history before it. The motion sensors are Template binary sensors and
  # the lamp a Toggle helper, all tagged per run, put in the onboarding's
  # "Living Room" and deleted at the end. History remembers the sources it was
  # narrowed to for the next visit without a link.
  @intent-history/pick-range @touted-2026.9
  Scenario: Jordan picks a room and a time range and sees their history
    Given Jordan is signed in to a Home Assistant with demo devices
    And the room "Living Room" has the motion sensors "Sofa motion" and "Door motion" and the lamp "Desk lamp"
    When Jordan opens History
    And Jordan picks the room "Living Room" as the source of History and filters it to the type "Motion"
    And Jordan picks today as the time range of History
    Then Jordan should see the history of "Sofa motion" and "Door motion" for today
    But Jordan should not see the history of "Desk lamp"
    When Jordan leaves History and comes back
    Then History should still show only the "Motion" sensors "Sofa motion" and "Door motion" in the room "Living Room", without "Desk lamp", after coming back
    When Jordan removes the motion sensors "Sofa motion" and "Door motion" again
    And Jordan deletes the switch "Desk lamp" again

  # HA 2026.11 zooms a history chart with Control + mouse wheel (or a pinch),
  # not by dragging across it; the stretch is then moved with the zoom bar.
  @intent-history/zoom @touted-2026.11
  Scenario: Jordan zooms into a stretch of the day on one chart
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the history of "Outside Temperature" and "Outside Humidity" for the past day
    And Jordan zooms in on one chart with the mouse wheel
    Then both history charts should zoom in together
    And Jordan should be able to slide the zoomed range along the day

  # The past day rather than yesterday: a freshly started instance has no
  # history for yesterday.
  @intent-history/download
  Scenario: Jordan downloads the data they are looking at
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan opens the history of "Outside Temperature" for the past day
    And Jordan downloads the history data
    Then Jordan should get a file with the history of "Outside Temperature" for the past day
