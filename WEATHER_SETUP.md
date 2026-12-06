# Live weather and 7-day forecast for spots

Click a spot (or a school/shop) and the side panel shows "Weather and conditions" with three tabs:
- Now: temperature, sky, wind (speed, direction, gusts), rain, waves (height, period, direction, swell vs. wind waves),
  water temperature, sunrise/sunset, UV, cloud cover, elevation and a good / okay / rough verdict for the spot's activity.
- Hourly: next 48 hours, scroll sideways. Coloured bar = conditions for that activity.
- 7 days: weather-app style list with a star on the best day. Tap a day for details.
Units (°C km/h m or °F mph ft) switch with the small button and are remembered.

Install (one command at a time, in the divemap folder)
1. Extract divemap-source-files.zip (Replace all). No new packages, no database change, no API key.
2. git add .
3. git commit -m "Weather and forecast"
4. git push

Data: Open-Meteo.com (weather forecast API + marine API), CC BY 4.0. The card shows the required credit link, keep it.
IMPORTANT: Open-Meteo's free plan is for NON-COMMERCIAL use only (limits 10,000 calls/day). DiveING sells a $1.99 subscription,
so before you have paying users, get one of their paid plans (open-meteo.com/en/pricing) and set the paid base URL/key.
Our server caches every answer for 15 minutes per ~1 km, so usage stays low.

What it cannot do
- No water visibility and no tides (no free worldwide source).
- Wave data is an open-water model (about 5-8 km grid). Inland spots show no waves. Near coasts and inside bays it can differ a lot.
- The verdict is a rough guide, not a safety forecast.
