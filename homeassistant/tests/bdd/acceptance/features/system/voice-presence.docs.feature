# From the docs: presence, zones, voice and lists (HA user docs)
@surface-voice-presence @P2
Feature: Voice, presence and lists
  The people in the house are followed by phones and routers, zones place them,
  and Assist answers for the lists and devices they have. These scenarios come
  from Home Assistant's own user docs. Trackers are MQTT device trackers on the
  project's broker; every run names its own, so topics never collide.

  # https://www.home-assistant.io/integrations/person/
  @intent-docs-person-gps-router @sidecar
  Scenario: Kim is home while her router sees her phone, and not home only when both say so
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a GPS tracker named "Kim phone" over MQTT
    And Jordan has a router tracker named "Kim router" over MQTT
    And Jordan has a zone named "Kim park" at a spot of its own
    And Jordan has a person named "Kim Example" followed by the trackers "Kim phone" and "Kim router"
    When the GPS tracker "Kim phone" reports it is home
    And the router tracker "Kim router" reports it is home
    Then the person "Kim Example" should be home, following the tracker "Kim router"
    When the GPS tracker "Kim phone" reports it is away
    Then the person "Kim Example" should be home, following the tracker "Kim router"
    When the router tracker "Kim router" reports it is away
    Then the person "Kim Example" should be away, following the tracker "Kim phone"
    When the GPS tracker "Kim phone" reports it is in the zone "Kim park"
    Then the person "Kim Example" should be in the zone "Kim park", following the tracker "Kim phone"
    When the router tracker "Kim router" reports it is home
    Then the person "Kim Example" should be home, following the tracker "Kim router"

  # https://www.home-assistant.io/integrations/zone/
  @intent-docs-zone-passive @sidecar
  Scenario: Lee's passive zone works in automations without taking over where she is shown
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a GPS tracker named "Lee phone" over MQTT
    And Jordan has a passive zone named "Lee quiet" at a spot of its own
    And Jordan has a person named "Lee Example" followed by the tracker "Lee phone"
    And Jordan has an automation named "Lee arrives" that runs when the GPS tracker "Lee phone" enters the zone "Lee quiet"
    And the GPS tracker "Lee phone" reports it is away
    When the GPS tracker "Lee phone" reports it is in the zone "Lee quiet"
    Then the person "Lee Example" should still be away, with the passive zone "Lee quiet" only among the zones they are in
    And the automation "Lee arrives" should have run
    When Jordan adds a zone named "Lee loud" at the same spot as the zone "Lee quiet"
    And the GPS tracker "Lee phone" reports it is away
    And the GPS tracker "Lee phone" reports it is in the zone "Lee loud"
    Then the person "Lee Example" should be in the zone "Lee loud"

  # https://www.home-assistant.io/voice_control/custom_sentences/
  @intent-docs-sentence-trigger
  Scenario: Taylor makes "play {album} by {artist}" run an automation and answer with what it heard
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Play record" that answers the sentences "play {album} by {artist}" and "put on {album} from {artist}" with what it heard
    When Jordan asks Assist "play Quiet Rivers by Ada Example" meant for the automation "Play record"
    Then Assist's reply should name the album "Quiet Rivers" and the artist "Ada Example"
    And the automation "Play record" should have run
    When Jordan asks Assist "put on Tall Trees from Noor Example!" meant for the automation "Play record"
    Then Assist's reply should name the album "Tall Trees" and the artist "Noor Example"
    When Jordan asks Assist "play Quiet Rivers" meant for the automation "Play record"
    Then Jordan should be told Assist could not do that
    And the automation "Play record" should not have run for it

  # https://www.home-assistant.io/voice_control/best_practices/
  # A switch cannot be opened, so Assist refuses. Showing the plug as a valve
  # (the "Change device type" of the docs) makes "open" work, and hides the switch.
  @intent-docs-plug-as-valve @sidecar
  Scenario: Chris opens the main valve by voice once its smart plug is shown as a valve
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a smart plug named "Main valve" over MQTT
    When Jordan asks Assist to open the plug "Main valve"
    Then Jordan should be told Assist could not do that
    When Jordan changes the device type of the plug "Main valve" to "Valve"
    And Jordan asks Assist to open the plug "Main valve"
    Then the plug "Main valve" should now be a valve that Assist opened
    And the original switch of the plug "Main valve" should be hidden

  # https://www.home-assistant.io/integrations/shopping_list/
  @intent-docs-shopping-list-voice
  Scenario: Riley adds eggs to the shopping list by voice and it fires an event
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has an automation named "Eggs noticed" that runs when "Eggs" is added to the shopping list
    When Jordan asks Assist to add "Eggs" to the shopping list
    Then "Eggs" should be on the shopping list and counted as open
    And the automation "Eggs noticed" should have run
    When Jordan ticks off "Eggs" on the shopping list
    Then "Eggs" should be ticked off and no longer counted as open

  # https://www.home-assistant.io/integrations/local_calendar/
  # The fixture is a synthetic daily-repeating pair, so some day of the current
  # month always shows the normal event; the canceled one must never show.
  @intent-docs-calendar-import-canceled
  Scenario: Ed imports a calendar file with a canceled event and only the normal one appears
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a Local calendar named "Ed imported" by importing the file "synthetic-team-calendar.ics"
    Then the calendar "Ed imported" should show "Team standup" and leave out "Cancelled offsite"

  # https://www.home-assistant.io/integrations/proximity/
  # 20 m is inside the 50 m tolerance, so it reads stationary; the 1 km step reads towards.
  @intent-docs-proximity @sidecar
  Scenario: Sky sees whether someone is heading home, ignoring GPS jitter
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a GPS tracker named "Sky phone" over MQTT
    And Jordan has a zone named "Sky place" at a spot of its own
    And the GPS tracker "Sky phone" reports it is "5000" meters from the zone "Sky place"
    When Jordan sets up Proximity for the zone "Sky place" following the GPS tracker "Sky phone" with a tolerance of "50" meters
    Then the proximity to the zone "Sky place" should be about "5000" meters
    When the GPS tracker "Sky phone" reports it is "4980" meters from the zone "Sky place"
    Then the proximity to the zone "Sky place" should read "stationary" at about "4980" meters
    When the GPS tracker "Sky phone" reports it is "3000" meters from the zone "Sky place"
    Then the proximity to the zone "Sky place" should read "towards" at about "3000" meters
    When the GPS tracker "Sky phone" reports it is "4000" meters from the zone "Sky place"
    Then the proximity to the zone "Sky place" should read "away_from" at about "4000" meters
    When the GPS tracker "Sky phone" reports it is in the zone "Sky place"
    Then the proximity to the zone "Sky place" should read "arrived" at about "0" meters

  # https://www.home-assistant.io/voice_control/aliases/
  # Both lamps are called just "lamp" by Assist, so the room has to say which.
  # The names carry a per-run tag, which the step adds when it types the sentence.
  @intent-docs-assist-aliases @sidecar
  Scenario: Jamie calls the downstairs the ground floor and the den the lounge, and Assist understands both
    Given Jordan is signed in to a Home Assistant with demo devices
    And Home Assistant is connected to the MQTT broker at "mosquitto"
    And Jordan has a lamp named "Reading lamp" over MQTT
    And Jordan has a lamp named "Standing lamp" over MQTT
    And Jordan has a floor named "Downstairs" that Assist also knows as "ground floor"
    And Jordan has an area named "Den" on the floor "Downstairs" that Assist also knows as "lounge"
    And Jordan has an area named "Study" without a floor or an alias
    And Jordan puts the lamp "Standing lamp" in the area "Den"
    And Jordan puts the lamp "Reading lamp" in the area "Study"
    And Jordan lets Assist call the lamp "Standing lamp" just "lamp"
    And Jordan lets Assist call the lamp "Reading lamp" just "lamp"
    And Jordan switches off the lamps "Standing lamp" and "Reading lamp"
    When Jordan asks Assist "turn on the lamp in the study" using the names set up in this scenario
    Then the lamp "Reading lamp" should be on
    And the lamp "Standing lamp" should be off
    When Jordan asks Assist "turn on the lamp" using the names set up in this scenario
    Then Jordan should be told Assist could not do that
    And the lamp "Standing lamp" should be off
    When Jordan asks Assist "turn on the lights on the ground floor" using the names set up in this scenario
    Then the lamp "Standing lamp" should be on
    When Jordan asks Assist "turn off the lights in the lounge" using the names set up in this scenario
    Then the lamp "Standing lamp" should be off
    And the lamp "Reading lamp" should be on
