const ROOT = "☕/Projects";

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

const nice = d => `${d.slice(8)} ${months[d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

const p = Object.fromEntries(new Intl.DateTimeFormat("en-US-u-ca-persian",
  { year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(new Date()).map(x => [x.type, x.value]));

const todayNum = dayNum(`${p.year}-${p.month}-${p.day}`);

const ago = d => {
  const n = todayNum - dayNum(d);
  return n === 0 ? "today" : n === 1 ? "yesterday" : n > 1 ? `${n} days ago` : `in ${-n} days`;
};

const find = (t, key) =>
  t.text.match(new RegExp(`\\b${key}(\\d{4}-\\d{2}-\\d{2})`))?.[1];

const findMastery = t => t.text.match(/\bM([1-5])\b/)?.[1];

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

// پوشه‌ی Blocked (با هر ایموجی) نمایش داده نمی‌شه
const isBlocked = path => path.split("/").slice(0, -1)
  .some(s => s.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === "blocked");

// تمام تسک‌ها به‌جز پروژه‌های Blocked
let tasks = dv.pages(`"${ROOT}"`).file.tasks.array()
  .filter(t => !isBlocked(t.path));

// ── ترتیب پروژه‌ها (در فایل Order، زیر کلید "review"؛ Calendar دستش نمی‌زنه) ──
const ORDER_PATH = "☕/📋 Order.md";
const ORDER_RE = /```json\r?\n([\s\S]*?)\r?\n```/g;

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
const buildOrder = (list, projects) =>
  "# Tasks Order\n\nWritten by 📅 Calendar.md. Don't edit by hand.\n\n```json\n"
  + JSON.stringify(list, null, 1) + "\n```\n\n# Projects Order\n\n```json\n"
  + JSON.stringify(projects, null, 1) + "\n```\n";

let projectOrder = {};
try {
  const f = app.vault.getAbstractFileByPath(ORDER_PATH);
  const txt = f ? await app.vault.read(f) : "";
  projectOrder = parseProjects([...txt.matchAll(ORDER_RE)].map(m => m[1])[1]);
} catch (e) {}

const sortProjects = list => {
  const saved = projectOrder.review ?? projectOrder["*"] ?? [];
  const pos = new Map(saved.map((n, i) => [n, i]));
  return [...list].sort((a, b) =>
    (pos.get(a) ?? 1e9) - (pos.get(b) ?? 1e9) || a.localeCompare(b));
};

const saveProjectOrder = async () => {
  try {
    const alive = new Set(tasks.map(project));
    const mine = (projectOrder.review ?? []).filter(n => alive.has(n));
    projectOrder.review = mine;

    const f = app.vault.getAbstractFileByPath(ORDER_PATH);
    if (f) {
      await app.vault.process(f, txt => {
        const b = [...txt.matchAll(ORDER_RE)].map(m => m[1]);
        const projects = parseProjects(b[1]);
        projects.review = mine;
        return buildOrder(parseList(b[0]), projects);
      });
    } else {
      await app.vault.create(ORDER_PATH, buildOrder([], { review: mine }));
    }
  } catch (e) { new Notice(`Order not saved: ${e.message}`); }
};

const moveProject = (name, neighbor, after) => {
  const all = sortProjects(names).filter(n => n !== name);
  all.splice(all.indexOf(neighbor) + (after ? 1 : 0), 0, name);
  projectOrder.review = all;
  draw();
  saveProjectOrder();
};

const setVisual = (t, mode = "L") => {
  const l = find(t, "L");
  const d = find(t, "D");
  const mastery = findMastery(t);

  let visual = t.text
    .replace(/\s*\b[LD]\d{4}-\d{2}-\d{2}/g, "")
    .replace(/\s*\bM[1-5]\b/g, "")
    .replace(/\s*\bx\d+(?:\.\d+)?\b/gi, "")
    .replace(/\bC([01]\d|2[0-3])([0-5]\d)\b/, "🕰️$1:$2");

  const xm = parseFloat(t.text.match(/\bx(\d+(?:\.\d+)?)\b/i)?.[1]);
  if (xm > 0) visual += ` · ${UNIT}${num(xm)}`;

  if (mode === "L" && mastery)
    visual += ` · 🎚️${mastery}`;

  if (mode === "M" && l)
    visual += ` · 🌀 ${nice(l)}`;

  if (mode === "Project") {
    if (l) visual += ` · 🌀 ${nice(l)}`;
    if (mastery) visual += ` · 🎚️${mastery}`;
  }

  if (d)
    visual += ` · 📅 ${nice(d)}`;

  t.visual = visual;
};

