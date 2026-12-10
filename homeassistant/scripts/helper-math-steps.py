# Regenerates the helper-math step files (business-actions/ and verifications/) from one table.
# Run: python3 scripts/helper-math-steps.py
import re,os
import pathlib
root=str(pathlib.Path(__file__).resolve().parent.parent/'tests/bdd/acceptance')
specs=[]
def S(kind,name,alias,verb,body,asserts,desc):
    specs.append((kind,name,alias,verb,body,asserts,desc))
A='action'; V='verification'
P='{persona} '
# --- schedule
S(A,'helper-math-make-night-schedule','{persona} makes the schedule \\"{schedule}\\" as two touching blocks on consecutive days: from now to midnight at brightness {evening}, and midnight to 05:00 at brightness {morning}','makeNightSchedule',{'schedule':'$SCHEDULE','evening':'$EVENING','morning':'$MORNING'},[('.data.created == true','Home Assistant did not create the schedule')],'A block cannot cross midnight, so the night is two blocks that touch: today until 24:00 and tomorrow from 00:00, each with its own brightness. Starts a minute ago, so the schedule is mid-block at any time of day.')
S(V,'helper-math-night-schedule-holds','the schedule \\"{schedule}\\" should be on at brightness {evening}, with tomorrow\'s block touching it at midnight','nightScheduleHolds',{'schedule':'$SCHEDULE','evening':'$EVENING'},[('.data.matches == true','the schedule is off or shows another brightness than the first block\'s')],'On, at the first block\'s brightness. (next_event is not asserted: 2026.11.0 names the touching midnight itself.)')
S(A,'helper-math-make-handover-schedule','{persona} makes the schedule \\"{schedule}\\" with a brightness {first} block that ends the moment its brightness {second} block starts, {seconds} seconds from now','makeHandoverSchedule',{'schedule':'$SCHEDULE','first':'$FIRST','second':'$SECOND','seconds':'$SECONDS'},[('.data.created == true','Home Assistant did not create the schedule')],'Two touching blocks on today, the seam a few seconds ahead: midnight\'s touching seam, but one that can be watched.')
S(V,'helper-math-handover-held-on','the schedule \\"{schedule}\\" should stay on through the handover and switch from brightness {first} to {second}','handoverHeldOn',{'schedule':'$SCHEDULE','first':'$FIRST','second':'$SECOND'},[('.data.switched == true','the brightness never moved to the second block\'s value'),('.data.neverOff == true','the schedule dropped to off at the seam, which would fire the end and off automations')],'Watches the schedule through the seam: never off, brightness switches.')
# --- readings
S(A,'helper-math-have-reading','{persona} has a reading named \\"{reading}\\" at {value}','haveReading',{'reading':'$READING','value':'$VALUE'},[('.data.created == true','the reading sensor never showed the value it was set to')],'A number and an on/off switch behind a template sensor, so the scenario moves the reading and takes it offline when a step says so.')
S(A,'helper-math-move-reading','{persona} moves the reading \\"{reading}\\" to {value}','moveReading',{'reading':'$READING','value':'$VALUE'},[('.data.moved == true','the reading, or a flag built on it, never took the new value')],'Sets the reading and waits until the sensor and every threshold flag built on it have taken it in.')
S(A,'helper-math-walk-reading','{persona} moves the reading \\"{reading}\\" through {values}','walkReading',{'reading':'$READING','values':'$VALUES'},[('.data.moved == true','a value in the walk was never taken in')],'Several values in order, each fully taken in before the next.')
S(A,'helper-math-unplug-reading','{persona} unplugs the reading \\"{reading}\\"','setReadingOnline',{'reading':'$READING','online':'false'},[('.data.moved == true','the reading did not go unavailable')],'The reading\'s sensor becomes unavailable, as a smart plug does when it drops off the network.')
# --- threshold
S(A,'helper-math-make-flag','{persona} has the flag \\"{flag}\\" that turns on above {upper} with a margin of {margin} on the reading \\"{reading}\\"','makeThresholdFlag',{'flag':'$FLAG','reading':'$READING','upper':'$UPPER','margin':'$MARGIN'},[('.data.created == true','the flag never reported')],'Create helper > Threshold with an upper limit and a hysteresis.')
S(A,'helper-math-make-band-flag','{persona} has the flag \\"{flag}\\" that is on between {lower} and {upper} on the reading \\"{reading}\\"','makeThresholdFlag',{'flag':'$FLAG','reading':'$READING','upper':'$UPPER','lower':'$LOWER','margin':'0'},[('.data.created == true','the flag never reported')],'Create helper > Threshold with both a lower and an upper limit.')
S(V,'helper-math-flag-is','the flag \\"{flag}\\" should be {state}','flagIs',{'flag':'$FLAG','state':'$STATE'},[('.data.matches == true','the flag shows a different state than the walk of readings implies')],'The flag\'s state as Home Assistant reports it.')
# --- meters
S(A,'helper-math-make-tariff-meter','{persona} has a daily meter \\"{meter}\\" on the reading \\"{reading}\\" with the tariffs {tariffs}','makeMeter',{'meter':'$METER','reading':'$READING','tariffs':'$TARIFFS','kind':'default'},[('.data.created == true','the meter and its tariff readings were not created')],'Create helper > Utility meter, daily, with tariffs.')
S(A,'helper-math-make-meter-ignoring-drops','{persona} has a daily meter \\"{meter}\\" on the reading \\"{reading}\\" that ignores a drop and goes unavailable with its source','makeMeter',{'meter':'$METER','reading':'$READING','tariffs':'','kind':'default'},[('.data.created == true','the meter was not created')],'Periodically resetting on, net consumption off, always available off.')
S(A,'helper-math-make-meter-net','{persona} has a daily meter \\"{meter}\\" on the reading \\"{reading}\\" that counts a drop as negative consumption','makeMeter',{'meter':'$METER','reading':'$READING','tariffs':'','kind':'net'},[('.data.created == true','the meter was not created')],'Net consumption on.')
S(A,'helper-math-make-meter-always','{persona} has a daily meter \\"{meter}\\" on the reading \\"{reading}\\" that keeps its total when its source is unavailable','makeMeter',{'meter':'$METER','reading':'$READING','tariffs':'','kind':'always'},[('.data.created == true','the meter was not created')],'Sensor always available on.')
S(A,'helper-math-choose-tariff','{persona} selects the {tariff} tariff of the meter \\"{meter}\\"','chooseTariff',{'meter':'$METER','tariff':'$TARIFF'},[('.data.selected == true','the tariff did not change')],'The meter\'s tariff select entity.')
S(V,'helper-math-meter-tariffs-offered','the meter \\"{meter}\\" should offer the tariffs {tariffs}','tariffChoices',{'meter':'$METER','tariffs':'$TARIFFS'},[('.data.matches == true','the tariff select does not list exactly the tariffs that were set')],'The select\'s options.')
S(V,'helper-math-meter-tariff-reads','the meter \\"{meter}\\" tariff {tariff} should read {value}','meterReads',{'meter':'$METER','tariff':'$TARIFF','value':'$VALUE'},[('.data.matches == true','the tariff counted a different amount than was consumed while it was selected')],'One tariff\'s reading.')
S(V,'helper-math-meter-reads','the meter \\"{meter}\\" should read {value}','meterReads',{'meter':'$METER','value':'$VALUE'},[('.data.matches == true','the meter shows a different total than its source movement implies')],'A meter without tariffs.')
S(V,'helper-math-meter-tariffs-add-up','the tariffs of the meter \\"{meter}\\" should add up to {total}','meterTotals',{'meter':'$METER','total':'$TOTAL'},[('.data.matches == true','the tariffs do not add up to what the source rose by')],'Sum over the tariff readings.')
S(V,'helper-math-meter-selected-tariff','the meter \\"{meter}\\" should still be on the {tariff} tariff','meterTariffIs',{'meter':'$METER','tariff':'$TARIFF'},[('.data.matches == true','a different tariff is selected than the one chosen')],'The tariff select\'s state.')
S(V,'helper-math-meter-unavailable','the meter \\"{meter}\\" should be unavailable','meterUnavailable',{'meter':'$METER'},[('.data.matches == true','the meter kept reporting although its source was unavailable')],'Always available off.')
# --- history stats
S(A,'helper-math-have-lamp','{persona} has the lamp \\"{lamp}\\" switched on','haveLamp',{'lamp':'$LAMP'},[('.data.created == true','the lamp was not on')],'An on/off switch standing in for a lamp.')
S(A,'helper-math-lamp-stats','{persona} counts the lamp \\"{lamp}\\" over the last hour: times on, time on and share of the hour','makeLampStats',{'lamp':'$LAMP'},[('.data.created == true','the three history readings were not created')],'Create helper > History stats three times: count, time and ratio, start now minus 1 hour, end now.')
S(A,'helper-math-lamp-off','{persona} turns the lamp \\"{lamp}\\" off','flipLamp',{'lamp':'$LAMP','on':'false'},[('.data.flipped == true','the lamp did not turn off')],'')
S(A,'helper-math-lamp-on','{persona} turns the lamp \\"{lamp}\\" on','flipLamp',{'lamp':'$LAMP','on':'true'},[('.data.flipped == true','the lamp did not turn on')],'')
S(V,'helper-math-lamp-count','the times the lamp \\"{lamp}\\" was on should be {count}','lampCount',{'lamp':'$LAMP','count':'$COUNT'},[('.data.matches == true','the count differs: a state already on at the start of the window counts once, each later turn-on once more')],'The count reading.')
S(V,'helper-math-lamp-time-stands-still','the time the lamp \\"{lamp}\\" was on should stand still while it is off','lampTimeStandsStill',{'lamp':'$LAMP'},[('.data.stood == true','the time on kept growing while the lamp was off')],'The time reading, watched for four seconds.')
S(V,'helper-math-lamp-time-share','the time the lamp \\"{lamp}\\" was on should be a share of the hour that matches its share reading','lampTimeAndShare',{'lamp':'$LAMP'},[('.data.matches == true','time on and share of the hour disagree about the same window')],'time (hours) times 100 equals the ratio (percent) for a one-hour window.')
# --- light group
S(A,'helper-math-lights-in-room','{persona} has the Bed Light, Ceiling Lights and Kitchen Lights in a new room \\"{room}\\", all off','haveLightsInRoom',{'room':'$ROOM'},[('.data.ready == true','the lights were not all off in the room')],'Their devices moved into a new area; undone at the end.')
S(A,'helper-math-group-hiding','{persona} groups the lights of \\"{room}\\" as \\"{group}\\", on when any is on, hiding its members','makeLightGroup',{'group':'$GROUP','room':'$ROOM','hide':'true','all':'false'},[('.data.created == true','the group was not created')],'Create helper > Group > Light, Hide members on.')
S(A,'helper-math-group-all','{persona} groups the lights of \\"{room}\\" as \\"{group}\\", on only when every light is on','makeLightGroup',{'group':'$GROUP','room':'$ROOM','hide':'false','all':'true'},[('.data.created == true','the group was not created')],'All entities on.')
S(V,'helper-math-lights-hidden','the three lights should be hidden','lightsHidden',{'hidden':'true'},[('.data.matches == true','the members were not hidden')],'')
S(V,'helper-math-lights-shown','the three lights should be shown again','lightsHidden',{'hidden':'false'},[('.data.matches == true','the members are still hidden')],'')
S(A,'helper-math-turn-on-light','{persona} turns on the light \\"{light}\\"','turnLightsOn',{'lights':'$LIGHT'},[('.data.on == true','the light did not turn on')],'A direct action on the entity.')
S(A,'helper-math-turn-on-every-light','{persona} turns on every light','turnLightsOn',{'lights':'every light'},[('.data.on == true','the lights did not turn on')],'')
S(A,'helper-math-turn-off-every-light','{persona} turns every light off','turnLightsOff',{},[('.data.off == true','the lights did not turn off')],'')
S(A,'helper-math-turn-on-room','{persona} turns on everything in the room \\"{room}\\"','turnOnTheRoom',{'room':'$ROOM'},[('.data.asked == true','the action was not sent')],'light.turn_on targeted at the area, as an automation targeting a room does.')
S(V,'helper-math-light-is','the light \\"{light}\\" should be {state}','lightIs',{'light':'$LIGHT','state':'$STATE'},[('.data.matches == true','the light is in a different state')],'')
S(V,'helper-math-group-is','the group \\"{group}\\" should be {state}','groupIs',{'group':'$GROUP','state':'$STATE'},[('.data.matches == true','the group is in a different state than its members imply')],'')
S(A,'helper-math-show-members','{persona} turns off Hide members for the group \\"{group}\\"','setHideMembers',{'group':'$GROUP','hide':'false'},[('.data.changed == true','the group settings did not save')],'The group\'s options.')
# --- counter
S(A,'helper-math-make-counter','{persona} has the counter \\"{counter}\\" starting at {initial}, stepping by {step}, stopping at {max}, and {restore} its value across restarts','makeCounter',{'counter':'$COUNTER','initial':'$INITIAL','step':'$STEP','max':'$MAX','restore':'$RESTORE'},[('.data.created == true','the counter did not start at its initial value')],'')
S(A,'helper-math-count','{persona} adds {times} to the counter \\"{counter}\\"','countCounter',{'counter':'$COUNTER','times':'$TIMES'},[('.data.counted == true','the counter was not incremented')],'Increments, one at a time.')
S(A,'helper-math-reset-counter','{persona} resets the counter \\"{counter}\\"','resetCounter',{'counter':'$COUNTER'},[('.data.reset == true','the counter was not reset')],'')
S(V,'helper-math-counter-is','the counter \\"{counter}\\" should be {value}','counterIs',{'counter':'$COUNTER','value':'$VALUE'},[('.data.matches == true','the counter shows another value')],'')
# --- workday
S(A,'helper-math-make-workday','{persona} has a Workday sensor where every day is a workday and holidays are excluded','makeWorkdaySensor',{},[('.data.created == true','the Workday sensor was not created')],'No country: only listed holidays exist.')
S(A,'helper-math-list-holiday','{persona} lists today as a company holiday','setCompanyHoliday',{'listed':'true'},[('.data.changed == true','the holiday list did not save')],'Add holidays in the sensor\'s options.')
S(A,'helper-math-remove-holiday','{persona} removes today from the company holidays','setCompanyHoliday',{'listed':'false'},[('.data.changed == true','the holiday list did not save')],'')
S(V,'helper-math-workday-is','the Workday sensor should be {state}','workdayIs',{'state':'$STATE'},[('.data.matches == true','the sensor shows another state than the holiday list implies')],'')
# --- statistics
S(A,'helper-math-make-average','{persona} has the average \\"{average}\\" of the reading \\"{reading}\\" over its last {size} values','makeAverage',{'average':'$AVERAGE','reading':'$READING','size':'$SIZE'},[('.data.created == true','the average was not created')],'Create helper > Statistics, mean, sampling size.')
S(A,'helper-math-set-average-window','{persona} changes the average \\"{average}\\" to its last {size} values','setAverageWindow',{'average':'$AVERAGE','size':'$SIZE'},[('.data.changed == true','the window did not save')],'The helper\'s options.')
S(V,'helper-math-average-loaded','the average \\"{average}\\" should have a value straight away, read back from the database','averageLoaded',{'average':'$AVERAGE'},[('.data.loaded == true','the average is empty or unknown right after the restart instead of loaded from the database')],'A number and a full buffer (buffer_usage_ratio 1) right after the restart.')
S(V,'helper-math-average-is','the average \\"{average}\\" should be {value}','averageIs',{'average':'$AVERAGE','value':'$VALUE'},[('.data.matches == true','the average differs from the mean of the values in its window')],'')
# --- trend
S(A,'helper-math-make-trend','{persona} has the trend \\"{trend}\\" on the reading \\"{reading}\\"','makeTrend',{'trend':'$TREND','reading':'$READING'},[('.data.created == true','the trend was not created')],'')
S(A,'helper-math-invert-trend','{persona} turns Invert on for the trend \\"{trend}\\"','setTrendInverted',{'trend':'$TREND','inverted':'true'},[('.data.changed == true','the option did not save')],'')
S(V,'helper-math-trend-is','the trend \\"{trend}\\" should be {state}','trendIs',{'trend':'$TREND','state':'$STATE'},[('.data.matches == true','the trend shows another state than the direction of the readings implies')],'')
# --- tidy
S(V,'helper-math-tidy','the helpers this scenario made should be cleared away','tidy',{},[('.data.failed == ""','something this scenario made could not be removed: it would leak into the next scenario')],'Deletes what the scenario made, and puts the demo lights\' rooms and visibility back.')

for kind,name,alias,verb,body,asserts,desc in specs:
    role='primary' if kind==A else 'verification'
    out=['---','doc-audience: human','status: validated','aliases:',f'  {role}:',f'    - "{alias}"','---','']
    out+= [f'# {"Business Action" if kind==A else "Verification"}: {name.replace("helper-math-","").replace("-"," ")}','']
    if desc: out+= [desc,'']
    out+= ['```yaml runspec='+role,'version: 2','source:',f'  kind: {kind}',f'  id: {name}','operations:','  - call:','      surface: web','      module: helper-math',f'      verb: {verb}']
    if body:
        out.append('    body:')
        for k,v in body.items(): out.append(f'      {k}: {v if v.startswith("$") else chr(34)+v+chr(34)}')
    out.append('    assert:')
    for e,c in asserts:
        out.append(f"      - expr: '{e}'"); out.append('        check: ' + chr(34) + c.replace(chr(34), chr(39)) + chr(34))
    out.append('```'); out.append('')
    d='business-actions' if kind==A else 'verifications'
    open(f'{root}/{d}/{name}.md','w').write('\n'.join(out))
print(len(specs))
