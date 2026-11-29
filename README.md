# VayuMitra — Urban Air Quality & Winter Smog Assistant

> **PromptWars Virtual — Challenge 06 Submission**  
> **Chosen Vertical:** **Urban Indian Families & Multi-Generational Households** (supporting children, senior citizens, respiratory-sensitive members, and daily commuters)

VayuMitra is a GenAI-powered urban air quality assistant built to help Indian households navigate severe winter smog and urban air pollution. Instead of showing raw numbers alone, it pairs **live real-time air quality telemetry** across India with **household-aware daily routines**, **indoor air quality hacks**, **quantified direct health & emission impacts**, and a **telemetry-grounded GenAI Advisor**.

---

## 1. Chosen Vertical & Personalization Logic

Two households living in the same polluted city should not receive identical advice. VayuMitra models a complete Indian household profile:

- **Vulnerable Members:** Number of young children (`<12`), senior citizens (`60+`), and respiratory/asthma sensitivities.
- **Mobility & Commute:** Primary mode (`petrol_car`, `two_wheeler`, `metro_train`, `bus`, `ev_cab`, `walk_cycle`, `wfh`) and daily commute distance (`km/day`).
- **Indoor Environment:** True HEPA air purifier ownership, kitchen chimney/exhaust availability, cooking fuel (`lpg`, `mixed`, `induction`), indoor incense/dhoop/mosquito coil habits, and indoor plants.

### 1-Click Sample Profiles (For Evaluators)
To make evaluation effortless, VayuMitra includes four ready-to-load sample Indian household presets in the sidebar:
1. **Delhi NCR Young Family** — 2 kids under 12, 1 senior with asthma, 28 km petrol car commute, HEPA purifier, daily incense.
2. **Kolkata Multi-Gen Home** — 2 senior parents, bus commute, no purifier/chimney yet, daily incense.
3. **Mumbai Working Couple** — 22 km two-wheeler commute, coastal humidity, kitchen chimney, no purifier.
4. **Bengaluru Eco-Conscious Flat** — Metro commute, induction cooking, outdoor fitness focus.

---

## 2. How the Solution Works

### A. Real-Time Air Quality & Meteorology (Never AI-Generated)
- **Live Data Sources:** Fetches real-time pollutant concentrations (`PM2.5`, `PM10`, `NO2`, `SO2`, `CO`, `O3`, `dust`, `US AQI`, `European AQI`), 24–48 hour hourly forecasts, and current weather (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`) from the public **Open-Meteo CAMS Air Quality, Weather, and Geocoding APIs** across all Indian cities and towns.
- **Official India CPCB NAQI Calculation (`src/domain/cpcbAqi.ts`):** Computes official Indian National AQI (`0–500`), category (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`), and prominent pollutant using CPCB breakpoint tables, while displaying the exact source and observation timestamp.
- **Winter Smog Inversion Detection:** Flags stagnant inversion episodes when wind speed is low (`≤ 8 km/h`), temperatures are cool (`≤ 26°C`), and `PM2.5 ≥ 60 µg/m³`.

### B. 24-Hour Clean-Air & Ventilation Window Engine (`src/domain/recommendationEngine.ts`)
- Scans the next 24 hours of daytime hourly forecasts (`09:00–17:00`) to detect the lowest-PM2.5 3-hour window (`startLabel`–`endLabel`).
- Advises brief cross-ventilation if daytime PM2.5 dips to `≤ 90 µg/m³`, or explicitly warns households to **keep exterior windows sealed** when severe smog persists all day.

### C. Three Core Action Pillars
1. **Low-Emission Daily Routine (Morning / Afternoon / Evening):** Tailors outdoor play, senior walks, school/office commute tips (cabin recirculation, N95 masks, Metro/carpool shifts, trip chaining), and evening sealing schedules to forecast hourly PM2.5.
2. **Indoor Air Quality Hacks (Interactive Checklist):** Prioritizes ventilation timing, HEPA placement or DIY MERV-13 box-fan filtration, stopping agarbatti/mosquito coils indoors, kitchen exhaust timing, wet mopping vs dry sweeping, and realistic guidance on indoor plants. Checking/unchecking actions updates the household's exposure reduction live.
3. **Direct Impact & Sustainable Alternatives:** Calculates daily PM2.5 inhaled avoided (`µg/day`), Berkeley Earth cigarette-equivalents avoided, weekly community `CO2` (`kg`), exhaust `PM2.5` (`g`), `NOx` (`g`), and `₹` fuel savings.