// ── ظاهر داشبورد ──
const root = dv.container.createEl("div", { cls: "review-ui" });

root.createEl("style", { text: `
  .review-ui summary { cursor: pointer; }
  .review-ui .settings {
    border: 1px dashed var(--background-modifier-border);
    border-radius: 999px;
    padding: 8px 16px;
    font-size: 0.85em;
    color: var(--text-muted);
    margin-bottom: 24px;
  }
  .review-ui .settings[open] { border-radius: 12px; }
  .review-ui .check {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
  }
  .review-ui .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }
  .review-ui .pill {
    border-radius: 999px;
    padding: 6px 14px;
    height: auto;
    font-size: 0.85em;
  }
  .review-ui .seg {
    display: inline-flex;
    overflow: hidden;
    border-radius: 999px;
    border: 1px solid var(--background-modifier-border);
  }
  .review-ui .seg button {
    border: none;
    box-shadow: none;
    background: transparent;
    border-radius: 0;
    height: auto;
    padding: 6px 14px;
    font-size: 0.85em;
    color: var(--text-muted);
  }
  .review-ui .seg button.on {
    background: var(--interactive-accent);
    color: var(--text-on-accent);
  }
  .review-ui .card {
    border: 1px solid var(--background-modifier-border);
    border-inline-start: 4px solid var(--interactive-accent);
    border-radius: 12px;
    padding: 12px 16px;
    margin-bottom: 16px;
    background: var(--background-secondary);
  }
  .review-ui .date {
    font-size: 1.15em;
    font-weight: 600;
    color: var(--text-accent);
  }
  .review-ui .ago {
    font-size: 0.85em;
    color: var(--text-muted);
    margin-inline-start: 8px;
  }
  .review-ui .info {
    font-size: 0.8em;
    margin-top: 6px;
  }
  .review-ui .task {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    padding: 6px 0;
  }
  .review-ui .task input[type="checkbox"] { flex-shrink: 0; }
  .review-ui .text {
    flex: 1;
    min-width: 0;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  .review-ui .text p { margin: 0; }
  .review-ui .done { opacity: 0.5; }
  .review-ui .edit {
    flex: 1 1 100%;
    min-height: 40px;
    font-size: 16px;
  }
  .review-ui .mv {
    height: auto;
    padding: 2px 8px;
    font-size: 0.75em;
    margin-inline-start: 6px;
  }
  .review-ui .view-select {
    border-radius: 999px;
    padding: 6px 14px;
    height: auto;
    font-size: 0.85em;
  }
`});

// ── فیلتر و سرچ ──
const names = [...new Set(tasks.map(project))].sort();
const selected = new Set((window.reviewProjects ?? []).filter(n => names.includes(n)));

const filter = root.createEl("details", { cls: "settings" });
const filterTitle = filter.createEl("summary");

const search = root.createEl("input", {
  attr: {
    type: "search",
    placeholder: "🔍 Search...",
    style: "width:100%; margin-bottom:16px;"
  }
});

search.oninput = () => draw();

// ── تنظیمات گروه‌بندی و مرتب‌سازی ──
let cards = [];

let groupBy = window.reviewGroupBy ?? "L";
let newestFirst = window.reviewNewest ?? false;
let masteryDescending = window.reviewMasteryDescending ?? false;

const allOpen = () => cards.length > 0 && cards.every(b => b.open);

const toolbar = root.createEl("div", { cls: "toolbar" });

const toggleAll = toolbar.createEl("button", { cls: "pill" });

