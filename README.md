# WeatherStation
Manual weather observation management using Node.js, Express and vanilla HTML/CSS/JS. Sample data is illustrative, not live weather.

## Run locally
Install Node.js 18 or newer. Open this folder in VS Code, then run `npm install` and `npm start`. Open http://localhost:3000. Use Ctrl+C to stop. Optional development command: `npm run dev`.

## API
Base URL: http://localhost:3000
- GET /api/health — 200 server status
- GET /api/weather — 200 list; optional ?search=Jammu&condition=Cloudy
- GET /api/weather/sample-2 — 200 single record
- POST /api/weather — 201 create; Body > raw > JSON: {"location":"Mumbai","temperature":29,"humidity":70,"wind":15,"condition":"Cloudy"}
- PUT /api/weather/:id — 200 update; use returned ID and full JSON body above
- DELETE /api/weather/:id — 200 delete
- POST with humidity 150 — 400 validation error
- GET /api/weather/sample-999 — 404 record not found
- GET /unknown — 404 route not found
- POST with malformed JSON — 400 invalid body

## Assignment mapping
server.js configures Express, JSON and URL-encoded body parsing, static serving, health route, 404 and centralized error middleware. middleware/logger.js logs method, URL and response status. middleware/validation.js validates all form fields on the server. routes/weatherRoutes.js implements REST CRUD and local JSON storage. public/script.js submits the form using fetch and safely displays responses using textContent. The dashboard summarizes the most recently added record.

## Deployment
Create a GitHub repository, push this folder (excluding node_modules), create a Render Web Service connected to the repository, set build command `npm ci`, start command `npm start`, and health check path `/api/health` (or select New > Blueprint to apply `render.yaml`). Render supplies PORT. Open the generated URL and test the form and health route. JSON storage is ephemeral on free Render instances; changes may disappear on restart or redeploy. This is a single-instance classroom demo without authentication, not a production service.
