
// P4, T(P):30, Base:1
// P3, T(P):14, Base:4
// P2, T(P):4, Base:7
// P1, T(P):1, Base:10

// P1..P4: current mastery (1 = weakest, 4 = strongest)
// Final Level = max(BaseLevel(P), TimeLevel(D / T(P)))

const ROOT = "☕/Projects";
const DEFAULT_P = 1; // A task without a valid P is treated as weakest/most important.

// Reference intervals in days for P1..P4.
// These are initial tuning values, not scientifically fixed intervals.
const T = [1, 4, 14, 30];

// The mastery score sets a minimum priority level.
const BASE_LEVEL = {
  1: 10,
  2: 7,
  3: 4,
  4: 1,
};

// Each threshold raises the time-based priority by one level.
const LEVEL_THRESHOLDS = [0.2, 0.4, 0.6, 0.8, 1, 1.5, 2, 3, 5, 10];

const LEVEL_NAMES = {
  1: "Lowest priority",
  2: "Very low",
  3: "Low",
  4: "Moderate-low",
  5: "Moderate",
  6: "Elevated",
  7: "High",
  8: "Very high",
  9: "Critical",
  10: "Highest priority",
};

// ── Current Jalali date ──
const parts = Object.fromEntries(
  new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .map(part => [part.type, part.value])
);
const today = `${parts.year}-${parts.month}-${parts.day}`;

const months = [
  "Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar",
  "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand",
];

// ── Jalali → Gregorian, for counting elapsed days ──
const toGregorian = (jy, jm, jd) => {
  jy += 1595;
  let days = -355668 + 365 * jy + ~~(jy / 33) * 8 + ~~(((jy % 33) + 3) / 4) + jd
    + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = 400 * ~~(days / 146097);
  days %= 146097;

  if (days > 36524) {
    gy += 100 * ~~(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }

  gy += 4 * ~~(days / 1461);
  days %= 1461;

  if (days > 365) {
    gy += ~~((days - 1) / 365);
    days = (days - 1) % 365;
  }

  let gd = days + 1;
  const dim = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
  ];
  let gm = 0;
  while (gm < 13 && gd > dim[gm]) gd -= dim[gm++];
  return [gy, gm, gd];
};

const dayNum = date => {
  const [year, month, day] = date.split("-").map(Number);
  const [gy, gm, gd] = toGregorian(year, month, day);
  return Date.UTC(gy, gm - 1, gd) / 864e5;
};

