# Obsidian Task Views

Two DataviewJS notes for managing tasks and spaced reviews in Obsidian.
Tasks live in your project notes. These views only display and edit them.

- **📅 Calendar**: tasks grouped by deadline (Over Due, Today, Tomorrow, future dates, No Date)
- **🌀 Last Date**: tasks grouped by the date you last reviewed them, oldest first

Dates use the Persian (Jalali) calendar, with weekday names in English.

## Requirements

- [Obsidian](https://obsidian.md)
- [Dataview](https://github.com/blacksmithgu/obsidian-dataview) plugin, with **Enable JavaScript Queries** turned on in its settings

## Folder structure

```text
☕/
├── 📅 Calendar.md
├── 🌀 Last Date.md
├── 🎯 Today/            ← manual task order is saved here (Order.md)
└── Projects/
    ├── 👤 Persona.md
    ├── ⚰️ JS.md
    ├── _ 🎪 Other.md    ← default project for new tasks
    └── 🧱 Blocked/      ← tasks in here are hidden from both views
```

## Setup

1. Keep each project in its own note inside one folder, for example `Projects/`.
2. Create `📅 Calendar.md` and `🌀 Last Date.md` outside that folder.
3. Paste the matching script into each note, inside a `dataviewjs` code block.
   The Calendar script is the one with the add-task form and the reorder buttons.
4. Change this line at the top of both scripts to your folder path:
   ```js
   const ROOT = "☕/Projects";
   ```
5. In the Calendar script, also set the default project for new tasks:
   ```js
   const DEFAULT = `${ROOT}/_ 🎪 Other.md`;
   ```
6. Create a folder named exactly `🎯 Today` anywhere in your vault.
   The Calendar script finds it by name and saves your manual order in `🎯 Today/Order.md`.

## Task format

```markdown
- [ ] 📚 Task name L1405-08-26 D1405-09-20
```

| Part          | Meaning                                                           |
| ------------- | ----------------------------------------------------------------- |
| `📚`          | Project emoji (optional, added automatically when you add a task) |
| `L1405-08-26` | **L**ast time you did or reviewed it                              |
| `D1405-09-20` | **D**ate it is due                                                |
| Checkbox      | Whatever you decide it means. I use it for "mastered"             |

Always write dates as `YYYY-MM-DD` with two digits. `1405-9-6` will not be found.
A task with `D` shows up in Calendar. A task with `L` shows up in Last Date.

## Features

**Both views**

- Click a task to open its note at that exact line
- Edit, check, add and delete tasks without leaving the page
- Press Enter to save an edit, Escape to cancel
- Search and filter by project
- Expand or collapse all dates with one button
- Tasks in a folder named `Blocked` are hidden

**📅 Calendar**

- Add a task to any project, or create a new project from the form
- Progress and remaining count for each date
- Reorder today's tasks with the up and down buttons. The order is stored separately in `🎯 Today/Order.md`, so your project notes are never changed.

**🌀 Last Date**

- Oldest or newest first
- Shows how many days ago each review was

## Notes

- Dates, weekdays and "today" are calculated on your device, so check that its clock and time zone are right.
- If you rename or move notes and the views show stale tasks, run **Dataview: Drop all cached file metadata** from the command palette and restart Obsidian.
- Back up your notes before you try the edit and delete features for the first time.

## License

MIT
