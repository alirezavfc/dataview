const ROOT = "☕/Projects";
const DEFAULT = `${ROOT}/_ 🎪 Other.md`;
const MILESTONE_PATH = "☕/🚩 Milestone.md";

const p = Object.fromEntries(new Intl.DateTimeFormat("en-US-u-ca-persian",
  { year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(new Date()).map(x => [x.type, x.value]));
const today = `${p.year}-${p.month}-${p.day}`;

const months = ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar",
  "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"];

// ── شمسی → میلادی، فقط برای پیدا کردن روز هفته ──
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
  const dim = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 13 && gd > dim[gm]) gd -= dim[gm++];
  return [gy, gm, gd];
};

const dayNum = d => {
  const [y, m, day] = d.split("-").map(Number);
  const [gy, gm, gd] = toGregorian(y, m, day);
  return Date.UTC(gy, gm - 1, gd) / 864e5;
};

const weekday = d =>
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(dayNum(d) * 864e5).getUTCDay()];

const nice = d => `${d.slice(8)} ${months[d.slice(5, 7) - 1]} ${d.slice(0, 4)} - ${weekday(d)}`;
const todayNum = dayNum(today);

const date = t => t.text.match(/\bD(\d{4}-\d{2}-\d{2})/)?.[1];
const project = t => t.path.split("/").pop().replace(/\.md$/, "");

// ضریب تسک: x3 یعنی ۳ برابر حساب بشه (هر عدد بزرگ‌تر از 0)
const UNIT = "🧺";
const weightOf = t => {
  const v = parseFloat(t.text.match(/\bx(\d+(?:\.\d+)?)\b/i)?.[1]);
  return v > 0 ? v : 1;
};
const num = n => +n.toFixed(2);
const sum = list => num(list.reduce((s, t) => s + weightOf(t), 0));
const fixX = s => s.replace(/\bx(?=\d)/gi, "X");

const color = n =>
  n <= 25 ? "var(--text-normal)" :
  n <= 50 ? "red" :
  n <= 75 ? "#d4a000" :
  n <= 95 ? "green" : "dodgerblue";

// پوشه‌ی Blocked (با هر ایموجی) نمایش داده نمی‌شه
const isBlocked = path => path.split("/").slice(0, -1)
  .some(s => s.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === "blocked");

let tasks = dv.pages(`"${ROOT}"`).file.tasks.array()
  .filter(t => t.text.trim() && !isBlocked(t.path));

// ── نمایش تسک: Priority → Name → Mastery → Last Review → Time ──
const setVisual = t => {
  const text = t.text;

  const high = /\bH\b/i.test(text);
  const m = text.match(/\bM([1-5])\b/i)?.[1];
  const l = text.match(/\bL(\d{4}-\d{2}-\d{2})\b/i)?.[1];
  const c = text.match(/\bC([01]\d|2[0-3])([0-5]\d)\b/i);

  let visual = text
    .replace(/\s*\bD\d{4}-\d{2}-\d{2}\b/i, "")
    .replace(/\bH\b/gi, "")
    .replace(/\bM[1-5]\b/gi, "")
    .replace(/\bx\d+(?:\.\d+)?\b/gi, "")
    .replace(/\bL\d{4}-\d{2}-\d{2}\b/gi, "")
    .replace(/\bC([01]\d|2[0-3])([0-5]\d)\b/gi, "")
    .trim();

  if (high) visual = `🔶 ${visual}`;
  const xm = parseFloat(text.match(/\bx(\d+(?:\.\d+)?)\b/i)?.[1]);
  if (xm > 0) visual += ` ${UNIT}${num(xm)}`;

  if (m) visual += ` 🎚️${m} `;

  if (l) {
    visual += ` 🌀 ${l.slice(8)} ${months[Number(l.slice(5, 7)) - 1]} ${l.slice(0, 4)}`;
  }

  if (c) {
    visual += ` <strong style="color:red;font-weight:800">🕰️ ${c[1]}:${c[2]}</strong>`;
  }

  t.visual = visual;
  t.high = high;
};

tasks.forEach(setVisual);