const nice = date =>
  `${date.slice(8)} ${months[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const todayNum = dayNum(today);

// ── Task metadata and priority calculation ──
const find = (task, key) =>
  task.text.match(new RegExp(`\\b${key}(\\d{4}-\\d{2}-\\d{2})`))?.[1];

const rating = task => {
  const match = task.text.match(/\bP([1-4])\b/);
  return match ? Number(match[1]) : null;
};

// Scores P5..P10 belong to the previous 10-point scale and need reassessment.
const legacyRating = task => {
  const match = task.text.match(/\bP(10|[5-9])\b/);
  return match ? Number(match[1]) : null;
};

const project = task => task.path.split("/").pop().replace(/\.md$/, "");

const timeLevel = ratio =>
  LEVEL_THRESHOLDS.filter(threshold => ratio >= threshold).length;

const isBlocked = path =>
  path.split("/").slice(0, -1).some(folder =>
    folder.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === "blocked"
  );

const prep = task => {
  const lastReview = find(task, "L");
  const rated = rating(task);
  const legacyP = legacyRating(task);
  const p = rated ?? DEFAULT_P;
  const age = lastReview ? Math.max(0, todayNum - dayNum(lastReview)) : 0;
  const ratio = age / T[p - 1];
  const baseLevel = BASE_LEVEL[p];
  const elapsedLevel = timeLevel(ratio);
  const finalLevel = Math.max(baseLevel, elapsedLevel);
  const deadline = find(task, "D");

  task.sc = {
    age,
    rated,
    legacyP,
    p,
    ratio,
    baseLevel,
    elapsedLevel,
    finalLevel,
  };
  task.lv = finalLevel;

task.visual =
  task.text
    .replace(/\s*\b[LD]\d{4}-\d{2}-\d{2}/g, "")
    .replace(/\s*\bP[1-4]\b/, "")
    .replace(/\bC([01]\d|2[0-3])([0-5]\d)\b/, "🕰️$1:$2")
  + ` · 🌀 ${nice(lastReview)}`
  + ` · 🎚️${task.sc.rated ?? "?"}`
  + (deadline ? ` · 📅 ${nice(deadline)}` : "");
};

let tasks = dv.pages(`"${ROOT}"`).file.tasks.array()
  .filter(task => find(task, "L") && !isBlocked(task.path));
tasks.forEach(prep);

const root = dv.container.createEl("div", { cls: "rank-ui" });
root.createEl("style", {
  text: `
    .rank-ui summary { cursor: pointer; }
    .rank-ui .settings { border: 1px dashed var(--background-modifier-border);
      border-radius: 999px; padding: 8px 16px; font-size: 0.85em;
      color: var(--text-muted); margin-bottom: 24px; }
    .rank-ui .settings[open] { border-radius: 12px; }
    .rank-ui .check { display: flex; align-items: center; gap: 10px; padding: 8px 0; }
    .rank-ui .toolbar { display: flex; flex-wrap: wrap; align-items: center;
      gap: 8px; margin-bottom: 12px; }
    .rank-ui .pill { border-radius: 999px; padding: 6px 14px; height: auto; font-size: 0.85em; }
    .rank-ui .stats { font-size: 0.85em; color: var(--text-muted); margin-bottom: 16px; }
    .rank-ui .card { border: 1px solid var(--background-modifier-border);
      border-inline-start: 4px solid var(--interactive-accent);
      border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
      background: var(--background-secondary); }
    .rank-ui .date { font-size: 1.15em; font-weight: 600; color: var(--text-accent); }
    .rank-ui .count { display: block; font-size: 2em; font-weight: 700; line-height: 1.2; }
    .rank-ui .sub { display: block; font-size: 0.8em; color: var(--text-muted); }
    .rank-ui .task { display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
      padding: 8px 0; border-bottom: 1px solid var(--background-modifier-border); }
    .rank-ui .task:last-child { border-bottom: none; }
    .rank-ui .task input[type="checkbox"] { flex-shrink: 0; }
    .rank-ui .main { flex: 1; min-width: 0; }
    .rank-ui .text { cursor: pointer; overflow-wrap: anywhere; }
    .rank-ui .text p { margin: 0; }
    .rank-ui .meta { font-size: 0.75em; color: var(--text-muted); margin-top: 2px; }
    .rank-ui .done { opacity: 0.5; }
    .rank-ui .btn { padding: 2px 8px; height: auto; font-size: 0.85em; }
    .rank-ui .edit { flex: 1 1 100%; min-height: 40px; font-size: 16px; }
    .rank-ui .hint { flex: 1 1 100%; font-size: 0.8em; color: var(--text-muted); }
    .rank-ui .pick { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 100%; }
    .rank-ui .pick button { min-width: 2.4em; height: auto; padding: 6px 10px; }
  `,
});

// ── Filters, search, and controls ──
const names = [...new Set(tasks.map(project))].sort();
const selected = new Set((window.rankProjects ?? []).filter(name => names.includes(name)));
const filter = root.createEl("details", { cls: "settings" });
const filterTitle = filter.createEl("summary");
const search = root.createEl("input", {
  attr: {
    type: "search",
    placeholder: "🔍 Search...",
    style: "width:100%; margin-bottom:16px;",
  },
});
search.oninput = () => draw();

let cards = [];
const allOpen = () => cards.length > 0 && cards.every(box => box.open);
const toolbar = root.createEl("div", { cls: "toolbar" });
const toggleAll = toolbar.createEl("button", { cls: "pill" });
const syncToggle = () =>
  toggleAll.setText(allOpen() ? "🔼 Collapse all" : "🔽 Expand all");

toggleAll.onclick = () => {
  const open = !allOpen();
  cards.forEach(box => { box.open = open; });
  syncToggle();
};

const stats = root.createEl("div", { cls: "stats" });
const body = root.createEl("div");

// ── Save changes to the task and its Markdown file ──
const save = async (task, patch) => {
  const taskRegex = /^(.*?[-*+] \[)(.)(\] )(.*?)(\s\^[\w-]+)?\s*$/;
  const old = task.text.split("\n")[0].trim();
  const line = task.line;

  if (patch.remove) tasks = tasks.filter(item => item !== task);
  if (patch.text) {
    task.text = [patch.text, ...task.text.split("\n").slice(1)].join("\n");
    prep(task);
  }
  if ("completed" in patch) task.completed = patch.completed;
  draw();

  try {
    const file = app.vault.getAbstractFileByPath(task.path);
    let found = false;

    await app.vault.process(file, content => {
      const eol = content.includes("\r\n") ? "\r\n" : "\n";
      const lines = content.split(/\r?\n/);
      const sameTask = index => lines[index]?.match(taskRegex)?.[4].trim() === old;
      const index = sameTask(line) ? line : lines.findIndex((_, n) => sameTask(n));
      if (index < 0) return content;

      found = true;
      const match = lines[index].match(taskRegex);

      if (patch.remove) {
        const indent = value => value.match(/^\s*/)[0].length;
        let end = index + 1;
        while (end < lines.length && lines[end].trim()
          && indent(lines[end]) > indent(lines[index])) end++;

        lines.splice(index, end - index);
        tasks = tasks.filter(item =>
          item.path !== task.path || item.line < index || item.line >= end
        );
        tasks.forEach(item => {
          if (item.path === task.path && item.line >= end) item.line -= end - index;
        });
      } else {
        const mark = "completed" in patch
          ? (patch.completed ? "x" : " ")
          : match[2];
        lines[index] = `${match[1]}${mark}${match[3]}${patch.text ?? match[4]}${match[5] ?? ""}`;
      }

      return lines.join(eol);
    });

    if (!found) new Notice(`Task not found in ${task.path}`);
    if (patch.remove && found) draw();
  } catch (error) {
    new Notice(`Error: ${error.message}`);
  }

  app.commands.executeCommandById("dataview:dataview-force-refresh-views");
};

// After reviewing: L = today, P = selected mastery score (1..4).
const rate = (task, score) => {
  let text = task.text.split("\n")[0]
    .replace(/\s*\bP(?:10|[1-9])\b/g, "");

  text = /\bL\d{4}-\d{2}-\d{2}/.test(text)
    ? text.replace(/\bL\d{4}-\d{2}-\d{2}/, `L${today} P${score}`)
    : `${text} L${today} P${score}`;

  save(task, { text });
};

// ── Task row ──
const row = (task, parent) => {
  const element = parent.createEl("div", { cls: "task" });
  const checkbox = element.createEl("input", { attr: { type: "checkbox" } });
  checkbox.checked = task.completed;
  checkbox.onchange = () => save(task, { completed: checkbox.checked });

  const main = element.createEl("div", { cls: "main" });
  const label = main.createEl("div", {
    cls: task.completed ? "text done" : "text",
    attr: { dir: "auto" },
  });
  dv.api.renderValue(task.visual, label, dv.component, dv.currentFilePath, true);
  label.onclick = event => {
    if (!event.target.closest("a")) {
      app.workspace.openLinkText(task.path, "", false, {
        eState: { line: task.line },
      });
    }
  };

  element.createEl("button", { text: "✅", cls: "btn" }).onclick = () => {
    element.empty();
    element.createEl("div", {
      cls: "hint",
      text: "Rate your mastery: 1 = can't recall · 2 = need help · 3 = independent · 4 = can explain it",
    });
    const picker = element.createEl("div", { cls: "pick" });
    for (let score = 1; score <= 4; score++) {
      picker.createEl("button", { text: String(score) }).onclick = () => rate(task, score);
    }
    element.createEl("button", { text: "Cancel" }).onclick = () => draw();
  };

  element.createEl("button", { text: "✏️", cls: "btn" }).onclick = () => {
    element.empty();
    const original = task.text.split("\n")[0];
    const input = element.createEl("input", {
      cls: "edit",
      attr: { type: "text", dir: "auto" },
    });
    input.value = original;
    input.focus();

    const commit = () => {
      const value = input.value.trim();
      if (!value) return new Notice("Task is empty");
      if (value === original.trim()) return draw();
      save(task, { text: value });
    };

    input.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Escape") {
        draw();
      }
    };

    element.createEl("button", { text: "Save", cls: "mod-cta" }).onclick = commit;
    element.createEl("button", { text: "Cancel" }).onclick = () => draw();
    element.createEl("button", { text: "🗑️" }).onclick = () => {
      if (confirm("Delete this task and its notes?")) save(task, { remove: true });
    };
  };
};

// ── Priority-level card ──
const card = (id, title, subtitle, list, open, color) => {
  const box = body.createEl("details", { cls: "card" });
  box.style.borderInlineStartColor = color;
  box.open = search.value ? true : (window.rankOpen?.[id] ?? open);
  box.ontoggle = () => {
    if (!search.value) (window.rankOpen ??= {})[id] = box.open;
    syncToggle();
  };
  cards.push(box);

  const heading = box.createEl("summary");
  heading.createEl("span", { text: title, cls: "date" }).style.color = color;
  heading.createEl("span", { text: String(list.length), cls: "count" });
  heading.createEl("span", { text: subtitle, cls: "sub" });

  const holder = box.createEl("div");
  list.forEach(task => row(task, holder));
};

// ── Render dashboard ──
const draw = () => {
  window.rankProjects = [...selected];
  filterTitle.setText(`⚙️ Filter: ${selected.size ? [...selected].join("، ") : "All projects"}`);
  body.empty();
  cards = [];

  const shown = tasks
    .filter(task => find(task, "L")
      && (!selected.size || selected.has(project(task)))
      && task.text.toLowerCase().includes(search.value.trim().toLowerCase()))
    .sort((a, b) =>
      b.sc.finalLevel - a.sc.finalLevel
      || b.sc.ratio - a.sc.ratio
      || b.sc.age - a.sc.age
      || a.path.localeCompare(b.path)
      || a.line - b.line
    );

  const highPriority = shown.filter(task => task.lv >= 8).length;
  const topMastery = shown.filter(task => task.sc.p === 1).length;
  const legacyCount = shown.filter(task => task.sc.legacyP !== null).length;
  stats.setText(
    `Total ${shown.length} · Level 8–10 ${highPriority} · P1 ${topMastery}`
    + (legacyCount ? ` · ⚠️ Old P5–P10 to reassess: ${legacyCount}` : "")
  );

  if (!shown.length) {
    body.createEl("div", {
      text: "No tasks. Add L and P to a task, like: L1405-09-24 P2",
    });
  }

  // Exactly 10 visible levels. There is no Level 0 because every task
  // receives a base priority of at least Level 1.
  for (let level = 10; level >= 1; level--) {
    const color = `hsl(${120 - level * 12}, 65%, 48%)`;
    card(
      `lv${level}`,
      `Level ${level}`,
      LEVEL_NAMES[level],
      shown.filter(task => task.lv === level),
      level >= 7,
      color,
    );
  }

  syncToggle();
};

for (const name of names) {
  const filterRow = filter.createEl("label", { cls: "check" });
  const checkbox = filterRow.createEl("input", { attr: { type: "checkbox" } });
  checkbox.checked = selected.has(name);
  filterRow.createEl("span", { text: name });
  checkbox.onchange = () => {
    checkbox.checked ? selected.add(name) : selected.delete(name);
    draw();
  };
}

draw();
