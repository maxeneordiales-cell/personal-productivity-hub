const REMINDERS_KEY = "hub.reminders";
const LISTS_KEY = "hub.reminderLists";
const LIST_COLORS = ["#B77D99", "#B7C99D", "#E3A9BF", "#E0C98F"];
const PRIORITY_MARKS = { none: "", low: "!", medium: "!!", high: "!!!" };

// the built-in "smart lists" shown as tiles
const SMART_LISTS = [
    { key: "today", name: "Today", color: "#B77D99" },
    { key: "scheduled", name: "Scheduled", color: "#E3A9BF" },
    { key: "all", name: "All", color: "#75645B" },
    { key: "flagged", name: "Flagged", color: "#E0C98F" },
    { key: "completed", name: "Completed", color: "#B7C99D" },
];

let currentKey = null;     // smart list key (string) or user list id (number)
let openReminderId = null; // reminder open in the details screen
let detailReturn = "list"; // where "Done" goes back to: "list" or "week"
let weekStart = startOfWeek(new Date());

// --- storage ---
function loadLists() {
    return (
        JSON.parse(localStorage.getItem(LISTS_KEY)) || [
            { id: 1, name: "Reminders", color: LIST_COLORS[0] },
        ]
    );
}

function saveLists(lists) {
    localStorage.setItem(LISTS_KEY, JSON.stringify(lists));
}

function loadReminders() {
    const raw = JSON.parse(localStorage.getItem(REMINDERS_KEY)) || [];
    // fill in fields that older reminders don't have yet
    return raw.map((r) => ({
        id: r.id,
        title: r.title,
        notes: r.notes ?? "",
        dueDate: r.dueDate ?? (r.due ? r.due.slice(0, 10) : ""),
        dueTime: r.dueTime ?? (r.due ? r.due.slice(11, 16) : ""),
        flagged: r.flagged ?? false,
        priority: r.priority ?? "none",
        subtasks: r.subtasks ?? [],
        done: r.done,
        listId: r.listId ?? 1,
    }));
}

function saveReminders(reminders) {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
}

// --- actions ---
function addList(name) {
    const lists = loadLists();
    const color = LIST_COLORS[lists.length % LIST_COLORS.length];
    lists.push({ id: Date.now(), name, color });
    saveLists(lists);
}

function deleteList(id) {
    saveLists(loadLists().filter((l) => l.id !== id));
    saveReminders(loadReminders().filter((r) => r.listId !== id));
}

// dueDate is optional: the weekly board passes the column's date
function addReminder(title, dueDate = null) {
    const reminder = {
        id: Date.now(),
        title,
        notes: "",
        dueDate: "",
        dueTime: "",
        flagged: false,
        priority: "none",
        subtasks: [],
        done: false,
        listId: typeof currentKey === "number" ? currentKey : loadLists()[0].id,
    };
    // adding from a smart list pre-fills what that list needs
    if (currentKey === "today" || currentKey === "scheduled") {
        reminder.dueDate = todayString();
    }
    if (currentKey === "flagged") reminder.flagged = true;
    if (dueDate !== null) reminder.dueDate = dueDate;

    const reminders = loadReminders();
    reminders.push(reminder);
    saveReminders(reminders);
}

function updateReminder(id, changes) {
    saveReminders(
        loadReminders().map((r) => (r.id === id ? { ...r, ...changes } : r))
    );
}

function toggleReminder(id) {
    const reminder = loadReminders().find((r) => r.id === id);
    updateReminder(id, { done: !reminder.done });
}

function deleteReminder(id) {
    saveReminders(loadReminders().filter((r) => r.id !== id));
}

// sub-tasks: fn receives the current sub-task array and returns the new one
function changeSubtasks(reminderId, fn) {
    const reminder = loadReminders().find((r) => r.id === reminderId);
    updateReminder(reminderId, { subtasks: fn(reminder.subtasks) });
}

// --- helpers ---
function todayString() {
    return new Date().toLocaleDateString("en-CA"); // local date as YYYY-MM-DD
}

function startOfWeek(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay()); // back up to Sunday
    return d;
}

function isOverdue(r) {
    if (r.done || r.dueDate === "") return false;
    return new Date(`${r.dueDate}T${r.dueTime || "23:59"}`) < new Date();
}

function sortKey(r) {
    return r.dueDate ? r.dueDate + "T" + (r.dueTime || "00:00") : "9999"; // no date goes last
}