// ── Milestones: data is stored in ☕/🚩 Milestone.md ──
const parseMilestoneLine = (raw, line) => {
  const bullet = raw.match(/^(\s*[-*+]\s+)(.+)$/);
  if (!bullet) return null;

  const content = bullet[2].trim();
  const dateMatch = content.match(/\bD(\d{4}-\d{2}-\d{2})\b/i);
  const milestoneDate = dateMatch?.[1] ?? null;
  const title = content
    .replace(dateMatch?.[0] ?? "", "")
    .replace(/^[\s|—–:-]+/, "")
    .replace(/[\s|—–:-]+$/, "")
    .trim();

  if (!title) return null;
  return { line, raw, date: milestoneDate, title };
};

const readMilestones = async () => {
  const file = app.vault.getAbstractFileByPath(MILESTONE_PATH);
  if (!file) return [];
  const content = await app.vault.read(file);
  return content.split(/\r?\n/)
    .map((line, index) => parseMilestoneLine(line, index))
    .filter(Boolean)
    .sort((a, b) => {
      const dateA = a.date ?? "9999-99-99";
      const dateB = b.date ?? "9999-99-99";
      return dateA.localeCompare(dateB) || a.title.localeCompare(b.title);
    });
};

let milestones = await readMilestones();

const files = app.vault.getMarkdownFiles()
  .filter(f => f.path.startsWith(`${ROOT}/`) && !isBlocked(f.path))
  .sort((a, b) => a.basename.localeCompare(b.basename));

// ── ترتیب دستی امروز ──
const ORDER_PATH = "☕/📋 Order.md";

const key = t => `${t.path}::${t.text.split("\n")[0].trim()}`;
let order = [];
let projectOrder = {};   // ترتیب پروژه‌ها برای هر تاریخ (بلوک دوم فایل Order)

const parseList = s => {
  try { const v = JSON.parse(s ?? "[]"); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
};

const parseProjects = s => {
  try {
    const v = JSON.parse(s ?? "{}");
    if (Array.isArray(v)) return { "*": v };
    return v && typeof v === "object" ? v : {};
  } catch (e) { return {}; }
};

try {
  const f = ORDER_PATH && app.vault.getAbstractFileByPath(ORDER_PATH);
  const txt = f ? await app.vault.read(f) : "";
  const blocks = [...txt.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)].map(m => m[1]);
  order = parseList(blocks[0]);
  projectOrder = parseProjects(blocks[1]);
} catch (e) {}
if (!ORDER_PATH) new Notice("Folder '🎯 Today' not found: manual order won't be saved");

const isNear = x => {
  const d = date(x);
  const n = d ? dayNum(d) - todayNum : -1;
  return n === 0 || n === 1;
};

const saveOrder = async () => {
  const live = new Set(tasks.filter(isNear).map(key));
  order = order.filter(k => live.has(k));
  // ترتیب تاریخ‌های گذشته دیگه لازم نیست
  for (const k of Object.keys(projectOrder))
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && dayNum(k) < todayNum) delete projectOrder[k];
    const alive = new Set(tasks.map(project));
  for (const k of Object.keys(projectOrder))
    projectOrder[k] = projectOrder[k].filter(n => alive.has(n));
  if (!ORDER_PATH) return;

  const text = "# Tasks Order\n\nWritten by 📅 Calendar.md. Don't edit by hand.\n\n```json\n"
    + JSON.stringify(order, null, 1) + "\n```\n\n# Projects Order\n\n```json\n"
    + JSON.stringify(projectOrder, null, 1) + "\n```\n";

  try {
    const f = app.vault.getAbstractFileByPath(ORDER_PATH);
    if (f) await app.vault.process(f, () => text);
    else await app.vault.create(ORDER_PATH, text);
  } catch (e) { new Notice(`Order not saved: ${e.message}`); }
};

const sortToday = list => {
  const pos = new Map(order.map((k, i) => [k, i]));
  return [...list].sort((a, b) => (pos.get(key(a)) ?? 1e9) - (pos.get(key(b)) ?? 1e9));
};

const sortProjects = (list, dateKey) => {
  const saved = projectOrder[dateKey] ?? projectOrder["*"] ?? [];
  const pos = new Map(saved.map((n, i) => [n, i]));
  return [...list].sort((a, b) =>
    (pos.get(a) ?? 1e9) - (pos.get(b) ?? 1e9) || a.localeCompare(b));
};

