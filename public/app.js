const $ = (id) => document.getElementById(id);

let selectedFile = null;
let lastScanImageUrl = null;
let lastScanSource = 'manual';
let currentItems = [];
let baseItems = [];
let editingMealId = null;
let dashboardData = null;

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  if (name === 'dashboard') loadDashboard();
  if (name === 'history') loadMeals($('historyDateFilter').value);
  if (name === 'goals') loadDashboard();
}

document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function num(n, d = 0) {
  const v = Number(n) || 0;
  return d ? v.toFixed(d) : Math.round(v);
}

let lastAlternatives = [];

function applyTheme(mode) {
  const isDark = mode === 'dark';
  document.body.classList.toggle('dark', isDark);
  const btn = $('themeToggle');
  if (btn) btn.textContent = isDark ? 'Light Mode' : 'Dark Mode';
}

const savedTheme = localStorage.getItem('nutriscan_theme') || 'light';
applyTheme(savedTheme);

$('themeToggle').addEventListener('click', () => {
  const next = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('nutriscan_theme', next);
  applyTheme(next);
});

async function loadStatus() {
  const res = await fetch('/api/status');
  const data = await res.json();
  if (!data.scanner?.ready) {
    setTimeout(loadStatus, 4000);
  }
}

async function loadDashboard() {
  const res = await fetch('/api/dashboard');
  const d = await res.json();
  dashboardData = d;

  const daily = d.targets.daily;
  const weekly = d.targets.weekly;
  const t = d.todaySummary;

  $('todayDateLabel').textContent = d.today;
  $('dietPrefLabel').textContent = d.profile.diet_pref.replace('_', ' ');
  $('todayCal').textContent = num(t.calories);
  $('calTargetText').textContent = `/ ${num(daily.calories)} kcal`;
  const left = Math.round(daily.calories - t.calories);
  $('calRemainingText').textContent = left >= 0 ? `${left} left today` : `${Math.abs(left)} over target`;

  const circ = 414.7;
  const pct = Math.min(1, t.calories / Math.max(1, daily.calories));
  const ring = $('calRing');
  ring.style.strokeDashoffset = circ * (1 - pct);
  ring.style.stroke = t.calories > daily.calories ? '#dc2626' : '#0f766e';

  const macros = [
    { label: 'Protein', val: t.protein, target: daily.protein, unit: 'g', color: '#0f766e' },
    { label: 'Carbs', val: t.carbs, target: daily.carbs, unit: 'g', color: '#2563eb' },
    { label: 'Fat', val: t.fat, target: daily.fat, unit: 'g', color: '#d97706' },
    { label: 'Fiber', val: t.fiber, target: daily.fiber, unit: 'g', color: '#7c3aed' },
    { label: 'Sugar (limit)', val: t.sugar, target: daily.sugar, unit: 'g', color: '#dc2626' },
    { label: 'Sodium (limit)', val: t.sodium, target: daily.sodium, unit: 'mg', color: '#64748b' }
  ];
  $('macroBars').innerHTML = macros
    .map((m) => {
      const p = Math.min(100, Math.round((m.val / Math.max(1, m.target)) * 100));
      return `
        <div>
          <div class="macro-row-head">
            <span>${m.label}</span>
            <strong>${num(m.val, m.unit === 'g' ? 1 : 0)} / ${num(m.target)} ${m.unit} (${p}%)</strong>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${p}%;background:${m.color}"></div></div>
        </div>`;
    })
    .join('');

  $('weekCalStat').textContent = `${num(d.weekTotals.calories)} / ${num(weekly.calories)} kcal`;
  const wLeft = Math.round(weekly.calories - d.weekTotals.calories);
  $('weekCalSub').textContent = wLeft >= 0 ? `${wLeft} kcal remaining this week` : `${Math.abs(wLeft)} kcal over`;
  $('weekProStat').textContent = `${num(d.weekTotals.protein)} / ${num(weekly.protein)} g`;
  $('weekProSub').textContent = `${Math.round((d.weekTotals.protein / Math.max(1, weekly.protein)) * 100)}% of weekly goal`;
  $('activeDaysStat').textContent = `${d.activeDays} / 7`;
  $('weekRangeLabel').textContent = `${d.weekStart} to ${d.weekEnd}`;
  $('tdeeStat').textContent = `${d.targets.bmr} / ${d.targets.tdee}`;

  const maxCal = Math.max(daily.calories * 1.15, ...d.days.map((x) => x.calories), 1);
  $('weekChart').innerHTML = d.days
    .map((day) => {
      const h = Math.round((day.calories / maxCal) * 100);
      const cls = day.calories > daily.calories ? 'over' : day.isToday ? 'today' : '';
      return `
        <div class="day-col" title="${day.date}: ${num(day.calories)} kcal">
          <span class="day-val">${day.calories ? num(day.calories) : '—'}</span>
          <div class="bar-col-wrap">
            <div class="day-fill ${cls}" style="height:${h}%"></div>
          </div>
          <span class="day-label">${day.label}</span>
        </div>`;
    })
    .join('');

  renderMealList($('todayMealsList'), d.todayMeals, 'No meals logged today yet. Click "Scan a Meal" to add one!');
  fillProfileForm(d.profile);
  renderWeeklyGoals(d);
}

