# Changelog

## 0.3.0

Everything from the 0.3.0 betas, now stable:

- **Ocean warming mode** on the globe: how much warmer or colder the sea surface is than normal for the season, from NOAA Coral Reef Watch (daily, compared with 1985-2012). Marine heatwaves glow red
- Tap the sea in this mode for the exact difference, with coral bleaching alerts in the tropics
- Spot details and the spot card show the difference next to the water temperature
- New option *Ocean warming* (on by default); the data is downloaded twice a day from PacIOOS (University of Hawaii) with NOAA CoastWatch as the fallback, no key needed
- **Smoother globe:** turning it no longer stalls now and then, and it no longer spins away after letting go

## 0.3.0b4

- Turning the globe no longer stalls now and then: the picture buffer of the globe is reused instead of a new one every frame, which kept the browser's memory cleanup busy
- No more wild spinning after letting go: the swing speed is measured over the last tenth of a second with the real input times and capped, so input that piled up during a slow frame cannot fling the globe any more

## 0.3.0b3

- Coral bleaching alerts only in the tropics, where warm water reefs grow. NOAA computes the alert everywhere, so kelp coasts like California showed a bleaching alert that means nothing there

## 0.3.0b2

- Ocean warming loads from the PacIOOS mirror of NOAA Coral Reef Watch (University of Hawaii), which answers in a few seconds from everywhere; NOAA CoastWatch is the fallback. The first server could not be reached from Asia

## 0.3.0b1

- **Ocean warming mode** on the globe: how much warmer or colder the sea surface is than normal for the season, from NOAA Coral Reef Watch (daily, compared with 1985-2012). Marine heatwaves glow red, like the record warm water off California right now
- Tap the sea in this mode for the exact difference and the coral bleaching alert level
- Spot details and the spot card show the difference next to the water temperature, for example "+2.4 °C vs normal · Marine heatwave"
- New option *Ocean warming* (on by default); the data is downloaded twice a day, no key needed

## 0.2.1