const syncToggle = () =>
  toggleAll.setText(allOpen() ? "🔼 Collapse all" : "🔽 Expand all");

toggleAll.onclick = () => {
  const open = !allOpen();
  cards.forEach(b => b.open = open);
  syncToggle();
};

// View dropdown
const viewSelect = toolbar.createEl("select", {
  cls: "view-select"
});

[
  ["L", "By Last Review"],
  ["M", "By Mastery"],
  ["Project", "By Project"]
].forEach(([value, label]) => {
  viewSelect.createEl("option", {
    text: label,
    attr: { value }
  });
});

viewSelect.value = groupBy;

viewSelect.onchange = () => {
  groupBy = window.reviewGroupBy = viewSelect.value;
  draw();
};

// Sorting buttons
const sortSeg = toolbar.createEl("div", { cls: "seg" });

const oldBtn = sortSeg.createEl("button");
const newBtn = sortSeg.createEl("button");

const syncSort = () => {
  sortSeg.style.display = groupBy === "Project" ? "none" : "inline-flex";

  oldBtn.classList.toggle(
    "on",
    groupBy === "L" ? !newestFirst : !masteryDescending
  );

  newBtn.classList.toggle(
    "on",
    groupBy === "L" ? newestFirst : masteryDescending
  );

  oldBtn.setText(groupBy === "L" ? "Oldest first" : "M1 → M5");
  newBtn.setText(groupBy === "L" ? "Newest first" : "M5 → M1");
};

oldBtn.onclick = () => {
  if (groupBy === "L")
    newestFirst = window.reviewNewest = false;
  else
    masteryDescending = window.reviewMasteryDescending = false;

  draw();
};

newBtn.onclick = () => {
  if (groupBy === "L")
    newestFirst = window.reviewNewest = true;
  else
    masteryDescending = window.reviewMasteryDescending = true;

  draw();
};

const body = root.createEl("div");