function renderMealList(container, meals, emptyText) {
  if (!meals || !meals.length) {
    container.innerHTML = `<p class="muted empty-hint">${emptyText}</p>`;
    return;
  }
  container.innerHTML = meals
    .map((m) => {
      const thumb = m.image_url
        ? `<img src="${escapeHtml(m.image_url)}" class="meal-thumb" alt="${escapeHtml(m.name)}" />`
        : `<div class="meal-thumb">🍽️</div>`;
      const time = new Date(m.logged_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      return `
        <div class="meal-row">
          ${thumb}
          <div>
            <div class="meal-title">
              <span>${escapeHtml(m.name)}</span>
              <span class="pill">${escapeHtml(m.meal_type)}</span>
            </div>
            <div class="meal-macros">
              P ${num(m.protein, 1)}g • C ${num(m.carbs, 1)}g • F ${num(m.fat, 1)}g • Fiber ${num(m.fiber, 1)}g • Sugar ${num(m.sugar, 1)}g • Na ${num(m.sodium)}mg
            </div>
            <div class="muted">${time} • ${escapeHtml(m.source)}</div>
          </div>
          <div class="meal-right">
            <strong>${num(m.calories)} kcal</strong>
            <div class="row-actions">
              <button class="btn small ghost" onclick="editMeal(${m.id})">Edit</button>
              <button class="btn small danger" onclick="deleteMeal(${m.id})">Delete</button>
            </div>
          </div>
        </div>`;
    })
    .join('');
}

async function loadMeals(date = '') {
  const url = date ? `/api/meals?date=${encodeURIComponent(date)}` : '/api/meals';
  const res = await fetch(url);
  const meals = await res.json();
  renderMealList($('allMealsList'), meals, 'No meals found in the database for this filter.');
}

async function deleteMeal(id) {
  await fetch(`/api/meals/${id}`, { method: 'DELETE' });
  loadDashboard();
  loadMeals($('historyDateFilter').value);
}

function parsePortion(portionStr) {
  const s = String(portionStr || '1 serving').trim();
  const parenMatch = s.match(/\((\d+(?:\.\d+)?)\s*(g|gm|grams?|ml|oz)\b/i);
  if (parenMatch) {
    return { qty: Number(parenMatch[1]), unit: parenMatch[2].toLowerCase().startsWith('g') ? 'g' : parenMatch[2].toLowerCase() };
  }
  const leadMatch = s.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (leadMatch) {
    return { qty: Number(leadMatch[1]) || 1, unit: (leadMatch[2] || 'serving').trim() };
  }
  return { qty: 1, unit: s || 'serving' };
}

function hydrateItem(it) {
  const parsed = parsePortion(it.portion);
  const qty = Number(it.qty) > 0 ? Number(it.qty) : parsed.qty;
  const unit = it.unit || parsed.unit;
  const baseMacros = {
    calories: Number(it.calories) || 0,
    protein: Number(it.protein) || 0,
    carbs: Number(it.carbs) || 0,
    fat: Number(it.fat) || 0,
    fiber: Number(it.fiber) || 0,
    sugar: Number(it.sugar) || 0,
    sodium: Number(it.sodium) || 0
  };
  return {
    food_name: it.food_name || 'Food item',
    portion: `${qty} ${unit}`,
    qty,
    unit,
    ...baseMacros,
    _baseQty: qty,
    _base: { ...baseMacros }
  };
}

function applyQtyToItem(item, newQty) {
  const q = Math.max(0, Number(newQty) || 0);
  const ratio = item._baseQty > 0 ? q / item._baseQty : 1;
  item.qty = q;
  item.portion = `${q} ${item.unit}`;
  item.calories = Math.round(item._base.calories * ratio * 10) / 10;
  item.protein = Math.round(item._base.protein * ratio * 10) / 10;
  item.carbs = Math.round(item._base.carbs * ratio * 10) / 10;
  item.fat = Math.round(item._base.fat * ratio * 10) / 10;
  item.fiber = Math.round(item._base.fiber * ratio * 10) / 10;
  item.sugar = Math.round(item._base.sugar * ratio * 10) / 10;
  item.sodium = Math.round(item._base.sodium * ratio);
}

async function editMeal(id) {
  const res = await fetch('/api/meals');
  const meals = await res.json();
  const meal = meals.find((m) => m.id === id);
  if (!meal) return;

  editingMealId = meal.id;
  lastScanImageUrl = meal.image_url;
  lastScanSource = meal.source || 'edited';
  $('editorHeading').textContent = `Editing: ${meal.name}`;
  $('mealName').value = meal.name;
  $('mealType').value = meal.meal_type;
  $('saveMealBtn').textContent = 'Update Meal in Database';
  $('cancelEditBtn').classList.remove('hidden');

  if (meal.image_url) {
    $('imagePreview').src = meal.image_url;
    $('imagePreview').classList.remove('hidden');
    $('previewEmpty').classList.add('hidden');
    $('clearScanBtn').classList.remove('hidden');
  }

  currentItems = (meal.items && meal.items.length
    ? meal.items
    : [{ food_name: meal.name, portion: '1 meal', calories: meal.calories, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, fiber: meal.fiber, sugar: meal.sugar, sodium: meal.sodium }]
  ).map(hydrateItem);
  baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  $('scaleBar').classList.remove('hidden');
  $('scanStatus').textContent = 'Change any item quantity or macro and click Update.';
  renderItemsEditor();
  switchTab('scan');
}
window.editMeal = editMeal;

window.scaleItems = (mult) => {
  if (!baseItems.length) baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  currentItems = baseItems.map((it) => {
    const copy = { ...it, _base: { ...it._base } };
    const newQty = Math.round(it._baseQty * mult * 10) / 10;
    applyQtyToItem(copy, newQty);
    return copy;
  });
  renderItemsEditor();
};

function resetEditor() {
  editingMealId = null;
  currentItems = [];
  baseItems = [];
  lastScanImageUrl = null;
  $('editorHeading').textContent = 'Macro Breakdown & Edit';
  $('mealName').value = '';
  $('saveMealBtn').textContent = 'Save Meal to Database';
  $('cancelEditBtn').classList.add('hidden');
  $('scaleBar').classList.add('hidden');
  $('scanNote').classList.add('hidden');
  $('altMatches').classList.add('hidden');
  $('altMatches').innerHTML = '';
  $('scanConfidence').classList.add('hidden');
  lastAlternatives = [];
  renderItemsEditor();
}

$('cancelEditBtn').addEventListener('click', resetEditor);

const fileInput = $('foodImage');
const dropZone = $('dropZone');

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  editingMealId = null;
  selectedFile = file;
  lastScanImageUrl = null;
  $('editorHeading').textContent = 'Macro Breakdown & Edit';
  $('saveMealBtn').textContent = 'Save Meal to Database';
  $('cancelEditBtn').classList.add('hidden');
  const reader = new FileReader();
  reader.onload = (e) => {
    $('imagePreview').src = e.target.result;
    $('imagePreview').classList.remove('hidden');
    $('previewEmpty').classList.add('hidden');
  };
  reader.readAsDataURL(file);
  $('scanBtn').classList.remove('hidden');
  $('clearScanBtn').classList.remove('hidden');
  runScan();
}

fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag');
  handleFile(e.dataTransfer.files[0]);
});

