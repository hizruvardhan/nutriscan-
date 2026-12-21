require('dotenv').config();
const express = require('express');
const multer = require('multer');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { getScannerState, warmupScanner, scanImageLocally, getAllDishes, DISHES } = require('./localScanner');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'nutriscan.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg';
    cb(null, `meal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Only image files are allowed'));
  }
});

let db;

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  const lastId = queryOne('SELECT last_insert_rowid() AS id')?.id;
  saveDb();
  return lastId;
}

function getMonday(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toISODate(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function calculateTargets(profile) {
  const weight = Number(profile.weight_kg) || 70;
  const height = Number(profile.height_cm) || 170;
  const age = Number(profile.age) || 28;
  const sex = profile.sex || 'male';
  const activityMap = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9
  };
  const mult = activityMap[profile.activity_level] || 1.55;

  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'female' ? -161 : 5);
  const tdee = bmr * mult;

  const rate = Math.max(0.1, Math.min(1.0, Number(profile.weekly_rate_kg) || 0.5));
  let dailyCal = tdee;
  if (profile.goal_type === 'lose') dailyCal = tdee - rate * 1100;
  else if (profile.goal_type === 'gain') dailyCal = tdee + rate * 850;

  const minCal = sex === 'female' ? 1200 : 1500;
  dailyCal = Math.round(Math.max(minCal, dailyCal));

  const splits = {
    balanced: { p: 0.28, c: 0.42, f: 0.30 },
    high_protein: { p: 0.38, c: 0.35, f: 0.27 },
    low_carb: { p: 0.35, c: 0.20, f: 0.45 },
    keto: { p: 0.25, c: 0.05, f: 0.70 },
    vegetarian: { p: 0.24, c: 0.48, f: 0.28 }
  };
  const split = splits[profile.diet_pref] || splits.balanced;

  const protein = Math.round((dailyCal * split.p) / 4);
  const carbs = Math.round((dailyCal * split.c) / 4);
  const fat = Math.round((dailyCal * split.f) / 9);
  const fiber = Math.round((dailyCal / 1000) * 14);
  const sugar = Math.round((dailyCal * 0.08) / 4);
  const sodium = 2300;
  const waterLiters = Number((weight * 0.035).toFixed(1));

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    daily: { calories: dailyCal, protein, carbs, fat, fiber, sugar, sodium, water_liters: waterLiters },
    weekly: {
      calories: dailyCal * 7,
      protein: protein * 7,
      carbs: carbs * 7,
      fat: fat * 7,
      fiber: fiber * 7,
      water_liters: Number((waterLiters * 7).toFixed(1))
    }
  };
}

function upsertCurrentWeekGoal(profile) {
  const targets = calculateTargets(profile);
  const monday = getMonday();
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const weekStart = toISODate(monday);
  const weekEnd = toISODate(sunday);

  const existing = queryOne('SELECT id FROM weekly_goals WHERE week_start = ?', [weekStart]);
  const note =
    profile.goal_type === 'lose'
      ? `Target -${profile.weekly_rate_kg} kg/week (${profile.diet_pref.replace('_', ' ')})`
      : profile.goal_type === 'gain'
      ? `Target +${profile.weekly_rate_kg} kg/week (${profile.diet_pref.replace('_', ' ')})`
      : `Maintain weight (${profile.diet_pref.replace('_', ' ')})`;

  if (existing) {
    run(
      `UPDATE weekly_goals
       SET week_end=?, calorie_target=?, protein_target=?, carbs_target=?, fat_target=?,
           fiber_target=?, sugar_limit=?, sodium_limit=?, water_liters_target=?, notes=?
       WHERE id=?`,
      [
        weekEnd,
        targets.weekly.calories,
        targets.weekly.protein,
        targets.weekly.carbs,
        targets.weekly.fat,
        targets.weekly.fiber,
        targets.daily.sugar * 7,
        targets.daily.sodium * 7,
        targets.weekly.water_liters,
        note,
        existing.id
      ]
    );
  } else {
    run(
      `INSERT INTO weekly_goals
       (week_start, week_end, calorie_target, protein_target, carbs_target, fat_target, fiber_target, sugar_limit, sodium_limit, water_liters_target, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        weekStart,
        weekEnd,
        targets.weekly.calories,
        targets.weekly.protein,
        targets.weekly.carbs,
        targets.weekly.fat,
        targets.weekly.fiber,
        targets.daily.sugar * 7,
        targets.daily.sodium * 7,
        targets.weekly.water_liters,
        note
      ]
    );
  }
  return targets;
}