function inSmartList(r, key) {
    switch (key) {
        case "today": // due today, or overdue
            return !r.done && r.dueDate !== "" && r.dueDate <= todayString();
        case "scheduled":
            return !r.done && r.dueDate !== "";
        case "all":
            return !r.done;
        case "flagged":
            return !r.done && r.flagged;
        case "completed":
            return r.done;
    }
}

function remindersFor(key) {
    const all = loadReminders();
    const matches =
        typeof key === "number"
            ? all.filter((r) => r.listId === key && !r.done)
            : all.filter((r) => inSmartList(r, key));
    return matches.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

function listColor(listId) {
    const list = loadLists().find((l) => l.id === listId);
    return list ? list.color : LIST_COLORS[0];
}

function currentInfo() {
    if (typeof currentKey === "number") {
        return loadLists().find((l) => l.id === currentKey);
    }
    return SMART_LISTS.find((s) => s.key === currentKey);
}

function formatDue(r) {
    const date = new Date(r.dueDate + "T00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round((date - today) / 86400000);

    let label;
    if (days === 0) label = "Today";
    else if (days === 1) label = "Tomorrow";
    else if (days === -1) label = "Yesterday";
    else label = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

    if (r.dueTime) {
        const time = new Date(`${r.dueDate}T${r.dueTime}`).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
        });
        label += ", " + time;
    }
    return label;
}

// builds a <span> holding the "!!" mark (if any) followed by the title text
function makeTitle(r) {
    const title = document.createElement("span");
    if (r.priority !== "none") {
        const mark = document.createElement("span");
        mark.className = "priority-mark";
        mark.textContent = PRIORITY_MARKS[r.priority];
        title.append(mark);
    }
    title.append(r.title);
    return title;
}

// --- screens ---
function showScreen(name) {
    document.getElementById("rem-overview").hidden = name !== "overview";
    document.getElementById("rem-list-screen").hidden = name !== "list";
    document.getElementById("rem-detail-screen").hidden = name !== "detail";
    document.getElementById("rem-week-screen").hidden = name !== "week";
}

function renderOverview() {
    showScreen("overview");

    // smart list tiles
    const tiles = document.getElementById("rem-smart-lists");
    tiles.innerHTML = "";
    SMART_LISTS.forEach((smart) => {
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "smart-tile";

        const icon = document.createElement("span");
        icon.className = "tile-icon";
        icon.style.backgroundColor = smart.color;

        const count = document.createElement("span");
        count.className = "tile-count";
        count.textContent = remindersFor(smart.key).length;

        const top = document.createElement("div");
        top.className = "tile-top";
        top.append(icon, count);

        const name = document.createElement("span");
        name.textContent = smart.name;

        tile.append(top, name);
        tile.addEventListener("click", () => openList(smart.key));
        tiles.append(tile);
    });

    // my lists
    const myLists = document.getElementById("rem-my-lists");
    myLists.innerHTML = "";
    loadLists().forEach((list) => {
        const li = document.createElement("li");
        li.className = "list-row";

        const icon = document.createElement("span");
        icon.className = "list-icon";
        icon.style.backgroundColor = list.color;

        const name = document.createElement("span");
        name.className = "row-name";
        name.textContent = list.name;

        const count = document.createElement("span");
        count.className = "row-count";
        count.textContent = remindersFor(list.id).length;

        li.append(icon, name, count);
        li.addEventListener("click", () => openList(list.id));
        myLists.append(li);
    });
}

function openList(key) {
    currentKey = key;
    renderList();
}

function renderList() {
    showScreen("list");

    const info = currentInfo();
    const title = document.getElementById("rem-list-title");
    title.textContent = info.name;
    title.style.color = info.color;

    // only user lists can be deleted, and never the last one
    document.getElementById("rem-delete-list").hidden =
        typeof currentKey !== "number" || loadLists().length < 2;
    // no "new reminder" row inside Completed
    document.getElementById("rem-add-form").hidden = currentKey === "completed";

    const list = document.getElementById("reminders-list");
    list.innerHTML = "";

    remindersFor(currentKey).forEach((r) => {
        const color = listColor(r.listId);

        const li = document.createElement("li");
        li.className = "reminder-row" + (r.done ? " done" : "");

        const check = document.createElement("button");
        check.type = "button";
        check.className = "reminder-check";
        check.style.borderColor = color;
        if (r.done) check.style.backgroundColor = color;
        check.setAttribute("aria-label", "Toggle complete");
        check.addEventListener("click", () => {
            toggleReminder(r.id);
            renderList();
        });

        const text = document.createElement("div");
        text.className = "reminder-text";
        text.addEventListener("click", () => openDetail(r.id, "list"));

        const title = makeTitle(r);
        title.className = "reminder-title";
        text.append(title);

        if (r.notes) {
            const notes = document.createElement("small");
            notes.textContent = r.notes;
            text.append(notes);
        }
        if (r.subtasks.length > 0) {
            const sub = document.createElement("small");
            const done = r.subtasks.filter((s) => s.done).length;
            sub.textContent = `${done}/${r.subtasks.length} subtasks`;
            text.append(sub);
        }
        if (r.dueDate) {
            const due = document.createElement("small");
            due.textContent = formatDue(r);
            if (isOverdue(r)) due.className = "overdue";
            text.append(due);
        }

        li.append(check, text);

        if (r.flagged) {
            const flag = document.createElement("span");
            flag.className = "flag-mark";
            flag.textContent = "⚑";
            li.append(flag);
        }
        list.append(li);
    });
}

