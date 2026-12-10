# UI: /config/storage (Settings > System > Storage)
@surface-storage @P3
Feature: Storage
  Storage shows how full the disk is and what is using it. The owner wants a
  warning before a disk fills up, and a way to move to a bigger disk or add
  network storage.

  # "Family NAS" is a share on the suite's NAS sidecar (ha/haos/nas) that it
  # keeps 90 percent full; Home Assistant names the mount Family_NAS.
  @intent-storage/usage @touted-2026.9 @supervised
  Scenario: Jordan sees how the disk and network storage are being used
    Given Jordan is signed in to Home Assistant OS
    And Jordan has network storage named "Family NAS" that is 90 percent full
    When Jordan opens Storage
    Then Jordan should see how much of the disk is used and by what
    And Jordan should see how full the network storage "Family NAS" is

  # Moving the data reboots the whole machine, so this runs in the
  # one-at-a-time pass. The move is one-way: the VM's blank 64 GiB disk then
  # holds the data, so run scripts/haos.sh reset before running this again.
  @intent-storage/move-data @supervised @restart
  Scenario: Jordan moves their data to a bigger disk and adds network storage
    Given Jordan is signed in to Home Assistant OS
    And Jordan has an automation named "Porch light at sunset"
    And Jordan has a bigger disk available
    And a network share named "Family NAS" is available
    When Jordan moves the data to the bigger disk
    Then Jordan should see the bigger disk's space in Storage
    And Jordan should see the saved automation in the automation list
    When Jordan adds the network storage "Family NAS"
    Then Jordan should see the network storage "Family NAS" in the list of storage