- Custom spots get their forecast right after you add them. Until now new spots waited for the next regular spot update, which can be up to 6 hours away (#1)

## 0.2.0

First stable release with live shark data (everything from the 0.2.0 betas):

- **Live SharkSmart alerts (Australia):** spot details on the globe card and the spot card show the official SharkSmart alerts within 30 km (shark sightings, tagged shark detections, drone and drumline notices), unchanged and with their local issue time
- No key needed: the alerts come through the Sea State relay, which polls SharkSmart every 15 minutes; Home Assistant only contacts it when a spot in Australia is opened
- Never a false all clear: if the relay is down or its data is older than 2 hours, the card says live alerts are not available
- **Tagged shark journeys on the globe:** every tagged shark detected in the last 24 hours gets a ping at the receiver, a glowing line back to where it was tagged and a small card with its species picture, when it was detected, from where to where it swam and how long ago it was tagged; tap it for the details
- **Shark species pictures** with a short description: white, bull, tiger, bronze whaler and hammerhead
- New option *Live SharkSmart alerts* and card option `shark_tracks` (both on by default)
- Brand images: removed the dark logos that were identical to the light ones

## 0.2.0b8 (beta)

- Shark alerts: the closing "Please be #SharkSmart" always stays on one line, so the sentence no longer looks cut off after "Please be"

## 0.2.0b7 (beta)

- Shark cards read clearer: "detected 3 h ago" and "Merimbula → Evans Head · 926 km · tagged 8 weeks ago", and they keep clear of the buttons at the top

## 0.2.0b6 (beta)

- Shark journeys: each tagged shark on the globe gets a small card with its species picture, how long ago it was detected, from where to where it swam and how far in how many days, instead of only the tag number

## 0.2.0b5 (beta)

- Tapping a shark ping or its label opens the journey details

## 0.2.0b4 (beta)

- Shark journeys: glowing lines, a comet that travels from the tagging place to the latest detection, and labels that stack instead of covering each other when several sharks are close together

## 0.2.0b3 (beta)

- **Tagged shark journeys on the globe:** every tagged shark detected by a SharkSmart listening station in the last 24 hours gets a pulsing ping at the receiver and a dashed line back to where it was tagged; tap it for species, tag number, release date and place, detections and the distance covered at least
- New card option `shark_tracks` (on by default)

## 0.2.0b2 (beta)

- Spot card: the shark area line shows the pictures of the local species too

## 0.2.0b1 (beta)

- **Live SharkSmart alerts (Australia):** the details of a spot in Australia (globe card and spot card) show the official SharkSmart alerts within 30 km: shark sightings, tagged shark detections and drone or drumline notices, unchanged and with their local issue time
- No key needed: the alerts come through the Sea State relay, which polls SharkSmart every 15 minutes with one key; Home Assistant only contacts it when a spot in Australia is opened
- If the relay is down or its data is older than 2 hours, the card says that live alerts are not available, never that there are none
- **Shark species pictures:** white, bull, tiger, bronze whaler and hammerhead with a short description, in the alerts and in the shark area details
- New option *Live SharkSmart alerts* (on by default)

## 0.1.0

First stable release, everything from the betas in one version.

- **More reliable feeds:** after a timeout or network error a feed is retried after 5 minutes, then 10, 20, 40 and at most 60, instead of waiting a full hour; a single slow answer is only logged as info, repeated failures as a warning
- Webcams: an unreadable answer from Windy (for example an error page) is reported as "not available" instead of an error in the log
- README: installation through the HACS search, images with absolute links so they also show in the HACS view in Home Assistant

## 0.1.0b11 (beta)

- **Safe rendering:** Card: links and images from feeds (webcams, GDACS reports, shark services) are only used when they are plain http(s) addresses.

## 0.1.0b10 (beta)

- "All" mode shows the surf spots clearly on the whole globe: bigger dots, surfer figures for the best spots from a lower zoom, and names of firing spots without zooming in
- Clouds are a little lighter in "All" mode so they no longer hide the spots

## 0.1.0b9 (beta)

- New card `custom:sea-state-lightning-card`: live lightning strikes around home on a zoomable NASA map (Blue Marble relief or today's satellite image) with range rings, a radar sweep, flashing fresh strikes, the animated lightning marker on the newest one, the storm trend and tiles for your places
- Strikes come from the Blitzortung integration (its `geo_location` entities), no extra key needed
- The card came over from Magmarium, where it was in a beta for one day: lightning is weather, so it belongs here

## 0.1.0b8 (beta)

- New compact card `custom:sea-state-spot-card` for the home dashboard: one spot (surfer, rating, surf, swell, wind, water, tide, sea state, 48 h chart, outlook, next good session, cyclone nearby, shark area, webcams) or several spots as a list, without the globe; every part can be switched on and off in the visual editor
- Optional `navigation_path` opens your globe dashboard when the card is tapped

## 0.1.0b7 (beta)

- Webcams near the surf spots (optional): with a free Windy webcams key, the details of a spot show up to three webcams within 15 km, beach cams first, with distance and image age; each one opens on Windy
- At night the webcams show their last daylight image, so you still see the beach
- New integration option "Windy webcams API key" (checked when saved) and card option `webcams`

## 0.1.0b6 (beta)

- Fixed: on dashboards with hass-swipe-navigation, dragging the globe with a finger switched to another view instead of turning the globe

## 0.1.0b5 (beta)

- Daylight everywhere: the whole visible half of the globe is now lit by default, so waves, storms and spots are always easy to see; the real day and night with city lights is still available with `lighting: real`
- New card option `lighting` (`day` or `real`) in YAML and in the visual editor
- Fixed: the +N count of a spot group showed at the edge of the card when its surfer was just outside

## 0.1.0b4 (beta)

- Shark areas: 33 spots in Hawaii, California, the US East Coast, Australia, South Africa and Réunion show a small shark marker next to the surfer
- The spot details get a shark section: species, local safety measures (nets, drumlines, spotters, drones) and a link to the official live service of the area (SharkSmart WA, SharkSmart NSW, SharkSmart Queensland, VicEmergency, Shark Spotters, KwaZulu-Natal Sharks Board, Centre Sécurité Requin, Hawaii DLNR, California Fish and Wildlife)
- New card option `sharks` (on by default) and new spot sensor attributes `shark_species`, `shark_measures`, `shark_service` and `shark_service_url`
- This is background information, not a live warning; the live sightings stay with the official services

## 0.1.0b3 (beta)

- Spots that lie on top of each other (Uluwatu, Padang Padang, Keramas ...) are grouped: the best one shows its surfer with a +2 badge; tap the badge for the list, the globe zooms in until they separate
- Smoother wave colours: the global wave grid is interpolated with splines, no more straight edges, diamonds or stripes on the sea
- Spot names appear earlier when you zoom in
- The region buttons fade out at the edge when there are more to scroll to
- Bigger gale area markers
- Fixed: after an update the spots kept data from the old version for up to 6 hours (for example a missing swell period); data cached by another version is now fetched again right after the start

## 0.1.0b2 (beta)

- New animated marker icons for the surf spots (riding, paddling, waiting, blown out, too big), tropical cyclones and gale areas; the ring colour shows the condition or the cyclone category
- New icons for the Ocean & weather and Surf buttons
- New logo and icon
- Fixed: the deep ocean was treated as land, so the wave colours were missing in patches and showed stripes along undersea ridges
- Fixed: the swell period was missing at many spots (falls back to the mean swell period), which also made the ratings too uniform
- Fixed: tropical cyclone tracks now use the exact GDACS track points, including the past positions
- Clouds and wave crests stay calmer when zoomed in close

## 0.1.0b1 (beta)

First beta.

- Globe with NASA imagery and the significant wave height of all oceans (Open-Meteo Marine)
- Rolling wave crests in the real wave direction, white caps on high seas
- Clouds, rain and lightning drifting with the wind (Open-Meteo Forecast)
- Tropical cyclones from GDACS with spiral, category and past and forecast track
- Gale areas at sea
- 112 surf spots with a surfer that shows the condition, rating 0 to 5 stars from swell, period and wind
- Spot details: swell window compass, swell and secondary swell, wind (offshore to onshore), water temperature and wetsuit, Douglas sea state, tides, 48 hour chart, 7 day best windows
- Modes Ocean & weather, Surf and All, firing filter, region buttons, 48 hour forecast player, fullscreen, visual editor
- Sensors for the home spot, watched spots, firing spots, best spot, cyclones, nearest cyclone, gale areas and data sources
- Binary sensors: home spot firing, tropical cyclone nearby
- Blueprints: spot firing, cyclone nearby
- English and German