// ── ذخیره: اول صفحه، بعد فایل ──
const save = async (t, patch) => {
  if (patch.text) patch.text = fixX(patch.text);
  const re = /^(.*?[-*+] \[)(.)(\] )(.*?)(\s\^[\w-]+)?\s*$/;
  const old = t.text.split("\n")[0].trim();
  const line = t.line;

  if (patch.remove) tasks = tasks.filter(x => x !== t);

  if (patch.text) {
    t.text = [patch.text, ...t.text.split("\n").slice(1)].join("\n");
    setVisual(t);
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

        tasks = tasks.filter(x =>
          x.path !== t.path || x.line < i || x.line >= end
        );

        tasks.forEach(x => {
          if (x.path === t.path && x.line >= end)
            x.line -= end - i;
        });

      } else {
        const mark = "completed" in patch
          ? (patch.completed ? "x" : " ")
          : m[2];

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
const taskRow = (t, parent) => {
  const el = parent.createEl("div", { cls: "task" });

  const check = el.createEl("input", { attr: { type: "checkbox" } });
  check.checked = t.completed;
  check.onchange = () => save(t, { completed: check.checked });

  const label = el.createEl("div", {
    cls: t.completed ? "text done" : "text",
    attr: { dir: "auto" }
  });

  setVisual(t, groupBy);
  dv.api.renderValue(t.visual, label, dv.component, dv.currentFilePath, true);

  label.onclick = e => {
    if (!e.target.closest("a"))
      app.workspace.openLinkText(t.path, "", false, {
        eState: { line: t.line }
      });
  };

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

      save(t, { text: value });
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

    el.createEl("button", {
      text: "Save",
      cls: "mod-cta"
    }).onclick = commit;

    el.createEl("button", {
      text: "Cancel"
    }).onclick = () => draw();

    el.createEl("button", {
      text: "🗑️"
    }).onclick = () => {
      if (confirm("Delete this task and its notes?"))
        save(t, { remove: true });
    };
  };
};

// ── رسم داشبورد ──
const draw = () => {
  window.reviewProjects = [...selected];

  filterTitle.setText(
    `⚙️ Filter: ${selected.size ? [...selected].join("، ") : "All projects"}`
  );

  body.empty();
  cards = [];

  syncSort();

  // فیلتر پروژه و جستجو
  const filtered = tasks
    .filter(t =>
      (!selected.size || selected.has(project(t))) &&
      t.text.toLowerCase().includes(search.value.trim().toLowerCase())
    );

  // فیلتر اختصاصی هر حالت نمایش
  const shown = filtered.filter(t => {
    if (groupBy === "L") return !!find(t, "L");
    if (groupBy === "M") return !!findMastery(t);
    return true;
  });

  // مرتب‌سازی
  shown.sort((a, b) => {
    if (groupBy === "L") {
      return find(a, "L").localeCompare(find(b, "L")) ||
        a.path.localeCompare(b.path) ||
        a.line - b.line;
    }

    if (groupBy === "M") {
      return (findMastery(a) || "").localeCompare(findMastery(b) || "") ||
        a.path.localeCompare(b.path) ||
        a.line - b.line;
    }

    return a.path.localeCompare(b.path) || a.line - b.line;
  });

  body.createEl("div", {
    text: `Total: ${sum(shown)}`,
    attr: { style: "font-weight: 600; margin-bottom: 12px;" }
  });

  let groups;

  if (groupBy === "L") {
    const dates = [...new Set(shown.map(t => find(t, "L")))];

    if (newestFirst) dates.reverse();

    groups = dates.map(d => ({
      key: `L:${d}`,
      title: `🌀 ${nice(d)} · ${weekday(d)}`,
      subtitle: ago(d),
      tasks: shown.filter(t => find(t, "L") === d)
    }));

  } else if (groupBy === "M") {
    const masteries = ["1", "2", "3", "4", "5"];

    if (masteryDescending) masteries.reverse();

    groups = masteries
      .map(mastery => ({
        key: `M:${mastery}`,
        title: `🎚️ M${mastery}`,
        subtitle: "",
        tasks: shown.filter(t => findMastery(t) === mastery)
      }))
      .filter(g => g.tasks.length > 0);

  } else {
    groups = sortProjects(names)
      .map(name => ({
        name,
        key: `Project:${name}`,
        title: `📁 ${name}`,
        subtitle: "",
        tasks: shown.filter(t => project(t) === name)
      }))
      .filter(g => g.tasks.length > 0);
  }

  for (const group of groups) {
    const box = body.createEl("details", { cls: "card" });

    box.open = search.value
      ? true
      : window.reviewOpen?.[group.key] ?? true;

    box.ontoggle = () => {
      if (!search.value)
        (window.reviewOpen ??= {})[group.key] = box.open;

      syncToggle();
    };

    cards.push(box);

    const head = box.createEl("summary");

    head.createEl("span", {
      text: group.title,
      cls: "date"
    });

    if (groupBy === "Project") {
      const i = groups.indexOf(group);
      const mk = (text, target, after) => {
        const b = head.createEl("button", { text, cls: "mv" });
        b.disabled = !target;
        if (target) b.onclick = e => {
          e.preventDefault();
          e.stopPropagation();
          moveProject(group.name, target.name, after);
        };
      };
      mk("▲", groups[i - 1], false);
      mk("▼", groups[i + 1], true);
    }

    if (group.subtitle) {
      head.createEl("span", {
        text: `· ${group.subtitle}`,
        cls: "ago"
      });
    }

    head.createEl("div", {
      cls: "info",
      text: `${sum(group.tasks)}`
    });

    const holder = box.createEl("div");
    group.tasks.forEach(t => taskRow(t, holder));
  }

  syncToggle();
};

// ── فیلتر پروژه‌ها ──
for (const name of names) {
  const row = filter.createEl("label", { cls: "check" });

  const check = row.createEl("input", {
    attr: { type: "checkbox" }
  });

  check.checked = selected.has(name);

  row.createEl("span", { text: name });

  check.onchange = () => {
    check.checked ? selected.add(name) : selected.delete(name);
    draw();
  };
}

draw();