// --- details screen ---
function openDetail(id, from) {
    const r = loadReminders().find((x) => x.id === id);
    openReminderId = id;
    detailReturn = from;

    document.getElementById("rem-d-title").value = r.title;
    document.getElementById("rem-d-notes").value = r.notes;
    document.getElementById("rem-d-date").value = r.dueDate;
    document.getElementById("rem-d-time").value = r.dueTime;
    document.getElementById("rem-d-flag").checked = r.flagged;
    document.getElementById("rem-d-priority").value = r.priority;

    const select = document.getElementById("rem-d-list");
    select.innerHTML = "";
    loadLists().forEach((list) => {
        const option = document.createElement("option");
        option.value = list.id;
        option.textContent = list.name;
        select.append(option);
    });
    select.value = r.listId;

    renderSubtasks();
    showScreen("detail");
}

function renderSubtasks() {
    const r = loadReminders().find((x) => x.id === openReminderId);
    const color = listColor(r.listId);
    const list = document.getElementById("rem-d-subtasks");
    list.innerHTML = "";

    r.subtasks.forEach((sub) => {
        const li = document.createElement("li");
        li.className = "subtask-row" + (sub.done ? " done" : "");

        const check = document.createElement("button");
        check.type = "button";
        check.className = "reminder-check";
        check.style.borderColor = color;
        if (sub.done) check.style.backgroundColor = color;
        check.setAttribute("aria-label", "Toggle subtask");
        check.addEventListener("click", () => {
            changeSubtasks(openReminderId, (subs) =>
                subs.map((s) => (s.id === sub.id ? { ...s, done: !s.done } : s))
            );
            renderSubtasks();
        });

        const title = document.createElement("span");
        title.className = "sub-title";
        title.textContent = sub.title;

        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "×";
        del.setAttribute("aria-label", "Delete subtask");
        del.addEventListener("click", () => {
            changeSubtasks(openReminderId, (subs) => subs.filter((s) => s.id !== sub.id));
            renderSubtasks();
        });

        li.append(check, title, del);
        list.append(li);
    });
}

function saveDetail() {
    const date = document.getElementById("rem-d-date").value;
    updateReminder(openReminderId, {
        title: document.getElementById("rem-d-title").value,
        notes: document.getElementById("rem-d-notes").value,
        dueDate: date,
        dueTime: date ? document.getElementById("rem-d-time").value : "", // a time needs a date
        flagged: document.getElementById("rem-d-flag").checked,
        priority: document.getElementById("rem-d-priority").value,
        listId: Number(document.getElementById("rem-d-list").value),
    });
}

// go back to whichever screen opened the details
function leaveDetail() {
    openReminderId = null;
    if (detailReturn === "week") renderWeek();
    else renderList();
}

function closeDetail() {
    const title = document.getElementById("rem-d-title").value.trim();
    if (title === "") {
        deleteReminder(openReminderId); // like iPhone, an empty reminder is discarded
    } else {
        updateReminder(openReminderId, { title });
    }
    leaveDetail();
}

// --- weekly board ---
function openWeek() {
    currentKey = null; // new reminders from the board go into the first list
    weekStart = startOfWeek(new Date());
    renderWeek();
}