const moveProject = (dateKey, name, neighbor, after) => {
  const all = sortProjects([...new Set(tasks.map(project))], dateKey).filter(n => n !== name);
  all.splice(all.indexOf(neighbor) + (after ? 1 : 0), 0, name);
  projectOrder[dateKey] = all;
  draw();
  saveOrder();
};

const move = (t, other) => {
  const full = sortToday(tasks.filter(isNear));
  const i = full.indexOf(t), j = full.indexOf(other);
  if (i < 0 || j < 0) return;
  [full[i], full[j]] = [full[j], full[i]];
  order = full.map(key);
  draw();
  saveOrder();
};

const root = dv.container.createEl("div", { cls: "today-ui" });

root.createEl("style", { text: `
  .today-ui summary { cursor: pointer; }
  .today-ui .form { display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
    border: 1px solid var(--background-modifier-border); border-radius: 12px;
    padding: 12px; margin-bottom: 10px; }
  .today-ui .form input, .today-ui .form select, .today-ui .form button {
    width: 100%; min-width: 0; min-height: 44px; height: auto; font-size: 16px; }
  .today-ui .wide { grid-column: 1 / -1; }
  .today-ui .settings { border: 1px dashed var(--background-modifier-border);
    border-radius: 999px; padding: 8px 16px; font-size: 0.85em;
    color: var(--text-muted); margin-bottom: 24px; }
  .today-ui .settings[open] { border-radius: 12px; }
  .today-ui .check { display: flex; align-items: center; gap: 10px; padding: 8px 0; }
  .today-ui .toolbar { display: flex; flex-wrap: wrap; align-items: center;
    gap: 8px; margin-bottom: 16px; }
  .today-ui .pill { border-radius: 999px; padding: 6px 14px; height: auto;
    font-size: 0.85em; }
  .today-ui .high-filter.active {
    background: #f5d76e;
    color: #5c4300;
    border-color: #e0b93e;
  }
  .today-ui .card { border: 1px solid var(--background-modifier-border);
    border-inline-start: 4px solid var(--interactive-accent);
    border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
    background: var(--background-secondary); }
  .today-ui .nodate { border-inline-start-color: var(--text-faint); margin-top: 32px; }
  .today-ui .date { font-size: 1.15em; font-weight: 600; color: var(--text-accent); }
  .today-ui .info { display: flex; justify-content: space-between;
    font-size: 0.8em; margin-top: 6px; }
  .today-ui .track { height: 5px; border-radius: 5px; margin-top: 4px;
    background: var(--background-modifier-border); overflow: hidden; }
  .today-ui .fill { height: 100%; }
  .today-ui .label { font-size: 0.85em; opacity: 0.7; margin-top: 14px;
    padding-bottom: 4px; border-bottom: 1px solid var(--background-modifier-border); }
  .today-ui .label { display: flex; align-items: center; gap: 6px; }
  .today-ui .label span { flex: 1; }
  .today-ui .task { display: flex; flex-wrap: wrap; gap: 10px;
    align-items: center; padding: 6px 8px; border-radius: 7px; }
  .today-ui .task.high { background: rgba(245, 215, 110, 0.22); }
  .today-ui .task input[type="checkbox"] { flex-shrink: 0; }
  .today-ui .text { flex: 1; min-width: 0; cursor: pointer; overflow-wrap: anywhere; }
  .today-ui .text p { margin: 0; }
  .today-ui .ago { font-size: 0.85em; color: var(--text-muted); margin-inline-start: 8px; }
  .today-ui .mv { padding: 2px 8px; height: auto; font-size: 0.75em; }
  .today-ui .done { opacity: 0.5; }

  .today-ui .milestone-list {
    display: grid;
    gap: 3px;
    margin: 8px 0;
    padding-inline-start: 8px;
    border-inline-start: 2px solid var(--background-modifier-border);
  }
  .today-ui .milestone-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 2px;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
  }
  .today-ui .milestone-flag {
    font-size: 0.9em;
    line-height: 1;
    opacity: 0.65;
    flex-shrink: 0;
  }
  .today-ui .milestone-title {
    flex: 1;
    min-width: 0;
    font-size: 0.9em;
    line-height: 1.5;
    font-weight: 500;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .today-ui .milestone-actions {
    display: flex;
    gap: 3px;
    margin-inline-start: auto;
    opacity: 0.55;
  }
  .today-ui .milestone-actions button {
    height: auto;
    padding: 2px 5px;
    font-size: 0.75em;
  }
  .today-ui .milestone-add {
    display: block;
    width: fit-content;
    margin: 4px 0 8px;
    padding: 3px 8px;
    font-size: 0.8em;
    opacity: 0.7;
  }

  .today-ui .milestone-global-editor { margin-bottom: 14px; }
  .today-ui .milestone-editor { display: grid; grid-template-columns: minmax(0, 1fr) 180px;
    gap: 7px; padding: 10px; margin: 8px 0;
    border: 1px dashed var(--background-modifier-border); border-radius: 8px; }
  @media (max-width: 550px) {
    .today-ui .milestone-editor { grid-template-columns: 1fr; }
  }
  .today-ui .milestone-editor input { min-width: 0; min-height: 40px; }
  .today-ui .milestone-editor .milestone-editor-title { grid-column: 1 / -1; }
  .today-ui .milestone-editor-actions { grid-column: 1 / -1;
    display: flex; flex-wrap: wrap; gap: 7px; }
  .today-ui .milestone-editor-actions button { height: auto; padding: 5px 12px; }
  .today-ui .edit { flex: 1 1 100%; min-height: 40px; font-size: 16px; }
  .today-ui .form button { width: auto; min-width: 70px; padding: 0 12px; }
`});