$('clearScanBtn').addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';
  $('imagePreview').classList.add('hidden');
  $('previewEmpty').classList.remove('hidden');
  $('scanBtn').classList.add('hidden');
  $('clearScanBtn').classList.add('hidden');
  $('scanStatus').textContent = '';
  resetEditor();
});

async function runScan() {
  if (!selectedFile) return;
  $('scanBtn').disabled = true;
  $('scanStatus').textContent = 'Scanning picture & extracting all macronutrients…';
  const fd = new FormData();
  fd.append('image', selectedFile);

  try {
    const res = await fetch('/api/scan', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Scan failed');

    lastScanImageUrl = data.image_url;
    lastScanSource = data.source || 'scan';
    $('mealName').value = data.meal_name || 'Scanned Meal';
    currentItems = (data.items || []).map(hydrateItem);
    baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
    $('scaleBar').classList.toggle('hidden', !currentItems.length);

    const note = $('scanNote');
    note.textContent = data.note || '';
    note.classList.toggle('hidden', !data.note);

    const conf = $('scanConfidence');
    conf.textContent = `Confidence: ${data.confidence || 'est.'}`;
    conf.classList.remove('hidden');

    lastAlternatives = Array.isArray(data.alternatives) ? data.alternatives : [];
    const altEl = $('altMatches');
    if (lastAlternatives.length > 1) {
      altEl.innerHTML = `<span class="muted">Closest matches:</span>` + lastAlternatives
        .map((a, idx) => `<button type="button" class="btn small ${idx === 0 ? 'primary' : 'ghost'}" onclick="pickAlternative(${idx})">${escapeHtml(a.name)} (${a.score}%)</button>`)
        .join('');
      altEl.classList.remove('hidden');
    } else {
      altEl.classList.add('hidden');
    }

    $('learnDishToggle').checked = Boolean(data.is_low_confidence);

    renderItemsEditor();
    $('scanStatus').textContent = data.is_low_confidence
      ? 'Low confidence — rename it if needed and save to teach the scanner!'
      : 'Scanned! Edit any quantity, macro, or portion scale before saving.';
  } catch (err) {
    $('scanStatus').textContent = `Error: ${err.message}`;
  } finally {
    $('scanBtn').disabled = false;
  }
}

$('scanBtn').addEventListener('click', runScan);

function calcCurrentTotals() {
  return currentItems.reduce(
    (a, it) => ({
      calories: a.calories + (Number(it.calories) || 0),
      protein: a.protein + (Number(it.protein) || 0),
      carbs: a.carbs + (Number(it.carbs) || 0),
      fat: a.fat + (Number(it.fat) || 0),
      fiber: a.fiber + (Number(it.fiber) || 0),
      sugar: a.sugar + (Number(it.sugar) || 0),
      sodium: a.sodium + (Number(it.sodium) || 0)
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  );
}

function renderMacroStrip() {
  const t = calcCurrentTotals();
  const chips = [
    ['Calories', `${num(t.calories)} kcal`],
    ['Protein', `${num(t.protein, 1)} g`],
    ['Carbs', `${num(t.carbs, 1)} g`],
    ['Fat', `${num(t.fat, 1)} g`],
    ['Fiber', `${num(t.fiber, 1)} g`],
    ['Sugar', `${num(t.sugar, 1)} g`],
    ['Sodium', `${num(t.sodium)} mg`],
    ['Items', `${currentItems.length}`]
  ];
  $('macroSummaryStrip').innerHTML = chips
    .map(([k, v]) => `<div class="macro-chip"><span>${k}</span><strong>${v}</strong></div>`)
    .join('');
  $('saveMealBtn').disabled = currentItems.length === 0;
}

function renderItemsEditor() {
  if (!currentItems.length) {
    $('detectedItems').innerHTML = '<p class="muted empty-hint">Upload a food photo on the left to detect items and edit quantities or macros.</p>';
    renderMacroStrip();
    return;
  }
  $('detectedItems').innerHTML = currentItems
    .map(
      (it, i) => `
      <div class="item-card">
        <div class="item-top">
          <input type="text" value="${escapeHtml(it.food_name)}" placeholder="Food name" onchange="updateItem(${i},'food_name',this.value)" />
          <div class="qty-group" title="Update quantity to auto-recalculate all macros">
            <input type="number" step="any" min="0" value="${it.qty}" oninput="updateItemQty(${i}, this.value)" aria-label="Quantity for ${escapeHtml(it.food_name)}" />
            <span class="qty-unit">${escapeHtml(it.unit)}</span>
          </div>
          <button class="btn small danger" type="button" onclick="removeItem(${i})">✕</button>
        </div>
        <div class="item-nums">
          <label>Calories (kcal)<input id="item-${i}-calories" type="number" step="0.1" value="${num(it.calories, 1)}" oninput="updateItem(${i},'calories',this.value)" /></label>
          <label>Protein (g)<input id="item-${i}-protein" type="number" step="0.1" value="${num(it.protein,1)}" oninput="updateItem(${i},'protein',this.value)" /></label>
          <label>Carbs (g)<input id="item-${i}-carbs" type="number" step="0.1" value="${num(it.carbs,1)}" oninput="updateItem(${i},'carbs',this.value)" /></label>
          <label>Fat (g)<input id="item-${i}-fat" type="number" step="0.1" value="${num(it.fat,1)}" oninput="updateItem(${i},'fat',this.value)" /></label>
          <label>Fiber (g)<input id="item-${i}-fiber" type="number" step="0.1" value="${num(it.fiber,1)}" oninput="updateItem(${i},'fiber',this.value)" /></label>
          <label>Sugar (g)<input id="item-${i}-sugar" type="number" step="0.1" value="${num(it.sugar,1)}" oninput="updateItem(${i},'sugar',this.value)" /></label>
          <label>Sodium (mg)<input id="item-${i}-sodium" type="number" step="1" value="${num(it.sodium)}" oninput="updateItem(${i},'sodium',this.value)" /></label>
        </div>
      </div>`
    )
    .join('');
  renderMacroStrip();
}

window.updateItemQty = (i, val) => {
  const item = currentItems[i];
  if (!item) return;
  applyQtyToItem(item, val);
  ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'].forEach((k) => {
    const el = $(`item-${i}-${k}`);
    if (el) el.value = k === 'sodium' ? num(item[k]) : num(item[k], 1);
  });
  renderMacroStrip();
};

window.updateItem = (i, key, val) => {
  const item = currentItems[i];
  if (!item) return;
  if (['food_name', 'portion'].includes(key)) {
    item[key] = val;
  } else {
    item[key] = Number(val) || 0;
    item._baseQty = item.qty > 0 ? item.qty : 1;
    item._base = {
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
      sugar: item.sugar,
      sodium: item.sodium
    };
  }
  baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  renderMacroStrip();
};

window.pickAlternative = (idx) => {
  const chosen = lastAlternatives[idx];
  if (!chosen) return;
  $('mealName').value = chosen.name;
  currentItems = (chosen.items || []).map(hydrateItem);
  baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  $('scanConfidence').textContent = `Confidence: ${chosen.score}%`;
  const altEl = $('altMatches');
  altEl.innerHTML = `<span class="muted">Closest matches:</span>` + lastAlternatives
    .map((a, i) => `<button type="button" class="btn small ${i === idx ? 'primary' : 'ghost'}" onclick="pickAlternative(${i})">${escapeHtml(a.name)} (${a.score}%)</button>`)
    .join('');
  renderItemsEditor();
};

window.removeItem = (i) => {
  currentItems.splice(i, 1);
  baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  renderItemsEditor();
};

$('addItemBtn').addEventListener('click', () => {
  currentItems.push(hydrateItem({ food_name: 'Custom Food', portion: '100 g', calories: 150, protein: 10, carbs: 15, fat: 5, fiber: 2, sugar: 2, sodium: 150 }));
  baseItems = currentItems.map((it) => ({ ...it, _base: { ...it._base } }));
  $('scaleBar').classList.remove('hidden');
  if (!$('mealName').value) $('mealName').value = 'Custom Meal';
  renderItemsEditor();
});

$('saveMealBtn').addEventListener('click', async () => {
  $('saveMealBtn').disabled = true;
  const mealName = $('mealName').value.trim() || 'Scanned Meal';
  const payload = {
    name: mealName,
    meal_type: $('mealType').value,
    image_url: lastScanImageUrl,
    source: lastScanSource,
    items: currentItems
  };

  if ($('learnDishToggle').checked) {
    await fetch('/api/dishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: mealName,
        portion: currentItems[0]?.portion || '1 serving',
        image_url: lastScanImageUrl,
        items: currentItems
      })
    });
    loadStatus();
  }

  const url = editingMealId ? `/api/meals/${editingMealId}` : '/api/meals';
  const method = editingMealId ? 'PUT' : 'POST';
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    const taughtMsg = $('learnDishToggle').checked ? ' & added to scanner dish library!' : '!';
    $('scanStatus').textContent = (editingMealId ? 'Meal updated' : 'Meal saved to SQLite database') + taughtMsg;
    $('learnDishToggle').checked = false;
    resetEditor();
    loadDashboard();
    switchTab('dashboard');
  } else {
    $('scanStatus').textContent = 'Could not save meal.';
    $('saveMealBtn').disabled = false;
  }
});

