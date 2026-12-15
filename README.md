# ☀️ WeatherStation — Weather Monitoring & Recording System

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?logo=express&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Render](https://img.shields.io/badge/Deployed_on-Render-46E3B7)

A responsive full-stack application for **creating, viewing, searching, editing and deleting weather observations**, using a Node.js and Express.js REST API with configurable JSON storage.

**[🌐 Live application](https://weatherstationsystem.onrender.com)** · **[💻 GitHub repository](https://github.com/anil-4115/weatherStationSystem)** · **[🩺 Health check](https://weatherstationsystem.onrender.com/api/health)**

> **Data note:** Observations are manually entered or illustrative sample readings. This application does not fetch live weather or forecast data.

## Features

- **Weather dashboard:** total observations and most recent location, temperature (°C), humidity (%), wind speed (km/h) and condition.
- **Full CRUD:** add, view, edit and delete weather observations.
- **Search and filter:** search by location, filter by weather condition, or combine both.
- **Responsive UI:** desktop/mobile layout, weather icons, loading and empty states, informative notifications and delete confirmation.
- **Express REST API:** structured JSON responses, input validation and useful HTTP status codes.
- **Middleware:** request logging, JSON/URL-encoded body parsing, static-file serving and centralized error handling.
- **Configurable storage:** local JSON with atomic file replacement or GitHub Contents API-backed JSON with SHA conflict retries.
- **Render hosting:** production start script, health endpoint, Blueprint configuration and build filters.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript, Fetch API |
| Backend | Node.js, Express.js |
| Storage | Local JSON / GitHub repository JSON using GitHub REST API |
| Version control | Git, GitHub |
| Hosting | Render |
| API testing | HTTP checks and Postman |

## Application architecture

```mermaid
flowchart TD
    U[User browser] -->|Fetch / HTTP| E[Express server]
    E --> M[Logging, parsing and static middleware]
    M --> R[Weather routes]
    R --> V[Server-side validation for POST and PUT]
    R --> S[Storage service]
    S --> L[Local data/weather.json]
    S --> G[GitHub Contents API]
    G --> J[Repository data/weather.json]
    R -->|JSON response| U
    E -->|HTML / CSS / JS| U
```

A single Express process serves both the frontend and backend. The browser sends requests to the `/api/weather` endpoints. The storage service selects local or GitHub storage according to `STORAGE_MODE`.

## Repository structure

```text
weatherStationSystem/
├── data/
│   └── weather.json
├── middleware/
│   ├── logger.js
│   └── validation.js
├── public/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── routes/
│   └── weatherRoutes.js
├── services/
│   └── storageService.js
├── server.js
├── package.json
├── package-lock.json
├── render.yaml
├── .env.example
├── .gitignore
└── README.md
```

## Run locally

**Requirements:** Node.js 18+ and npm (a supported LTS release is recommended).

```bash
git clone https://github.com/anil-4115/weatherStationSystem.git
cd weatherStationSystem
npm ci
npm start
```

Then open **http://localhost:3000**. Use `Ctrl+C` to stop the server.

For development with Node.js file watching:

```bash
npm run dev
```

By default, the app uses `STORAGE_MODE=local` and reads/writes `data/weather.json`. You can set `WEATHER_DATA_FILE` to another local path when testing.

## API reference

Local base URL: `http://localhost:3000`  
Production base URL: `https://weatherstationsystem.onrender.com`

| Method | Endpoint | Purpose | Success |
| --- | --- | --- | --- |
| GET | `/` | Serve dashboard | 200 |
| GET | `/api/health` | Check server availability | 200 |
| GET | `/api/weather` | List observations | 200 |
| GET | `/api/weather?search=Pune` | Search locations | 200 |
| GET | `/api/weather?condition=Cloudy` | Filter conditions | 200 |
| GET | `/api/weather?search=Pune&condition=Cloudy` | Combined filtering | 200 |
| GET | `/api/weather/:id` | Get a single observation | 200 |
| POST | `/api/weather` | Create an observation | 201 |
| PUT | `/api/weather/:id` | Update an observation | 200 |
| DELETE | `/api/weather/:id` | Delete an observation | 200 |

### Example create/update request

`POST /api/weather` or `PUT /api/weather/:id`, header `Content-Type: application/json`:

```json
{
  "location": "Pune",
  "temperature": 26,
  "humidity": 55,
  "wind": 12,
  "condition": "Sunny"
}
```

New records receive a generated UUID and timestamp. Use the returned record ID for edit/delete requests.

### Validation and error handling

- **Location:** nonempty text, up to 100 characters.
- **Temperature:** numeric, −90 to 60 °C.
- **Humidity:** numeric, 0–100%.
- **Wind speed:** numeric, 0–400 km/h.
- **Condition:** one of `Sunny`, `Cloudy`, `Rainy`, `Stormy`, `Foggy`, `Snowy`.
- **Record IDs:** sample IDs or UUID-format IDs.
- **Errors:** 400 for validation/malformed input, 404 for missing records/routes, 413 for oversized request bodies, and service errors when storage fails.

Example validation response:

```json
{
  "success": false,
  "message": "Humidity must be a number between 0 and 100",
  "errors": ["Humidity must be a number between 0 and 100"]
}
```

## Storage configuration

### Option A: Local JSON (default)

`STORAGE_MODE=local` uses `data/weather.json`. A unique temporary file followed by rename reduces partial-write risk. Local data survives an ordinary local server restart, but **the filesystem on Render's free service is ephemeral**.

### Option B: GitHub-backed JSON

GitHub mode is implemented in `services/storageService.js`. It uses the GitHub Repository Contents API to read the file and update its contents using the current blob SHA. Mutations are queued within the running process and SHA conflicts are retried up to three attempts.

Copy `.env.example` to `.env` for local configuration (the file is ignored by Git), or set environment variables on Render:

| Variable | Value |
| --- | --- |
| `STORAGE_MODE` | `github` |
| `GITHUB_OWNER` | `anil-4115` |
| `GITHUB_REPO` | `weatherStationSystem` |
| `GITHUB_BRANCH` | `main` |
| `GITHUB_FILE_PATH` | `data/weather.json` |
| `GITHUB_TOKEN` | **Secret token**, fine-grained with repository Contents read/write access |

Example for Node.js 24 when using a local `.env` file:

```bash
node --env-file=.env server.js
```

> **Security:** Keep `GITHUB_TOKEN` only in server-side environment settings. Never commit the token, put it into frontend JavaScript, or share it publicly. The repository is public, so weather records and their history are visible to others. Do not store sensitive information.

GitHub storage is intended for a small-scale demo, not a high-traffic production database. GitHub API requests, token expiry and write conflicts can affect availability. If a write times out, refresh before retrying because the commit may already have succeeded. Anyone with access to the unauthenticated application can submit, modify or delete observations.

## Deployment on Render

**Deployed URL:** **https://weatherstationsystem.onrender.com**

The repository includes `render.yaml` for a Render Blueprint with:

| Setting | Value |
| --- | --- |
| Service | Node.js Web Service |
| Plan | Free |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Node version | `24.16.0` |
| Storage mode | `github` (as configured in Blueprint) |

To deploy a new instance:

1. Connect this repository to Render, using **New → Blueprint**, or create a Web Service manually.
2. Use branch `main` and the settings above.
3. In **Environment**, securely set `GITHUB_TOKEN`. The Blueprint supplies the other storage values.
4. Deploy and open the service URL.
5. Test both the dashboard and `/api/weather`. A successful `/api/health` response only confirms the Express server is running, not that GitHub storage is available.

The Blueprint ignores changes to `data/weather.json` for deployment builds, preventing ordinary data updates from triggering redeploys. If configuring an existing service manually, add that ignored path under **Build Filters**.

## Quick API checks

With the local server running, use these read-only checks. In Windows PowerShell, use `curl.exe` in place of `curl`.

```bash
curl -i http://localhost:3000/api/health
curl -i "http://localhost:3000/api/weather?search=Pune&condition=Cloudy"
curl -i http://localhost:3000/api/weather/not-an-id
```

Expect `200` from the health and filtered-list routes, even if the filtered list is empty, and `400` for a malformed ID. A valid sample ID or UUID that is not stored returns `404`. The weather route checks storage as well as routing; the health route checks only that Express responds.

## Testing

During development, Codex reported **37 successful HTTP checks**, including routing, CRUD operations, filtering, JSON/URL-encoded requests, invalid input, malformed/oversized requests, missing routes and local restart persistence.

Browser checks covered dashboard metrics, sample labels, form submission, search/filtering, editing and delete confirmation at desktop (1280px) and mobile (375px) widths. `npm install` and `npm ci` completed in the reported local tests.

These describe the **local development-stage tests**. Independently verify GitHub-backed persistence and all live endpoints after configuring Render.

## Known limitations

- Manual/sample observations, not live weather conditions.
- No account system or user-level access controls.
- Local JSON is ephemeral on free Render instances.
- GitHub-backed JSON depends on external API availability, token validity, API limits and branch permissions.
- On a public repository, data and changes are publicly visible in commit history.
- Cold starts may occur on free hosting.

## Author

**Anil Verma** — Software Engineering student  
GitHub: **[anil-4115](https://github.com/anil-4115)**

Created to demonstrate Express routing, middleware, form processing, server-side validation, request-response handling, REST API development, error handling and cloud deployment.