async function initDatabase() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT 'Guest',
      age INTEGER NOT NULL DEFAULT 27,
      sex TEXT NOT NULL DEFAULT 'male',
      height_cm REAL NOT NULL DEFAULT 175,
      weight_kg REAL NOT NULL DEFAULT 72,
      activity_level TEXT NOT NULL DEFAULT 'moderate',
      goal_type TEXT NOT NULL DEFAULT 'lose',
      weekly_rate_kg REAL NOT NULL DEFAULT 0.5,
      diet_pref TEXT NOT NULL DEFAULT 'balanced',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS weekly_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_start TEXT NOT NULL UNIQUE,
      week_end TEXT NOT NULL,
      calorie_target INTEGER NOT NULL,
      protein_target INTEGER NOT NULL,
      carbs_target INTEGER NOT NULL,
      fat_target INTEGER NOT NULL,
      fiber_target INTEGER NOT NULL,
      sugar_limit INTEGER NOT NULL DEFAULT 350,
      sodium_limit INTEGER NOT NULL DEFAULT 16100,
      water_liters_target REAL NOT NULL,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      meal_type TEXT NOT NULL DEFAULT 'lunch',
      image_url TEXT,
      calories REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      fiber REAL NOT NULL DEFAULT 0,
      sugar REAL NOT NULL DEFAULT 0,
      sodium REAL NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      notes TEXT DEFAULT '',
      logged_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meal_id INTEGER NOT NULL,
      food_name TEXT NOT NULL,
      portion TEXT NOT NULL DEFAULT '1 serving',
      calories REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      fiber REAL NOT NULL DEFAULT 0,
      sugar REAL NOT NULL DEFAULT 0,
      sodium REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS custom_dishes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      portion TEXT NOT NULL DEFAULT '1 serving',
      prompt TEXT NOT NULL,
      calories REAL NOT NULL,
      protein REAL NOT NULL,
      carbs REAL NOT NULL,
      fat REAL NOT NULL,
      fiber REAL NOT NULL DEFAULT 0,
      sugar REAL NOT NULL DEFAULT 0,
      sodium REAL NOT NULL DEFAULT 0,
      items_json TEXT NOT NULL,
      image_url TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const profile = queryOne('SELECT * FROM user_profile WHERE id = 1');
  if (!profile) {
    db.run(
      `INSERT INTO user_profile (id, name, age, sex, height_cm, weight_kg, activity_level, goal_type, weekly_rate_kg, diet_pref)
       VALUES (1, 'Guest', 27, 'male', 175, 72, 'moderate', 'lose', 0.5, 'high_protein')`
    );
  }
  const activeProfile = queryOne('SELECT * FROM user_profile WHERE id = 1');
  upsertCurrentWeekGoal(activeProfile);
  saveDb();
}

let runtimeGeminiKey = (process.env.GEMINI_API_KEY || '').trim();

function getApiKey() {
  return runtimeGeminiKey;
}

function saveApiKeyToEnv(key) {
  const envPath = path.join(__dirname, '.env');
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const lines = existing
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('GEMINI_API_KEY='));
  lines.push(`GEMINI_API_KEY=${key}`);
  fs.writeFileSync(envPath, lines.join('\n') + '\n', 'utf8');
  runtimeGeminiKey = key;
  process.env.GEMINI_API_KEY = key;
}

async function analyzeWithGemini(filePath, mimeType, hint = '') {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  const base64 = fs.readFileSync(filePath).toString('base64');
  const prompt = `Analyze this food photo carefully${hint ? ` (user hint: "${hint}")` : ''}.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "meal_name": "Short descriptive meal name",
  "confidence": "high" | "medium" | "low",
  "note": "Brief 1-sentence assumption note",
  "items": [
    {
      "food_name": "Food item",
      "portion": "Estimated serving e.g. 150 g",
      "calories": 0,
      "protein": 0,
      "carbs": 0,
      "fat": 0,
      "fiber": 0,
      "sugar": 0,
      "sodium": 0
    }
  ]
}
Provide realistic numeric estimates (grams for macros/fiber/sugar, mg for sodium, kcal for calories).`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const parsed = JSON.parse(cleaned);
  return {
    meal_name: parsed.meal_name || 'Scanned Meal',
    confidence: parsed.confidence || 'medium',
    source: 'gemini-vision',
    note: parsed.note || 'Analyzed with Gemini Vision AI.',
    items: Array.isArray(parsed.items) ? parsed.items : []
  };
}