function fillProfileForm(p) {
  const form = $('profileForm');
  if (!form || !p) return;
  ['name', 'age', 'sex', 'height_cm', 'weight_kg', 'activity_level', 'goal_type', 'weekly_rate_kg', 'diet_pref'].forEach((k) => {
    if (form.elements[k]) form.elements[k].value = p[k];
  });
}

function renderWeeklyGoals(d) {
  const g = d.weekGoal;
  const daily = d.targets.daily;
  $('goalWeekTag').textContent = `${d.weekStart} → ${d.weekEnd}`;
  if (!g) return;
  $('weeklyGoalSummary').innerHTML = `
    <div class="goal-box"><span>Weekly Calories</span><strong>${num(g.calorie_target)} kcal</strong><small>${num(daily.calories)} / day</small></div>
    <div class="goal-box"><span>Weekly Protein</span><strong>${num(g.protein_target)} g</strong><small>${num(daily.protein)} g / day</small></div>
    <div class="goal-box"><span>Weekly Carbs</span><strong>${num(g.carbs_target)} g</strong><small>${num(daily.carbs)} g / day</small></div>
    <div class="goal-box"><span>Weekly Fat</span><strong>${num(g.fat_target)} g</strong><small>${num(daily.fat)} g / day</small></div>
    <div class="goal-box"><span>Weekly Fiber</span><strong>${num(g.fiber_target)} g</strong><small>${num(daily.fiber)} g / day</small></div>
    <div class="goal-box"><span>Weekly Water</span><strong>${g.water_liters_target} L</strong><small>${daily.water_liters} L / day</small></div>
    <div class="goal-box" style="grid-column:1/-1"><span>Plan Note</span><strong>${escapeHtml(g.notes)}</strong></div>
  `;
  $('goalHistoryList').innerHTML = (d.goalHistory || [])
    .map(
      (h) => `
      <div class="history-row">
        <strong>${h.week_start} → ${h.week_end}</strong>
        <span>${num(h.calorie_target)} kcal • P ${num(h.protein_target)}g • C ${num(h.carbs_target)}g • F ${num(h.fat_target)}g</span>
      </div>`
    )
    .join('');
}

$('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const body = Object.fromEntries(fd.entries());
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (res.ok) {
    $('goalStatus').textContent = 'Profile saved & weekly goals regenerated in database!';
    loadDashboard();
  } else {
    $('goalStatus').textContent = 'Error saving profile.';
  }
});

$('historyDateFilter').addEventListener('change', (e) => loadMeals(e.target.value));
$('clearFilterBtn').addEventListener('click', () => {
  $('historyDateFilter').value = '';
  loadMeals('');
});

renderMacroStrip();
loadStatus();
loadDashboard();
