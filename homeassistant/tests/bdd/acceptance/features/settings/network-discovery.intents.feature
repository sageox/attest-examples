# UI: /config/dhcp, /config/ssdp, /config/zeroconf (Network discovery: DHCP, SSDP, Zeroconf)
@surface-network-discovery @P3
Feature: Network discovery
  Home Assistant listens for new devices on my network using DHCP, SSDP and
  Zeroconf. When something I just plugged in does not show up for setup, I want
  to see what was found and why it was not matched.

  # Needs a device on the container network that Home Assistant can actually hear.
  # Here it is a container beside Home Assistant announcing itself over mDNS as
  # an unpaired HomeKit accessory named "Garden hub".
  @intent-network-discovery/see-found @container-partial @sidecar
  Scenario: Jordan sees what Home Assistant found on the network and which integration it matched
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan looks at what Home Assistant found on the network by "Zeroconf"
    Then Jordan should see the device "Garden hub" among what was found on the network
    And Jordan should see which integration the device "Garden hub" was matched to

  # Here the device is a container beside Home Assistant renewing a DHCP lease
  # as "shed-sensor", which no integration recognizes.
  @intent-network-discovery/why-not @container-partial @sidecar
  Scenario: Jordan works out why a device was not discovered
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan looks for the device "Shed sensor" among what Home Assistant found on the network by "DHCP"
    Then Jordan should see the device "Shed sensor" listed as found, with no integration matched
    And Jordan should see what the device "Shed sensor" announced, so Jordan can tell which integration to ask for