function sumMacros(items) {
  return items.reduce(
    (acc, it) => ({
      calories: Math.round((acc.calories + (Number(it.calories) || 0)) * 10) / 10,
      protein: Math.round((acc.protein + (Number(it.protein) || 0)) * 10) / 10,
      carbs: Math.round((acc.carbs + (Number(it.carbs) || 0)) * 10) / 10,
      fat: Math.round((acc.fat + (Number(it.fat) || 0)) * 10) / 10,
      fiber: Math.round((acc.fiber + (Number(it.fiber) || 0)) * 10) / 10,
      sugar: Math.round((acc.sugar + (Number(it.sugar) || 0)) * 10) / 10,
      sodium: Math.round(acc.sodium + (Number(it.sodium) || 0))
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  );
}

function getCustomDishRows() {
  return queryAll('SELECT * FROM custom_dishes ORDER BY id DESC');
}

app.get('/api/status', (_, res) => {
  const customRows = getCustomDishRows();
  const scanner = getScannerState(customRows.length);
  res.json({
    ok: true,
    mode: 'local-clip-vision',
    aiConfigured: true,
    scanner,
    dbPath: 'data/nutriscan.db'
  });
});

app.get('/api/dishes', (_, res) => {
  const all = getAllDishes(getCustomDishRows());
  res.json(all.map(({ prompt, ...rest }) => rest));
});

app.post('/api/dishes', (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Dish name is required.' });

  const items = Array.isArray(b.items) ? b.items : [];
  const totals = items.length ? sumMacros(items) : sumMacros([b]);
  const portion = String(b.portion || (items[0] && items[0].portion) || '1 serving').slice(0, 60);
  const prompt = `a photo of ${name.toLowerCase()}, freshly served food dish or meal`;

  const existing = queryOne('SELECT id FROM custom_dishes WHERE lower(name) = lower(?)', [name]);
  let id;
  if (existing) {
    run(
      `UPDATE custom_dishes
       SET name=?, portion=?, prompt=?, calories=?, protein=?, carbs=?, fat=?, fiber=?, sugar=?, sodium=?, items_json=?, image_url=COALESCE(?, image_url)
       WHERE id=?`,
      [name, portion, prompt, totals.calories, totals.protein, totals.carbs, totals.fat, totals.fiber, totals.sugar, totals.sodium, JSON.stringify(items), b.image_url || null, existing.id]
    );
    id = existing.id;
  } else {
    id = run(
      `INSERT INTO custom_dishes (name, portion, prompt, calories, protein, carbs, fat, fiber, sugar, sodium, items_json, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, portion, prompt, totals.calories, totals.protein, totals.carbs, totals.fat, totals.fiber, totals.sugar, totals.sodium, JSON.stringify(items), b.image_url || null]
    );
  }
  const saved = queryOne('SELECT * FROM custom_dishes WHERE id = ?', [id]);
  res.status(201).json({ ...saved, custom: true, updated: Boolean(existing) });
});

app.delete('/api/dishes/:id', (req, res) => {
  const id = Number(req.params.id);
  run('DELETE FROM custom_dishes WHERE id = ?', [id]);
  res.json({ deleted: true, id });
});

app.get('/api/profile', (_, res) => {
  const profile = queryOne('SELECT * FROM user_profile WHERE id = 1');
  const targets = calculateTargets(profile);
  const weekGoal = queryOne('SELECT * FROM weekly_goals WHERE week_start = ?', [toISODate(getMonday())]);
  res.json({ profile, targets, weekGoal });
});

app.put('/api/profile', (req, res) => {
  const b = req.body || {};
  run(
    `UPDATE user_profile
     SET name=?, age=?, sex=?, height_cm=?, weight_kg=?, activity_level=?, goal_type=?, weekly_rate_kg=?, diet_pref=?, updated_at=CURRENT_TIMESTAMP
     WHERE id = 1`,
    [
      String(b.name || 'Guest').slice(0, 60),
      Math.max(10, Math.min(100, Number(b.age) || 27)),
      b.sex === 'female' ? 'female' : 'male',
      Math.max(100, Math.min(250, Number(b.height_cm) || 175)),
      Math.max(30, Math.min(300, Number(b.weight_kg) || 72)),
      ['sedentary', 'light', 'moderate', 'active', 'very_active'].includes(b.activity_level) ? b.activity_level : 'moderate',
      ['lose', 'maintain', 'gain'].includes(b.goal_type) ? b.goal_type : 'maintain',
      Math.max(0.1, Math.min(1.0, Number(b.weekly_rate_kg) || 0.5)),
      ['balanced', 'high_protein', 'low_carb', 'keto', 'vegetarian'].includes(b.diet_pref) ? b.diet_pref : 'balanced'
    ]
  );
  const profile = queryOne('SELECT * FROM user_profile WHERE id = 1');
  const targets = upsertCurrentWeekGoal(profile);
  const weekGoal = queryOne('SELECT * FROM weekly_goals WHERE week_start = ?', [toISODate(getMonday())]);
  res.json({ profile, targets, weekGoal });
});

app.post('/api/scan', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Please upload a food image.' });
    const imageUrl = `/uploads/${req.file.filename}`;
    const result = await scanImageLocally(req.file.path, getCustomDishRows());
    res.json({
      ...result,
      image_url: imageUrl,
      totals: sumMacros(result.items)
    });
  } catch (err) {
    console.error('Local scan error:', err);
    res.status(500).json({ error: err.message || 'Scan failed' });
  }
});

app.post('/api/meals', (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length && !b.calories) {
    return res.status(400).json({ error: 'Provide at least one food item.' });
  }

  const totals = items.length
    ? sumMacros(items)
    : sumMacros([
        {
          calories: b.calories,
          protein: b.protein,
          carbs: b.carbs,
          fat: b.fat,
          fiber: b.fiber,
          sugar: b.sugar,
          sodium: b.sodium
        }
      ]);

  const loggedAt = b.logged_at ? new Date(b.logged_at).toISOString() : new Date().toISOString();
  const mealId = run(
    `INSERT INTO meals (name, meal_type, image_url, calories, protein, carbs, fat, fiber, sugar, sodium, source, notes, logged_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      String(b.name || 'Scanned Meal').slice(0, 100),
      ['breakfast', 'lunch', 'dinner', 'snack'].includes(b.meal_type) ? b.meal_type : 'lunch',
      b.image_url || null,
      totals.calories,
      totals.protein,
      totals.carbs,
      totals.fat,
      totals.fiber,
      totals.sugar,
      totals.sodium,
      String(b.source || 'manual'),
      String(b.notes || ''),
      loggedAt
    ]
  );

  for (const it of items) {
    db.run(
      `INSERT INTO meal_items (meal_id, food_name, portion, calories, protein, carbs, fat, fiber, sugar, sodium)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        mealId,
        String(it.food_name || 'Food item'),
        String(it.portion || '1 serving'),
        Number(it.calories) || 0,
        Number(it.protein) || 0,
        Number(it.carbs) || 0,
        Number(it.fat) || 0,
        Number(it.fiber) || 0,
        Number(it.sugar) || 0,
        Number(it.sodium) || 0
      ]
    );
  }
  saveDb();

  const saved = queryOne('SELECT * FROM meals WHERE id = ?', [mealId]);
  saved.items = queryAll('SELECT * FROM meal_items WHERE meal_id = ?', [mealId]);
  res.status(201).json(saved);
});

app.get('/api/meals', (req, res) => {
  const date = req.query.date;
  let meals;
  if (date) {
    meals = queryAll('SELECT * FROM meals WHERE substr(logged_at, 1, 10) = ? ORDER BY logged_at DESC', [date]);
  } else {
    meals = queryAll('SELECT * FROM meals ORDER BY logged_at DESC LIMIT 60');
  }
  for (const m of meals) {
    m.items = queryAll('SELECT * FROM meal_items WHERE meal_id = ?', [m.id]);
  }
  res.json(meals);
});

app.put('/api/meals/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM meals WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Meal not found' });

  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  const totals = items.length
    ? sumMacros(items)
    : sumMacros([
        {
          calories: b.calories ?? existing.calories,
          protein: b.protein ?? existing.protein,
          carbs: b.carbs ?? existing.carbs,
          fat: b.fat ?? existing.fat,
          fiber: b.fiber ?? existing.fiber,
          sugar: b.sugar ?? existing.sugar,
          sodium: b.sodium ?? existing.sodium
        }
      ]);

  run(
    `UPDATE meals
     SET name=?, meal_type=?, calories=?, protein=?, carbs=?, fat=?, fiber=?, sugar=?, sodium=?, notes=?
     WHERE id=?`,
    [
      String(b.name || existing.name).slice(0, 100),
      ['breakfast', 'lunch', 'dinner', 'snack'].includes(b.meal_type) ? b.meal_type : existing.meal_type,
      totals.calories,
      totals.protein,
      totals.carbs,
      totals.fat,
      totals.fiber,
      totals.sugar,
      totals.sodium,
      String(b.notes ?? existing.notes ?? ''),
      id
    ]
  );

  if (items.length) {
    db.run('DELETE FROM meal_items WHERE meal_id = ?', [id]);
    for (const it of items) {
      db.run(
        `INSERT INTO meal_items (meal_id, food_name, portion, calories, protein, carbs, fat, fiber, sugar, sodium)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          String(it.food_name || 'Food item'),
          String(it.portion || '1 serving'),
          Number(it.calories) || 0,
          Number(it.protein) || 0,
          Number(it.carbs) || 0,
          Number(it.fat) || 0,
          Number(it.fiber) || 0,
          Number(it.sugar) || 0,
          Number(it.sodium) || 0
        ]
      );
    }
    saveDb();
  }

  const updated = queryOne('SELECT * FROM meals WHERE id = ?', [id]);
  updated.items = queryAll('SELECT * FROM meal_items WHERE meal_id = ?', [id]);
  res.json(updated);
});

app.delete('/api/meals/:id', (req, res) => {
  const id = Number(req.params.id);
  db.run('DELETE FROM meal_items WHERE meal_id = ?', [id]);
  run('DELETE FROM meals WHERE id = ?', [id]);
  res.json({ deleted: true, id });
});

app.get('/api/dashboard', (_, res) => {
  const profile = queryOne('SELECT * FROM user_profile WHERE id = 1');
  const targets = calculateTargets(profile);
  const monday = getMonday();
  const weekStart = toISODate(monday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const weekEnd = toISODate(sunday);
  const today = toISODate(new Date());

  const weekGoal = queryOne('SELECT * FROM weekly_goals WHERE week_start = ?', [weekStart]);
  const weekMeals = queryAll(
    'SELECT * FROM meals WHERE substr(logged_at, 1, 10) >= ? AND substr(logged_at, 1, 10) <= ? ORDER BY logged_at DESC',
    [weekStart, weekEnd]
  );

  const days = [];
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = toISODate(d);
    const dayMeals = weekMeals.filter((m) => m.logged_at.slice(0, 10) === iso);
    const totals = sumMacros(dayMeals);
    days.push({
      date: iso,
      label: dayNames[i],
      isToday: iso === today,
      mealCount: dayMeals.length,
      ...totals
    });
  }

  const todaySummary = days.find((d) => d.date === today) || sumMacros([]);
  const weekTotals = sumMacros(weekMeals);
  const activeDays = days.filter((d) => d.mealCount > 0).length;

  const history = queryAll('SELECT * FROM weekly_goals ORDER BY week_start DESC LIMIT 8');

  res.json({
    today,
    weekStart,
    weekEnd,
    profile,
    targets,
    weekGoal,
    todaySummary,
    weekTotals,
    activeDays,
    days,
    todayMeals: weekMeals.filter((m) => m.logged_at.slice(0, 10) === today),
    goalHistory: history
  });
});

app.get('/healthz', (_, res) => {
  res.status(200).json({ ok: true });
});

initDatabase()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`NutriScan running on http://0.0.0.0:${PORT}`);
      if (process.env.PRELOAD_MODEL === 'true') {
        warmupScanner();
      } else {
        console.log(`Scanner will load on first photo scan (${DISHES.length} dishes ready).`);
      }
    });
  })
  .catch((err) => {
    console.error('Database startup error:', err);
    process.exit(1);
  });

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});
