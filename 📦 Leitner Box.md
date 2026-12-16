

```dataviewjs

const ROOT = "☕/Projects";

const months = ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar",
  "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"];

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

const nice = d => `${d.slice(8)} ${months[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

const p = Object.fromEntries(new Intl.DateTimeFormat("en-US-u-ca-persian",
  { year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(new Date()).map(x => [x.type, x.value]));

const todayNum = dayNum(`${p.year}-${p.month}-${p.day}`);

const ago = d => {
  const n = todayNum - dayNum(d);
  return n === 0 ? "today" : n === 1 ? "yesterday" : n > 1 ? `${n} days ago` : `in ${-n} days`;
};

const findDate = (t, key) =>
  t.text.match(new RegExp(`\\b${key}(\\d{4}-\\d{2}-\\d{2})\\b`))?.[1];

const findBox = t => t.text.match(/\bB([1-5])\b/)?.[1];

const reviewIntervals = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16
};

const getReviewStatus = t => {
  const box = Number(findBox(t));
  const lastReview = findDate(t, "L");

  const nextReview = dayNum(lastReview) + reviewIntervals[box];
  const remaining = nextReview - todayNum;

  if (remaining < 0) return "overdue";
  if (remaining === 0) return "today";
  return "upcoming";
};

const getNextReviewDate = t => {
  const box = Number(findBox(t));
  const lastReview = findDate(t, "L");

  const nextDay = dayNum(lastReview) + reviewIntervals[box];
  const [gy, gm, gd] = new Date(nextDay * 864e5)
    .toISOString()
    .slice(0, 10)
    .split("-")
    .map(Number);

  // Convert Gregorian date back to Jalali
  const date = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC"
  }).formatToParts(new Date(Date.UTC(gy, gm - 1, gd)));

  const parts = Object.fromEntries(date.map(x => [x.type, x.value]));

  return `${parts.year}-${parts.month}-${parts.day}`;
};
const project = t => t.path.split("/").pop().replace(/\.md$/, "");

const isBlocked = path => path.split("/").slice(0, -1)
  .some(s => s.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === "blocked");

let tasks = dv.pages(`"${ROOT}"`).file.tasks.array()
  .filter(t => findBox(t) && findDate(t, "L") && !isBlocked(t.path));

const setVisual = t => {
  const l = findDate(t, "L");
  const d = findDate(t, "D");

  t.visual = t.text
    .replace(/\s*\b(?:B[1-5]|[LD]\d{4}-\d{2}-\d{2})\b/g, "")
    .replace(/\bC([01]\d|2[0-3])([0-5]\d)\b/, "🕰️$1:$2")
	+ (l ? ` · 🌀 ${weekday(l)} ${nice(l)}` : "")
    + (d ? ` · 📅 ${nice(d)}` : "");
};

tasks.forEach(setVisual);

const root = dv.container.createEl("div", { cls: "box-review-ui" });

root.createEl("style", { text: `
  .box-review-ui summary { cursor: pointer; }

  .box-review-ui .settings {
    border: 1px dashed var(--background-modifier-border);
    border-radius: 999px;
    padding: 8px 16px;
    font-size: 0.85em;
    color: var(--text-muted);
    margin-bottom: 24px;
  }

  .box-review-ui .settings[open] { border-radius: 12px; }

  .box-review-ui .check {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
  }

  .box-review-ui .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }

  .box-review-ui .pill {
    border-radius: 999px;
    padding: 6px 14px;
    height: auto;
    font-size: 0.85em;
  }

  .box-review-ui .seg {
    display: inline-flex;
    overflow: hidden;
    border-radius: 999px;
    border: 1px solid var(--background-modifier-border);
  }

  .box-review-ui .seg button {
    border: none;
    box-shadow: none;
    background: transparent;
    border-radius: 0;
    height: auto;
    padding: 6px 14px;
    font-size: 0.85em;
    color: var(--text-muted);
  }

  .box-review-ui .seg button.on {
    background: var(--interactive-accent);
    color: var(--text-on-accent);
  }

  .box-review-ui .card {
    border: 1px solid var(--background-modifier-border);
    border-inline-start: 4px solid var(--interactive-accent);
    border-radius: 12px;
    padding: 12px 16px;
    margin-bottom: 16px;
    background: var(--background-secondary);
  }

  .box-review-ui .date {
    font-size: 1.15em;
    font-weight: 600;
    color: var(--text-accent);
  }

  .box-review-ui .info {
    font-size: 0.8em;
    margin-top: 6px;
    color: var(--text-muted);
  }

  .box-review-ui .task {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    padding: 6px 0;
  }

  .box-review-ui .task input[type="checkbox"] {
    flex-shrink: 0;
  }

  .box-review-ui .text {
    flex: 1;
    min-width: 0;
    cursor: pointer;
    overflow-wrap: anywhere;
  }

  .box-review-ui .text p { margin: 0; }

  .box-review-ui .done { opacity: 0.5; }

  .box-review-ui .edit {
    flex: 1 1 100%;
    min-height: 40px;
    font-size: 16px;
  }

  /* Review status colors */

  .box-review-ui .task-status.overdue,
  .box-review-ui .task-status.overdue * {
    color: #ef4444 !important;
  }

  .box-review-ui .task-status.today,
  .box-review-ui .task-status.today * {
    color: #eab308 !important;
  }

  .box-review-ui .task-status.upcoming,
  .box-review-ui .task-status.upcoming * {
    color: #22c55e !important;
  }
  .box-review-ui .next-review {
	  font-size: 0.78em;
	  opacity: 0.75;
	  margin-top: 3px;
	  padding-inline-start: 2px;
	}
`});

// ── Filter and search ──

const names = [...new Set(tasks.map(project))].sort();

const selected = new Set(
  (window.boxReviewProjects ?? []).filter(n => names.includes(n))
);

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

let cards = [];
let newestFirst = window.boxReviewNewest ?? false;

const allOpen = () => cards.length > 0 && cards.every(b => b.open);

// ── Toolbar ──

const toolbar = root.createEl("div", { cls: "toolbar" });

const toggleAll = toolbar.createEl("button", { cls: "pill" });

const syncToggle = () =>
  toggleAll.setText(allOpen() ? "🔼 Collapse all" : "🔽 Expand all");

toggleAll.onclick = () => {
  const open = !allOpen();
  cards.forEach(b => b.open = open);
  syncToggle();
};

const seg = toolbar.createEl("div", { cls: "seg" });

const oldBtn = seg.createEl("button", { text: "Oldest first" });
const newBtn = seg.createEl("button", { text: "Newest first" });

const syncSort = () => {
  oldBtn.classList.toggle("on", !newestFirst);
  newBtn.classList.toggle("on", newestFirst);
};

oldBtn.onclick = () => {
  newestFirst = window.boxReviewNewest = false;
  draw();
};

newBtn.onclick = () => {
  newestFirst = window.boxReviewNewest = true;
  draw();
};

const body = root.createEl("div");

// ── Save changes ──

const save = async (t, patch) => {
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

// ── Task row ──

const taskRow = (t, parent) => {
  const el = parent.createEl("div", { cls: "task" });

  const check = el.createEl("input", {
    attr: { type: "checkbox" }
  });

  check.checked = t.completed;
  check.onchange = () => save(t, { completed: check.checked });

  const label = el.createEl("div", {
    cls: `text task-status ${getReviewStatus(t)}${t.completed ? " done" : ""}`,
    attr: { dir: "auto" }
  });

  dv.api.renderValue(t.visual, label, dv.component, dv.currentFilePath, true);
  
	const nextReview = label.createEl("div", {
	  cls: "next-review",
	  text: `⏳ ${getNextReviewDate(t)}`
	});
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

// ── Draw boxes ──

const draw = () => {
  window.boxReviewProjects = [...selected];

  filterTitle.setText(
    `⚙️ Filter: ${selected.size ? [...selected].join("، ") : "All projects"}`
  );

  body.empty();
  cards = [];
  syncSort();

  const shown = tasks
    .filter(t =>
      findBox(t) &&
      findDate(t, "L") &&
      (!selected.size || selected.has(project(t))) &&
      t.text.toLowerCase().includes(search.value.trim().toLowerCase())
    );

  body.createEl("div", {
    text: `Total: ${shown.length} tasks`,
    attr: { style: "font-weight:600; margin-bottom:12px;" }
  });

  for (const boxNumber of ["1", "2", "3", "4", "5"]) {
    const boxTasks = shown
      .filter(t => findBox(t) === boxNumber)
      .sort((a, b) =>
        findDate(a, "L").localeCompare(findDate(b, "L")) ||
        a.path.localeCompare(b.path) ||
        a.line - b.line
      );

    if (newestFirst) boxTasks.reverse();

    const box = body.createEl("details", { cls: "card" });

    box.open = search.value
      ? true
      : window.boxReviewOpen?.[boxNumber] ?? true;

    box.ontoggle = () => {
      if (!search.value)
        (window.boxReviewOpen ??= {})[boxNumber] = box.open;

      syncToggle();
    };

    cards.push(box);

    const head = box.createEl("summary");

    head.createEl("span", {
      text: `📦 Box B${boxNumber}`,
      cls: "date"
    });

    head.createEl("div", {
      cls: "info",
      text: `${boxTasks.length} tasks`
    });

    const holder = box.createEl("div");

    boxTasks.forEach(t => taskRow(t, holder));
  }

  syncToggle();
};

// ── Project filter ──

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
```
