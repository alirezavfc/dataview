
const ROOT = "☕/Projects";
const DEFAULT = `${ROOT}/_ 🎪 Other.md`;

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
const setVisual = t => t.visual = t.text
  .replace(/\bL(\d{4}-\d{2}-\d{2})/, (_, d) =>
    `🌀 ${d.slice(8)} ${months[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`)
  .replace(/\s*\bD\d{4}-\d{2}-\d{2}/, "")
  .replace(/\bP(\d+)\b/, "🎚️$1")
  .replace(/\bC([01]\d|2[0-3])([0-5]\d)\b/, "🕰️$1:$2")
  .replace(/\bB([1-5])\b/gi, "📦 $1");
  
tasks.forEach(setVisual);

const files = app.vault.getMarkdownFiles()
  .filter(f => f.path.startsWith(`${ROOT}/`) && !isBlocked(f.path))
  .sort((a, b) => a.basename.localeCompare(b.basename));

// ── ترتیب دستی امروز (جدا از فایل‌های پروژه، تو پوشه‌ی 📋 Order) ──
const ORDER_PATH = "☕/📋 Order.md";

const key = t => `${t.path}::${t.text.split("\n")[0].trim()}`;
let order = [];
try {
  const f = ORDER_PATH && app.vault.getAbstractFileByPath(ORDER_PATH);
  const txt = f ? await app.vault.read(f) : "";
  order = JSON.parse(txt.match(/```json\r?\n([\s\S]*?)\r?\n```/)?.[1] ?? "[]");
} catch (e) { order = []; }
if (!Array.isArray(order)) order = [];
if (!ORDER_PATH) new Notice("Folder '🎯 Today' not found: manual order won't be saved");

const isNear = x => {
  const d = date(x);
  const n = d ? dayNum(d) - todayNum : -1;
  return n === 0 || n === 1;
};
const saveOrder = async () => {
  const live = new Set(tasks.filter(isNear).map(key));
  
  order = order.filter(k => live.has(k));
  if (!ORDER_PATH) return;
  const text = "# Tasks Order\n\nWritten by 📅 Calendar.md. Don't edit by hand.\n\n```json\n"
    + JSON.stringify(order, null, 1) + "\n```\n";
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
  .today-ui .task { display: flex; flex-wrap: wrap; gap: 10px;
    align-items: center; padding: 6px 0; }
  .today-ui .task input[type="checkbox"] { flex-shrink: 0; }
  .today-ui .text { flex: 1; min-width: 0; cursor: pointer; overflow-wrap: anywhere; }
  .today-ui .text p { margin: 0; }
    .today-ui .ago { font-size: 0.85em; color: var(--text-muted); margin-inline-start: 8px; }
  .today-ui .mv { padding: 2px 8px; height: auto; font-size: 0.75em; }
  .today-ui .done { opacity: 0.5; }
  .today-ui .edit { flex: 1 1 100%; min-height: 40px; font-size: 16px; }
  .today-ui .form button {
  width: auto;
  min-width: 70px;
  padding: 0 12px;
}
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
    .replace(/\b([dlc])(?=\d)/gi, (_, letter) => letter.toUpperCase())
    .replace(/\b([DL])(\d{4})(\d{2})(\d{2})\b/g,
      (_, letter, year, month, day) => `${letter}${year}-${month}-${day}`)
      .replace(/\bb([1-5])\b/gi, "📦 $1");
};

// ── افزودن تسک ──
const NEW = "__new__";
const form = root.createEl("div", { cls: "form" });
const nameInput = form.createEl("input",
  { cls: "wide", attr: { type: "text", placeholder: "New task..." } });
const select = form.createEl("select");
files.forEach(f => select.createEl("option", { text: f.basename, value: f.path }));
select.createEl("option", { text: "➕ New project...", value: NEW });
select.value = files.some(f => f.path === DEFAULT) ? DEFAULT : files[0]?.path ?? NEW;
const button = form.createEl("button", { text: "+ Add", cls: "mod-cta" });
const projectInput = form.createEl("input",
  { cls: "wide", attr: { type: "text", placeholder: "Project name, e.g. 🚀 Portfolio" } });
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
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); button.onclick(); }
};

// ── فیلتر، سرچ و دکمه‌ها ──
const names = [...new Set(tasks.map(project))].sort();
const selected = new Set((window.todayProjects ?? []).filter(n => names.includes(n)));
const filter = root.createEl("details", { cls: "settings" });
const filterTitle = filter.createEl("summary");
const search = root.createEl("input", { attr: { type: "search",
  placeholder: "🔍 Search...", style: "width:100%; margin-bottom:16px;" } });
