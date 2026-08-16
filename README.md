# SIS
Software Innovation Studio Project

## Midpoint — meetup helper

Midpoint is a minimal prototype web app that helps a small group of friends find convenient meetup locations (restaurants, parks, events) roughly between them and estimates similar travel times.

### Features
- Computes the geographic midpoint of provided friend locations.
- Searches nearby POIs (restaurants, parks, attractions) using the Overpass (OpenStreetMap) API.
- Estimates travel time for each friend to each POI using straight-line distance and a configurable speed (approximate). Ranks POIs by time spread and average travel time.

### Files in this prototype
- `app.py` — Flask backend with the midpoint calculation and Overpass POI lookup.
- `templates/index.html` — Minimal frontend to enter friend locations and view ranked POIs.
- `requirements.txt` — Python dependencies.
- `README.md` — This file with instructions and notes.

### Run locally
1. Create and activate a Python virtual environment:

```bash
python3 -m venv venv
source venv/bin/activate
```

2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Start the app:

```bash
python app.py
```

4. Open your browser to http://127.0.0.1:5000 and follow the UI.

### Usage example
- In the UI paste friend locations, one per line, using the format `Name,lat,lon` (for example: `Alice,37.7749,-122.4194`).
- Choose a category (restaurant, park, event) and a travel speed (km/h) then click "Find midpoint POIs".

### Notes & next steps
- This prototype uses the Overpass API (OpenStreetMap) and requires no API key, but the POI search and travel times are approximate.
- Travel-time estimates use straight-line (great-circle) distance divided by the provided speed. For accurate routing and true travel-time parity, integrate a routing or isochrone service (Mapbox, OpenRouteService, Google Directions).
- Possible improvements: route-based times, map visualization, persistent user-saved searches, mobile UI.

If you'd like, I can implement any of the improvements above — tell me which one to prioritize.
