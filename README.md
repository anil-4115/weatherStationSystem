# WeatherStation
Manual weather observation management using Node.js, Express and vanilla HTML/CSS/JS. Sample data is illustrative, not live weather.

## Run locally
Install Node.js 18 or newer. Open this folder in VS Code, then run `npm install` and `npm start`. Open http://localhost:3000. Use Ctrl+C to stop. Optional development command: `npm run dev`.

## Storage

`STORAGE_MODE=local` is the default. It reads and writes `data/weather.json`. Set `WEATHER_DATA_FILE` to use a separate local file for testing.

To enable GitHub storage, copy `.env.example` to `.env` or set these variables in the server environment:

| Variable | Value |
| --- | --- |
| `STORAGE_MODE` | `github` |
| `GITHUB_OWNER` | `anil-4115` |
| `GITHUB_REPO` | `weatherStationSystem` |
| `GITHUB_BRANCH` | `main` |
| `GITHUB_FILE_PATH` | `data/weather.json` |
| `GITHUB_TOKEN` | Fine-grained personal access token scoped to this repository, with **Contents: Read and write** |

Keep the token in the server environment. With Node.js 24, use `node --env-file=.env server.js` to load the ignored local file. When the variables are already set in the process environment, use `npm start`.

GitHub mode uses the configured branch as its source of truth. Each write commits the JSON file using its current SHA. The branch must permit those commits. Use a separate branch for test writes. If a write loses its connection, refresh the list before resubmitting because GitHub may have accepted the commit.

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
In Render, select **New > Blueprint** and connect the repository and branch containing `render.yaml`. Set `GITHUB_TOKEN` in the Render dashboard. The Blueprint sets the other storage variables, uses `npm ci` and `npm start`, and checks `/api/health`. For an existing service managed manually, copy the same variables and add `data/weather.json` under **Build Filters > Ignored Paths**.

The build filter skips automatic redeploys for commits that change only the weather JSON file. After a restart, `GET /api/weather` reads the latest records from the configured GitHub branch. Verify that endpoint after configuring the service, since `/api/health` checks that the server is running.

The app has no sign-in. Anyone who can reach it can modify observations, and GitHub retains their changes in commit history. Restrict access to the intended demo audience and use non-sensitive sample data.