search.oninput = () => draw();

let cards = [];
const allOpen = () => cards.length > 0 && cards.every(b => b.open);
const toolbar = root.createEl("div", { cls: "toolbar" });
const toggleAll = toolbar.createEl("button", { cls: "pill" });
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
    if (order.includes(oldKey)) { order = order.filter(k => k !== oldKey); saveOrder(); }
  }
  if (patch.text) {
    t.text = [patch.text, ...t.text.split("\n").slice(1)].join("\n");
    setVisual(t);
    const i = order.indexOf(oldKey);
    if (i >= 0) { order[i] = key(t); saveOrder(); }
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
        tasks.forEach(x => { if (x.path === t.path && x.line >= end) x.line -= end - i; });
      } else {
        const mark = "completed" in patch ? (patch.completed ? "x" : " ") : m[2];
        lines[i] = `${m[1]}${mark}${m[3]}${patch.text ?? m[4]}${m[5] ?? ""}`;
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
  const el = parent.createEl("div", { cls: "task" });
  const check = el.createEl("input", { attr: { type: "checkbox" } });
  check.checked = t.completed;
  check.onchange = () => save(t, { completed: check.checked });

  const label = el.createEl("div", { cls: t.completed ? "text done" : "text",
    attr: { dir: "auto" } });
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
    const input = el.createEl("input", { cls: "edit", attr: { type: "text", dir: "auto" } });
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
      if (e.key === "Enter") { e.preventDefault(); commit(); }
      else if (e.key === "Escape") draw();
    };

    el.createEl("button", { text: "Save", cls: "mod-cta" }).onclick = commit;
    el.createEl("button", { text: "Cancel" }).onclick = () => draw();
    el.createEl("button", { text: "🗑️" }).onclick = () => {
      if (confirm("Delete this task and its notes?")) save(t, { remove: true });
    };
  };
};

// ── کارت ──
const card = (title, items, open, grouped, extra = "", sortable = false, badge = "") => {
  const left = items.filter(t => !t.completed).length;
  const percent = Math.floor((items.length - left) / items.length * 100);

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
  const info = head.createEl("div", { cls: "info" });
  info.createEl("span", { text: `${left} of ${items.length} left` });
  info.createEl("span", { text: `${percent}%`,
    attr: { style: `color: ${color(percent)}; font-weight: 600;` } });
  head.createEl("div", { cls: "track" }).createEl("div", { cls: "fill",
    attr: { style: `width: ${percent}%; background: ${color(percent)};` } });

  const render = list => {
    const holder = box.createEl("div");
    list.forEach((t, i) => taskRow(t, holder, sortable && {
      up: i > 0 ? () => move(t, list[i - 1]) : null,
      down: i < list.length - 1 ? () => move(t, list[i + 1]) : null,
    }));
  };

  if (!grouped) return render(items);

  for (const name of [...new Set(items.map(project))].sort()) {
    const list = items.filter(t => project(t) === name);
    box.createEl("div", { cls: "label",
      text: `${name} · ${list.filter(t => !t.completed).length}` });
    render(list);
  }
};

const draw = () => {
  window.todayProjects = [...selected];
  filterTitle.setText(`⚙️ Filter: ${selected.size ? [...selected].join("، ") : "All projects"}`);
  body.empty();
  cards = [];

  const shown = tasks.filter(t => (!selected.size || selected.has(project(t)))
    && t.text.toLowerCase().includes(search.value.trim().toLowerCase()));
  if (!shown.length) body.createEl("div", { text: "No tasks" });

  for (const d of [...new Set(shown.map(date).filter(Boolean))].sort()) {
    const day = shown.filter(t => date(t) === d);
    const diff = dayNum(d) - todayNum;
    const prefix = diff < 0 ? "⏰ Over Due - " : diff === 0 ? "🎯 Today - "
      : diff === 1 ? "🌅 Tomorrow - " : "🗓️ ";
    const near = diff === 0 || diff === 1;
    const n = Math.abs(diff);
    const badge = diff === 0 ? "" : `${n} day${n === 1 ? "" : "s"} ${diff < 0 ? "overdue" : "left"}`;
    card(`${prefix}${nice(d)}`, near ? sortToday(day) : day,
      diff <= 0 && day.some(t => !t.completed), diff > 1, "", near, badge);
  }

  const noDate = shown.filter(t => !date(t));
  if (noDate.length) card("🔮 No Date", noDate, false, true, "nodate");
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
