# NutriScan

NutriScan is a local calorie and macronutrient tracking web app. Upload or drop a food photo to identify the dish using a local CLIP image classification model (`@xenova/transformers`), view full macro breakdowns, adjust item quantities in real time, store meals in SQLite, and track personalized weekly goals.

## Features

- **Photo Food Scanning (No API Key Required):** Automatically classifies uploaded or captured food images locally using `Xenova/clip-vit-base-patch32` (quantized ONNX model cached in `models_cache/`).
- **100 Built-In Dishes + Custom Dish Learning:** Includes 100 pre-loaded dishes (fitness meals, Indian staples, breakfasts, global mains, snacks, and drinks). Low-confidence or new dishes can be renamed and saved to the `custom_dishes` table so future scans recognize them.
- **Full Macronutrient Breakdown:** Tracks **Calories (kcal)**, **Protein (g)**, **Carbs (g)**, **Fat (g)**, **Fiber (g)**, **Sugar (g)**, and **Sodium (mg)**.
- **Live Quantity Recalculation:** Update the quantity of any detected item (e.g., `150 g` to `100 g`) to proportionally recalculate all macros immediately. Also includes meal-wide portion scale buttons (`0.5x` to `2x`).
- **Personalized Weekly Goals:** Calculates BMR, TDEE, daily targets, and 7-day weekly budgets using the Mifflin-St Jeor equation based on age, sex, height, weight, activity level, goal (`lose` / `maintain` / `gain`), pace, and diet preference.
- **SQLite Persistence:** Automatically saves profile data, weekly goals, meals, meal items, and custom dishes to `data/nutriscan.db` via `sql.js`.
- **Dashboard & Meal Log:** Daily calorie ring, macro progress bars, 7-day calorie chart, date-filtered meal history, inline edit, and delete support.
- **Light & Dark Mode:** Built-in theme toggle saved in browser `localStorage`.

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Backend:** Node.js (v20+), Express.js, Multer, Dotenv
- **Image Classification:** `@xenova/transformers` (`Xenova/clip-vit-base-patch32`)
- **Database:** SQLite via `sql.js`

## Getting Started

1. Clone or download this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.

On the first run, the quantized CLIP model downloads into `models_cache/` automatically. Subsequent runs work offline.

## Project Structure

```text
.
├── server.js            # Express REST API, SQLite setup, weekly goal calculator
├── localScanner.js      # Local CLIP zero-shot image classification module
├── dishes.js            # 100-dish nutrition catalog
├── public/
│   ├── index.html       # Frontend layout (Home, Scan Food, My Goals, Meal Log)
│   ├── styles.css       # Light and dark mode styling
│   └── app.js           # Client logic, live quantity scaling, API integration
├── package.json         # Dependencies and scripts
├── .env.example         # Optional environment configuration
└── .gitignore           # Excludes node_modules, model cache, DB, uploads, .env
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/status` | Server and local scanner status |
| `GET` | `/api/dishes` | List built-in and custom dishes |
| `POST` | `/api/dishes` | Save or update a custom dish |
| `DELETE` | `/api/dishes/:id` | Delete a custom dish |
| `POST` | `/api/scan` | Upload an image and run local CLIP classification |
| `GET` | `/api/meals` | Fetch logged meals (supports `?date=YYYY-MM-DD`) |
| `POST` | `/api/meals` | Save a meal and its items |
| `PUT` | `/api/meals/:id` | Update a saved meal |
| `DELETE` | `/api/meals/:id` | Delete a saved meal |
| `GET` | `/api/profile` | Fetch profile, daily targets, and current week goal |
| `PUT` | `/api/profile` | Update profile and regenerate weekly goal |
| `GET` | `/api/dashboard` | Today's summary, 7-day chart data, and goal history |

## Notes

- Uploaded photos are saved locally in `uploads/`.
- Database records are persisted to `data/nutriscan.db`.
- Both `uploads/`, `data/*.db`, `models_cache/`, and `node_modules/` are ignored via `.gitignore`.