function renderWeek() {
    showScreen("week");

    // the 7 days of this week, Sunday to Saturday
    const days = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        days.push(d);
    }

    const short = { month: "short", day: "numeric" };
    document.getElementById("week-title").textContent =
        days[0].toLocaleDateString("en-US", short) +
        " – " +
        days[6].toLocaleDateString("en-US", short);

    const board = document.getElementById("week-board");
    board.innerHTML = "";

    const open = loadReminders().filter((r) => !r.done);
    const todayStr = todayString();

    board.append(
        makeWeekColumn("Unscheduled", "", "", open.filter((r) => r.dueDate === ""), false)
    );
    days.forEach((d) => {
        const dateStr = d.toLocaleDateString("en-CA");
        board.append(
            makeWeekColumn(
                d.toLocaleDateString("en-US", { weekday: "short" }),
                String(d.getDate()),
                dateStr,
                open.filter((r) => r.dueDate === dateStr),
                dateStr === todayStr
            )
        );
    });
}

function makeWeekColumn(label, sub, date, items, isToday) {
    const col = document.createElement("div");
    col.className = "week-col" + (isToday ? " today" : "");

    const head = document.createElement("div");
    head.className = "week-head";
    const name = document.createElement("strong");
    name.textContent = label;
    const small = document.createElement("small");
    small.textContent = sub;
    head.append(name, small);

    const cards = document.createElement("div");
    cards.className = "week-cards";
    items
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
        .forEach((r) => cards.append(makeWeekCard(r)));

    // "+ Add" field at the bottom of the column
    const form = document.createElement("form");
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "+ Add";
    form.append(input);
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const title = input.value.trim();
        if (!title) return;
        addReminder(title, date); // date is "" for the Unscheduled column
        renderWeek();
    });

    // drop target: dragging a card here reschedules it to this column's date
    col.addEventListener("dragover", (event) => {
        event.preventDefault(); // required, or the browser won't allow a drop
        col.classList.add("drag-over");
    });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", (event) => {
        event.preventDefault();
        const id = Number(event.dataTransfer.getData("text/plain"));
        updateReminder(id, date === "" ? { dueDate: "", dueTime: "" } : { dueDate: date });
        renderWeek();
    });

    col.append(head, cards, form);
    return col;
}

function makeWeekCard(r) {
    const card = document.createElement("div");
    card.className = "week-card";
    card.draggable = true;
    card.style.borderLeftColor = listColor(r.listId);

    // drag source: carry the reminder's id
    card.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", String(r.id));
    });
    card.addEventListener("click", () => openDetail(r.id, "week"));

    card.append(makeTitle(r));

    if (r.dueTime) {
        const time = document.createElement("small");
        time.textContent = new Date(`2000-01-01T${r.dueTime}`).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
        });
        card.append(time);
    }
    return card;
}

// --- events ---
document.getElementById("rem-add-list").addEventListener("click", () => {
    const name = prompt("List name:");
    if (name && name.trim()) {
        addList(name.trim());
        renderOverview();
    }
});

document.getElementById("rem-open-week").addEventListener("click", openWeek);
document.getElementById("rem-back").addEventListener("click", renderOverview);
document.getElementById("week-back").addEventListener("click", renderOverview);

document.getElementById("week-prev").addEventListener("click", () => {
    weekStart.setDate(weekStart.getDate() - 7);
    renderWeek();
});
document.getElementById("week-next").addEventListener("click", () => {
    weekStart.setDate(weekStart.getDate() + 7);
    renderWeek();
});
document.getElementById("week-this").addEventListener("click", () => {
    weekStart = startOfWeek(new Date());
    renderWeek();
});

document.getElementById("rem-delete-list").addEventListener("click", () => {
    if (!confirm("Delete this list and all its reminders?")) return;
    deleteList(currentKey);
    renderOverview();
});

document.getElementById("rem-add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("rem-new-title");
    const title = input.value.trim();
    if (!title) return;
    addReminder(title);
    input.value = "";
    renderList();
    input.focus();
});

// details: auto-save on every change
[
    "rem-d-title",
    "rem-d-notes",
    "rem-d-date",
    "rem-d-time",
    "rem-d-flag",
    "rem-d-priority",
    "rem-d-list",
].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("input", saveDetail);
    el.addEventListener("change", saveDetail);
});

// details: add a sub-task
document.getElementById("rem-d-sub-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("rem-d-sub-title");
    const title = input.value.trim();
    if (!title) return;
    changeSubtasks(openReminderId, (subs) => [
        ...subs,
        { id: Date.now(), title, done: false },
    ]);
    input.value = "";
    renderSubtasks();
    input.focus();
});

document.getElementById("rem-detail-done").addEventListener("click", closeDetail);

document.getElementById("rem-d-delete").addEventListener("click", () => {
    deleteReminder(openReminderId);
    leaveDetail();
});

// clicking "Reminders" in the nav always returns to the overview
window.addEventListener("hashchange", () => {
    if (location.hash === "#reminders") renderOverview();
});

renderOverview();