const normalizeDates = text => {
  const nextDay = (d, days) => {
    const n = dayNum(d) + days;
    const date = new Date(n * 864e5);
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US-u-ca-persian", {
        timeZone: "UTC",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(date).map(x => [x.type, x.value])
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  };

  const nextMonth = d => {
    let [y, m, day] = d.split("-").map(Number);
    if (++m > 12) { m = 1; y++; }

    const first = `${y}-${String(m).padStart(2, "0")}-01`;
    const following = m === 12
      ? `${y + 1}-01-01`
      : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const lastDay = dayNum(following) - dayNum(first);

    return `${y}-${String(m).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
  };

  return text
    .replace(/\bD(Today|Tomorrow|NextWeek|NextMonth)\b/gi, (_, value) => {
      switch (value.toLowerCase()) {
        case "today": return `D${today}`;
        case "tomorrow": return `D${nextDay(today, 1)}`;
        case "nextweek": return `D${nextDay(today, 7)}`;
        case "nextmonth": return `D${nextMonth(today)}`;
      }
    })
    .replace(/\bh\b/gi, "H")
    .replace(/\b([dlcmx])(?=\d)/gi, (_, letter) => letter.toUpperCase())
    .replace(/\b([DL])(\d{4})(\d{2})(\d{2})\b/g,
      (_, letter, year, month, day) => `${letter}${year}-${month}-${day}`);
};

const milestonePayload = (dateValue, title) =>
  dateValue ? `D${dateValue} — ${title}` : title;

const saveMilestone = async (target, dateValue, title) => {
  try {
    let file = app.vault.getAbstractFileByPath(MILESTONE_PATH);
    if (!file) {
      if (target) throw new Error("Milestone file was not found");
      file = await app.vault.create(MILESTONE_PATH, "# 🚩 Milestones\n\n");
    }

    let changed = false;
    await app.vault.process(file, content => {
      const lines = content.split(/\r?\n/);

      if (target) {
        let index = target.line;
        if (lines[index] !== target.raw) index = lines.indexOf(target.raw);
        if (index < 0) throw new Error("Milestone line changed. Refresh Calendar and try again.");

        if (title === null) {
          lines.splice(index, 1);
        } else {
          const prefix = lines[index].match(/^(\s*[-*+]\s+)/)?.[1] ?? "- ";
          lines[index] = `${prefix}${milestonePayload(dateValue, title)}`;
        }
        changed = true;
      } else {
        while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
        if (lines.length) lines.push("");
        lines.push(`- ${milestonePayload(dateValue, title)}`);
        changed = true;
      }

      return `${lines.join("\n").replace(/\n*$/, "\n")}`;
    });

    if (!changed) return false;
    milestones = await readMilestones();
    draw();
    app.commands.executeCommandById("dataview:dataview-force-refresh-views");
    return true;
  } catch (e) {
    new Notice(`Milestone not saved: ${e.message}`);
    return false;
  }
};

const milestoneEditor = (parent, target = null, defaultDate = null) => {
  const panel = parent.createEl("div", { cls: "milestone-editor" });
  panel.addEventListener("click", e => e.stopPropagation());

  const titleInput = panel.createEl("input", {
    cls: "milestone-editor-title",
    attr: { type: "text", dir: "auto", placeholder: "Milestone title..." }
  });

  const dateInput = panel.createEl("input", {
    attr: { type: "text", placeholder: "Jalali date (optional)" }
  });

  titleInput.value = target?.title ?? "";
  dateInput.value = target?.date ?? defaultDate ?? "";
  titleInput.focus();

  const actions = panel.createEl("div", { cls: "milestone-editor-actions" });
  const saveButton = actions.createEl("button", { text: "Save", cls: "mod-cta" });

  actions.createEl("button", { text: "Cancel" }).onclick = () => {
    panel.remove();
    if (parent.classList.contains("milestone-global-editor")) parent.remove();
    else draw();
  };

  const commit = async () => {
    const title = titleInput.value.trim();
    if (!title) return new Notice("Milestone title is empty");

    const rawDate = dateInput.value.trim();
    let normalizedDate = null;

    if (rawDate) {
      const dateInputValue = /^D/i.test(rawDate) ? rawDate : `D${rawDate}`;
      const normalized = normalizeDates(dateInputValue);
      const match = normalized.match(/\bD(\d{4}-\d{2}-\d{2})\b/);
      if (!match) return new Notice("Use a date like 1405-10-20, DToday, or leave it empty");
      normalizedDate = match[1];
    }

    saveButton.disabled = true;
    const saved = await saveMilestone(target, normalizedDate, title);

    if (saved) {
      panel.remove();
      if (parent.classList.contains("milestone-global-editor")) parent.remove();
    } else {
      saveButton.disabled = false;
    }
  };

  saveButton.onclick = commit;

  titleInput.onkeydown = e => {
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); commit(); }
    if (e.key === "Escape") panel.remove();
  };

  dateInput.onkeydown = e => {
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); commit(); }
    if (e.key === "Escape") panel.remove();
  };
};

// ── افزودن تسک ──
const NEW = "__new__";
const form = root.createEl("div", { cls: "form" });

const nameInput = form.createEl("input", {
  cls: "wide",
  attr: { type: "text", placeholder: "New task..." }
});

const select = form.createEl("select");
files.forEach(f => select.createEl("option", { text: f.basename, value: f.path }));
select.createEl("option", { text: "➕ New project...", value: NEW });
select.value = files.some(f => f.path === DEFAULT) ? DEFAULT : files[0]?.path ?? NEW;

const button = form.createEl("button", { text: "+ Add", cls: "mod-cta" });

const projectInput = form.createEl("input", {
  cls: "wide",
  attr: { type: "text", placeholder: "Project name, e.g. 🚀 Portfolio" }
});

const toggle = () => projectInput.style.display = select.value === NEW ? "" : "none";
select.onchange = toggle;
toggle();

button.onclick = async () => {
  const name = normalizeDates(nameInput.value.trim());
  if (!name) return new Notice("Write a task name");

  let path = select.value;

  if (path === NEW) {
    const title = projectInput.value.trim();
    if (!title || /[\\\/:*?"<>|#^\[\]]/.test(title) || title.startsWith("."))
      return new Notice("Invalid project name");
    path = `${ROOT}/${title}.md`;
  }

  let file = app.vault.getAbstractFileByPath(path);

  if (!file) {
    file = await app.vault.create(path, "");
    select.add(new Option(file.basename, file.path), select.options.length - 1);
  }

  select.value = file.path;
  toggle();

  const emoji = file.basename.match(/\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F]*/u)?.[0];
  const body_ = `${emoji ? `${emoji} ` : ""}${name}`;

  let line = 0;

  await app.vault.process(file, text => {
    const base = text.trimEnd();
    line = base ? base.split("\n").length : 0;
    return `${base}${base ? "\n" : ""}- [ ] ${body_}\n`;
  });

  const task = { path: file.path, line, text: body_, completed: false };
  setVisual(task);
  tasks.push(task);
  draw();

  nameInput.value = "";
  projectInput.value = "";
  new Notice(`Added to ${file.basename}`);
};

nameInput.onkeydown = e => {
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    button.onclick();
  }
};

// ── فیلتر، سرچ و دکمه‌ها ──
const names = [...new Set(tasks.map(project))].sort();
const selected = new Set((window.todayProjects ?? []).filter(n => names.includes(n)));

const filter = root.createEl("details", { cls: "settings" });
const filterTitle = filter.createEl("summary");

const search = root.createEl("input", {
  attr: { type: "search", placeholder: "🔍 Search...", style: "width:100%; margin-bottom:16px;" }
});

search.oninput = () => draw();

let cards = [];
let highOnly = false;

const allOpen = () => cards.length > 0 && cards.every(b => b.open);
const toolbar = root.createEl("div", { cls: "toolbar" });
const toggleAll = toolbar.createEl("button", { cls: "pill" });

const highFilter = toolbar.createEl("button", {
  text: "🔶 High only",
  cls: "pill high-filter"
});

highFilter.onclick = () => {
  highOnly = !highOnly;
  highFilter.classList.toggle("active", highOnly);
  highFilter.setText(highOnly ? "🔶 Show all" : "🔶 High only");
  draw();
};

const quickMilestone = toolbar.createEl("button", {
  text: "+ Milestone",
  cls: "pill"
});

quickMilestone.onclick = () => {
  if (root.querySelector(".milestone-global-editor")) return;
  const wrapper = root.createEl("div", { cls: "milestone-global-editor" });
  milestoneEditor(wrapper, null, null);
};

const syncToggle = () => toggleAll.setText(allOpen() ? "🔼 Collapse all" : "🔽 Expand all");

toggleAll.onclick = () => {
  const open = !allOpen();
  cards.forEach(b => b.open = open);
  syncToggle();
};

const body = root.createEl("div");

// ── ذخیره: اول صفحه، بعد فایل ──
const save = async (t, patch) => {
  const re = /^(.*?[-*+] \[)(.)(\] )(.*?)(\s\^[\w-]+)?\s*$/;
  const old = t.text.split("\n")[0].trim();
  const line = t.line;
  const oldKey = key(t);

  if (patch.remove) {
    tasks = tasks.filter(x => x !== t);
    if (order.includes(oldKey)) {
      order = order.filter(k => k !== oldKey);
      saveOrder();
    }
  }

  if (patch.text) {
    t.text = [normalizeDates(patch.text), ...t.text.split("\n").slice(1)].join("\n");
    setVisual(t);

    const i = order.indexOf(oldKey);
    if (i >= 0) {
      order[i] = key(t);
      saveOrder();
    }
  }

  if ("completed" in patch) t.completed = patch.completed;
  draw();

  try {
    const file = app.vault.getAbstractFileByPath(t.path);
    let ok = false;

    await app.vault.process(file, text => {
      const eol = text.includes("\r\n") ? "\r\n" : "\n";
      const lines = text.split(/\r?\n/);
      const same = i => lines[i]?.match(re)?.[4].trim() === old;
      const i = same(line) ? line : lines.findIndex((_, n) => same(n));

      if (i < 0) return text;
      ok = true;

      const m = lines[i].match(re);

      if (patch.remove) {
        const indent = s => s.match(/^\s*/)[0].length;
        let end = i + 1;

        while (end < lines.length && lines[end].trim()
          && indent(lines[end]) > indent(lines[i])) end++;

        lines.splice(i, end - i);
        tasks = tasks.filter(x => x.path !== t.path || x.line < i || x.line >= end);
        tasks.forEach(x => {
          if (x.path === t.path && x.line >= end) x.line -= end - i;
        });
      } else {
        const mark = "completed" in patch ? (patch.completed ? "x" : " ") : m[2];
        const updatedText = patch.text !== undefined
          ? normalizeDates(patch.text)
          : m[4];

        lines[i] = `${m[1]}${mark}${m[3]}${updatedText}${m[5] ?? ""}`;
      }

      return lines.join(eol);
    });

    if (ok) return patch.remove && draw();
    new Notice(`Task not found in ${t.path}`);
  } catch (e) {
    new Notice(`Error: ${e.message}`);
  }

  app.commands.executeCommandById("dataview:dataview-force-refresh-views");
};

// ── ردیف تسک ──
const taskRow = (t, parent, mv) => {
  const el = parent.createEl("div", {
    cls: `task${t.high ? " high" : ""}`
  });

  const check = el.createEl("input", { attr: { type: "checkbox" } });
  check.checked = t.completed;
  check.onchange = () => save(t, { completed: check.checked });

  const label = el.createEl("div", {
    cls: t.completed ? "text done" : "text",
    attr: { dir: "auto" }
  });

  dv.api.renderValue(t.visual, label, dv.component, dv.currentFilePath, true);

  label.onclick = e => {
    if (!e.target.closest("a"))
      app.workspace.openLinkText(t.path, "", false, { eState: { line: t.line } });
  };

  if (mv) {
    const up = el.createEl("button", { text: "▲", cls: "mv" });
    const down = el.createEl("button", { text: "▼", cls: "mv" });

    up.disabled = !mv.up;
    down.disabled = !mv.down;

    if (mv.up) up.onclick = mv.up;
    if (mv.down) down.onclick = mv.down;
  }

  el.createEl("button", { text: "✏️" }).onclick = () => {
    el.empty();

    const original = t.text.split("\n")[0];
    const input = el.createEl("input", {
      cls: "edit",
      attr: { type: "text", dir: "auto" }
    });

    input.value = original;
    input.focus();

    const commit = () => {
      const value = input.value.trim();
      if (!value) return new Notice("Task is empty");
      if (value === original.trim()) return draw();
      save(t, { text: normalizeDates(value) });
    };

    input.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        commit();
      } else if (e.key === "Escape") {
        draw();
      }
    };

    el.createEl("button", { text: "Save", cls: "mod-cta" }).onclick = commit;
    el.createEl("button", { text: "Cancel" }).onclick = () => draw();

    el.createEl("button", { text: "🗑️" }).onclick = () => {
      if (confirm("Delete this task and its notes?")) save(t, { remove: true });
    };
  };
};

// ── کارت تاریخ و Milestone ──
const card = (title, items, open, grouped, extra = "", sortable = false,
  badge = "", dayMilestones = [], milestoneDate = null) => {

  const total = sum(items);
  const left = sum(items.filter(t => !t.completed));
  const percent = total ? Math.floor((total - left) / total * 100) : 0;

  const box = body.createEl("details", { cls: `card ${extra}` });
  box.open = search.value ? true : window.todayOpen?.[title] ?? open;

  box.ontoggle = () => {
    if (!search.value) (window.todayOpen ??= {})[title] = box.open;
    syncToggle();
  };

  cards.push(box);

  const head = box.createEl("summary");
  head.createEl("span", { text: title, cls: "date" });

  if (badge) head.createEl("span", { text: `· ${badge}`, cls: "ago" });

  const renderMilestone = (milestone, parent) => {
    const row = parent.createEl("div", { cls: "milestone-row" });

    row.createEl("span", {
      text: "🚩",
      cls: "milestone-flag",
      attr: { "aria-hidden": "true" }
    });

    row.createEl("div", {
      text: milestone.title,
      cls: "milestone-title",
      attr: { dir: "auto" }
    });

    const actions = row.createEl("div", { cls: "milestone-actions" });

    actions.createEl("button", {
      text: "✏️",
      attr: { title: "Edit milestone" }
    }).onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      row.empty();
      milestoneEditor(row, milestone, milestoneDate);
    };

    actions.createEl("button", {
      text: "🗑️",
      attr: { title: "Delete milestone" }
    }).onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      if (confirm(`Delete milestone “${milestone.title}”?`))
        saveMilestone(milestone, null, null);
    };
  };

  // Milestones stay visible inside summary, even when the date card is collapsed.
  if (dayMilestones.length) {
    const holder = head.createEl("div", { cls: "milestone-list" });
    dayMilestones.forEach(milestone => renderMilestone(milestone, holder));
  }

  const addMilestone = head.createEl("button", {
    text: "+ Add milestone",
    cls: "milestone-add"
  });

  addMilestone.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    if (head.querySelector(".milestone-editor")) return;
    milestoneEditor(head, null, milestoneDate);
  };

  if (items.length) {
    const info = head.createEl("div", { cls: "info" });

    info.createEl("span", { text: `${left} of ${total} left` });

    info.createEl("span", {
      text: `${percent}%`,
      attr: { style: `color: ${color(percent)}; font-weight: 600;` }
    });

    head.createEl("div", { cls: "track" }).createEl("div", {
      cls: "fill",
      attr: { style: `width: ${percent}%; background: ${color(percent)};` }
    });
  }

  const render = list => {
    const holder = box.createEl("div");

    list.forEach((t, i) => taskRow(t, holder, sortable && {
      up: i > 0 ? () => move(t, list[i - 1]) : null,
      down: i < list.length - 1 ? () => move(t, list[i + 1]) : null,
    }));
  };

  if (!items.length || !grouped) {
    if (items.length) render(items);
    return;
  }

  const dateKey = milestoneDate ?? "nodate";
  const groupNames = sortProjects([...new Set(items.map(project))], dateKey);

  groupNames.forEach((name, gi) => {
    const list = items.filter(t => project(t) === name);

    const label = box.createEl("div", { cls: "label" });
    label.createEl("span", { text: `${name} · ${sum(list.filter(t => !t.completed))}` });

    const up = label.createEl("button", { text: "▲", cls: "mv" });
    const down = label.createEl("button", { text: "▼", cls: "mv" });
    up.disabled = gi === 0;
    down.disabled = gi === groupNames.length - 1;
    if (gi > 0) up.onclick = () => moveProject(dateKey, name, groupNames[gi - 1], false);
    if (gi < groupNames.length - 1) down.onclick = () => moveProject(dateKey, name, groupNames[gi + 1], true);

    render(list);
  });
};

const draw = () => {
  window.todayProjects = [...selected];
  filterTitle.setText(`⚙️ Filter: ${selected.size ? [...selected].join("، ") : "All projects"}`);

  body.empty();
  cards = [];

  const query = search.value.trim().toLowerCase();

  const shown = tasks.filter(t =>
    (!selected.size || selected.has(project(t)))
    && (!highOnly || t.high)
    && t.text.toLowerCase().includes(query)
  );

  const shownMilestones = milestones.filter(m =>
    !query || m.title.toLowerCase().includes(query)
  );

  const dates = [...new Set([
    ...shown.map(date).filter(Boolean),
    ...shownMilestones.map(m => m.date).filter(Boolean)
  ])].sort();

  for (const d of dates) {
    const day = shown.filter(t => date(t) === d);
    const dayMilestones = shownMilestones.filter(m => m.date === d);
    const diff = dayNum(d) - todayNum;

    const prefix = diff < 0 ? "⏰ Over Due - " : diff === 0 ? "🎯 Today - "
      : diff === 1 ? "🌅 Tomorrow - " : "🗓️ ";

    const near = diff === 0 || diff === 1;
    const n = Math.abs(diff);

    const badge = diff === 0 ? "" :
      `${n} day${n === 1 ? "" : "s"} ${diff < 0 ? "overdue" : "left"}`;

    card(`${prefix}${nice(d)}`, near ? sortToday(day) : day,
      diff <= 0 && (day.some(t => !t.completed) || dayMilestones.length > 0),
      diff > 1, "", near, badge, dayMilestones, d);
  }

  const noDate = shown.filter(t => !date(t));
  const noDateMilestones = shownMilestones.filter(m => !m.date);

  if (noDate.length || noDateMilestones.length)
    card("🔮 No Date", noDate, false, true, "nodate", false, "", noDateMilestones, null);

  if (!dates.length && !noDate.length && !noDateMilestones.length)
    body.createEl("div", { text: "No tasks or milestones" });

  syncToggle();
};

for (const name of names) {
  const row = filter.createEl("label", { cls: "check" });
  const check = row.createEl("input", { attr: { type: "checkbox" } });

  check.checked = selected.has(name);
  row.createEl("span", { text: name });

  check.onchange = () => {
    check.checked ? selected.add(name) : selected.delete(name);
    draw();
  };
}

draw();

// وقتی روز عوض بشه، خودش رفرش می‌کنه
const dayKey = () => new Intl.DateTimeFormat("en-US-u-ca-persian",
  { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const openedDay = dayKey();

const checkDay = () => {
  if (!root.isConnected) return;

  if (dayKey() !== openedDay) {
    window.todayOpen = {};
    app.commands.executeCommandById("dataview:dataview-force-refresh-views");
  }
};

dv.component.registerInterval(window.setInterval(checkDay, 60000));
dv.component.registerDomEvent(document, "visibilitychange", checkDay);
dv.component.registerDomEvent(window, "focus", checkDay);