### D. Grounded GenAI Advisor (`src/services/advisorApi.ts` & `api/advisor.ts`)
- Injects live city telemetry, 24h ventilation window, and household profile into a strict system prompt so **Google Gemini (`gemini-2.5-flash`)** reasons strictly over real fetched data without hallucinating AQI figures.
- Supports a **server-side `/api/advisor` proxy** (`GEMINI_API_KEY` kept off the client) as well as an optional **session-only BYOK** input (`sessionStorage`, never persisted to disk).
- **Zero-Downtime Fallback (`src/services/localAdvisorEngine.ts`):** If no API key is configured or an upstream token expires during review, the advisor seamlessly answers via the telemetry-grounded Smart Local Engine so the live app never breaks.

---

## 3. Assumptions Made

1. **Inhalation Rate:** Assumes a weighted average daily breathing volume of `14.4 m³/day` (~10 L/min) for light-to-moderate household activity.
2. **Indoor Infiltration:** Models unmitigated urban Indian indoor `PM2.5` baseline at `0.72 × outdoor PM2.5` plus indoor combustion loads (`+35 µg/m³` for indoor incense/coils, `+18 µg/m³` for unvented LPG cooking).
3. **Cigarette-Equivalent Reference:** Uses the Berkeley Earth air pollution equivalence (`22 µg/m³` over 24h ≈ `316.8 µg` inhaled ≈ `1` cigarette/day).
4. **Commute Emission Factors:** Uses representative Indian urban tailpipe averages comparing solo petrol cars and two-wheelers against electric Metro/rail and carpooling.

---

## 4. Tech Stack & Project Structure

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Zod
- **Serverless Proxy (Optional):** Vercel/Node handler in [`api/advisor.ts`](api/advisor.ts)
- **Testing:** Vitest + React Testing Library + jsdom

```text
├── .github/workflows/ci.yml        # Automated CI quality gate (typecheck, lint, test, build)
├── api/
│   └── advisor.ts                  # Optional server-side Gemini proxy (Zod-validated)
├── src/
│   ├── state/
│   │   ├── telemetrySlice.ts       # Pure reducer slice for city, live report & fetch state
│   │   ├── householdSlice.ts       # Pure reducer slice for household profile & checked hacks
│   │   └── airQualityStore.ts      # Combined slice store & derived planner selector
│   ├── context/
│   │   └── AirQualityContext.tsx   # React Context provider with stale-request cancellation
│   ├── domain/
│   │   ├── constants.ts            # Named CPCB, inhalation, and emission benchmarks
│   │   ├── cpcbAqi.ts              # Official CPCB NAQI breakpoints, GRAP stages & inversion detector
│   │   ├── presets.ts              # Indian cities & 4 sample household presets
│   │   ├── ventilationPlanner.ts   # 24h daytime clean-air window selector
│   │   ├── routinePlanner.ts       # Morning / Afternoon / Evening personalized routine engine
│   │   ├── indoorHacksPlanner.ts   # Prioritized indoor filtration & source-control planner
│   │   ├── impactCalculator.ts     # Transparent PM2.5 exposure & CO2/NOx/INR savings math
│   │   └── recommendationEngine.ts # Clean barrel re-export
│   ├── hooks/
│   │   ├── useAdvisorChat.ts       # Chat state, dynamic greeting & session key management
│   │   ├── useCitySearch.ts        # Debounced city search, dropdown & geolocation hook
│   │   └── useDebouncedValue.ts    # Reusable debounce hook
│   ├── services/
│   │   ├── airQualityApi.ts        # Open-Meteo live AQI, weather & geocoding client
│   │   ├── geminiClient.ts         # Shared timeout-safe Gemini REST + Zod parser
│   │   ├── advisorApi.ts           # Grounded Gemini + fallback orchestrator
│   │   ├── localAdvisorEngine.ts   # Intent-routed zero-downtime Smart Local Engine
│   │   └── profileStorage.ts       # Zod-validated localStorage persistence
│   ├── utils/
│   │   └── ttlCache.ts             # Generic in-memory TTL cache
│   ├── components/                 # Modular accessible UI components, ErrorBoundary & tab panels
│   ├── types/airQuality.ts         # Shared strict TypeScript domain types
│   └── App.tsx                     # Lean responsive layout shell
├── .prettierrc                     # Consistent formatting rules
├── vercel.json                     # Security & CSP headers
└── .env.example                    # Optional server env template
```

---

## 5. Running Locally & Testing

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure server-side Gemini key in .env (for Vercel / serverless)
cp .env.example .env

# 3. Start development server
npm run dev

# 4. Run unit & integration tests
npm test

# 5. Lint and production build
npm run lint
npm run build
```

