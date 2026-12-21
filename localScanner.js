const path = require('path');
const { DISHES } = require('./dishes');

let classifierPromise = null;
let lastError = null;
let isReady = false;

async function getClassifier() {
  if (classifierPromise) return classifierPromise;
  classifierPromise = (async () => {
    const { pipeline, env } = await import('@xenova/transformers');
    env.allowLocalModels = true;
    env.allowRemoteModels = true;
    env.cacheDir = path.join(__dirname, 'models_cache');

    const clf = await pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
      quantized: true
    });
    isReady = true;
    lastError = null;
    return clf;
  })().catch((err) => {
    lastError = err.message || String(err);
    classifierPromise = null;
    throw err;
  });
  return classifierPromise;
}

function getScannerState(customCount = 0) {
  return {
    ready: isReady,
    loading: Boolean(classifierPromise && !isReady),
    builtInCount: DISHES.length,
    customCount,
    dishCount: DISHES.length + customCount,
    error: lastError
  };
}

function warmupScanner() {
  getClassifier()
    .then(() => console.log(`Local AI Vision ready (${DISHES.length} built-in dishes indexed).`))
    .catch((err) => console.error('Local AI Vision warmup failed:', err.message));
}

function normalizeCustomDish(row) {
  let items = [];
  try {
    items = JSON.parse(row.items_json || '[]');
  } catch {
    items = [];
  }
  if (!items.length) {
    items = [
      {
        food_name: row.name,
        portion: row.portion || '1 serving',
        calories: row.calories,
        protein: row.protein,
        carbs: row.carbs,
        fat: row.fat,
        fiber: row.fiber,
        sugar: row.sugar,
        sodium: row.sodium
      }
    ];
  }
  return {
    id: `custom-${row.id}`,
    dbId: row.id,
    custom: true,
    name: row.name,
    portion: row.portion || '1 serving',
    prompt: row.prompt || `a photo of ${row.name.toLowerCase()}, freshly served food dish or meal`,
    calories: Number(row.calories) || 0,
    protein: Number(row.protein) || 0,
    carbs: Number(row.carbs) || 0,
    fat: Number(row.fat) || 0,
    fiber: Number(row.fiber) || 0,
    sugar: Number(row.sugar) || 0,
    sodium: Number(row.sodium) || 0,
    image_url: row.image_url || null,
    items
  };
}

function getAllDishes(customRows = []) {
  const custom = customRows.map(normalizeCustomDish);
  return [...DISHES.map((d) => ({ ...d, custom: false })), ...custom];
}

async function scanImageLocally(imagePath, customRows = []) {
  const clf = await getClassifier();
  const allDishes = getAllDishes(customRows);

  const byPrompt = new Map();
  const labels = [];
  for (const d of allDishes) {
    const label = byPrompt.has(d.prompt) ? `${d.prompt} (${d.name})` : d.prompt;
    byPrompt.set(label, d);
    labels.push(label);
  }

  const results = await clf(imagePath, labels);
  const top5 = results.slice(0, 5).map((r) => {
    const dish = byPrompt.get(r.label);
    return {
      id: dish.id,
      custom: Boolean(dish.custom),
      name: dish.name,
      portion: dish.portion,
      score: Math.round((r.score || 0) * 1000) / 10,
      calories: dish.calories,
      protein: dish.protein,
      carbs: dish.carbs,
      fat: dish.fat,
      fiber: dish.fiber,
      sugar: dish.sugar,
      sodium: dish.sodium,
      items: dish.items.map((it) => ({ ...it }))
    };
  });

  const best = top5[0];
  const second = top5[1];
  const gap = second ? best.score - second.score : best.score;
  const isUnknownLikely = best.score < 12 || gap < 2;
  const confLabel = best.score >= 25 ? 'high' : best.score >= 12 ? 'medium' : 'low';

  const note = isUnknownLikely
    ? `Low confidence match (${best.name} at ${best.score}%) — this food may not be in the ${allDishes.length}-dish library yet. Rename it, adjust quantities/macros, and keep "Save to scanner library" checked so the app recognizes it next time!`
    : `Matched locally from ${allDishes.length} dishes (${best.name}${best.custom ? ' ★ custom' : ''} at ${best.score}%). Edit any quantity or macro below.`;

  return {
    meal_name: best.name,
    confidence: `${best.score}% (${confLabel})`,
    is_low_confidence: isUnknownLikely,
    source: best.custom ? 'local-clip-custom' : 'local-clip-vision',
    note,
    items: best.items,
    alternatives: top5.slice(0, 3)
  };
}

module.exports = { getScannerState, warmupScanner, scanImageLocally, getAllDishes, DISHES };
