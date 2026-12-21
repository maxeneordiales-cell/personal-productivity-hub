const EVENTS_KEY = "hub.events";
const EVENT_COLORS = ["#B77D99", "#B7C99D", "#E3A9BF", "#E0C98F"];

const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth(); // 0 = January
let selectedDate = dateString(now); // "YYYY-MM-DD"
let openEventId = null;
let editorColor = EVENT_COLORS[0];

// --- storage ---
function loadEvents() {
    return JSON.parse(localStorage.getItem(EVENTS_KEY)) || [];
}

function saveEvents(events) {
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

// --- actions ---
function addEvent(date) {
    const event = {
        id: Date.now(),
        title: "",
        date,
        startTime: "", // no start time = all-day
        endTime: "",
        notes: "",
        color: EVENT_COLORS[0],
    };
    const events = loadEvents();
    events.push(event);
    saveEvents(events);
    return event.id;
}

function updateEvent(id, changes) {
    saveEvents(loadEvents().map((e) => (e.id === id ? { ...e, ...changes } : e)));
}

function deleteEvent(id) {
    saveEvents(loadEvents().filter((e) => e.id !== id));
}

// --- helpers ---
function dateString(date) {
    return date.toLocaleDateString("en-CA"); // local date as YYYY-MM-DD
}

function formatTime(time) {
    return new Date(`2000-01-01T${time}`).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
    });
}

function eventTimeLabel(event) {
    if (!event.startTime) return "All-day";
    if (event.endTime) return `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;
    return formatTime(event.startTime);
}

function eventsOn(date) {
    return loadEvents()
        .filter((e) => e.date === date)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)); // all-day (empty) sorts first
}

function showCalScreen(name) {
    document.getElementById("cal-main").hidden = name !== "main";
    document.getElementById("cal-editor").hidden = name !== "editor";
}

// --- month view ---
function renderCalendar() {
    showCalScreen("main");

    document.getElementById("cal-month-title").textContent = new Date(
        viewYear,
        viewMonth,
        1
    ).toLocaleDateString("en-US", { month: "long", year: "numeric" });

    // collect each date's event colors for the dots
    const colorsByDate = {};
    loadEvents().forEach((e) => {
        if (!colorsByDate[e.date]) colorsByDate[e.date] = [];
        colorsByDate[e.date].push(e.color);
    });

    const grid = document.getElementById("cal-grid");
    grid.innerHTML = "";

    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayStr = dateString(new Date());

    // empty cells before the 1st
    for (let i = 0; i < firstWeekday; i++) {
        grid.append(document.createElement("div"));
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = dateString(new Date(viewYear, viewMonth, day));

        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cal-day";
        if (dateStr === todayStr) cell.classList.add("today");
        if (dateStr === selectedDate) cell.classList.add("selected");

        const num = document.createElement("span");
        num.className = "num";
        num.textContent = day;

        const dots = document.createElement("div");
        dots.className = "cal-dots";
        (colorsByDate[dateStr] || []).slice(0, 3).forEach((color) => {
            const dot = document.createElement("span");
            dot.className = "cal-dot";
            dot.style.backgroundColor = color;
            dots.append(dot);
        });

        cell.append(num, dots);
        cell.addEventListener("click", () => {
            selectedDate = dateStr;
            renderCalendar();
        });
        grid.append(cell);
    }

    renderDayList();
}

function renderDayList() {
    document.getElementById("cal-day-title").textContent = new Date(
        selectedDate + "T00:00"
    ).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

    const list = document.getElementById("cal-events");
    list.innerHTML = "";

    const events = eventsOn(selectedDate);
    events.forEach((event) => {
        const li = document.createElement("li");
        li.className = "event-row";

        const bar = document.createElement("span");
        bar.className = "event-bar";
        bar.style.backgroundColor = event.color;

        const info = document.createElement("div");
        info.className = "event-info";

        const title = document.createElement("span");
        title.textContent = event.title;

        const time = document.createElement("small");
        time.textContent = eventTimeLabel(event);

        info.append(title, time);
        li.append(bar, info);
        li.addEventListener("click", () => openEditor(event.id));
        list.append(li);
    });

    document.getElementById("cal-empty").hidden = events.length > 0;
}

// --- event editor ---
function openEditor(id) {
    const event = loadEvents().find((e) => e.id === id);
    openEventId = id;
    editorColor = event.color;

    document.getElementById("cal-d-title").value = event.title;
    document.getElementById("cal-d-notes").value = event.notes;
    document.getElementById("cal-d-date").value = event.date;
    document.getElementById("cal-d-start").value = event.startTime;
    document.getElementById("cal-d-end").value = event.endTime;

    renderSwatches();
    showCalScreen("editor");
}

function renderSwatches() {
    const box = document.getElementById("cal-d-colors");
    box.innerHTML = "";

    EVENT_COLORS.forEach((color) => {
        const swatch = document.createElement("button");
        swatch.type = "button";
        swatch.className = "swatch" + (color === editorColor ? " active" : "");
        swatch.style.backgroundColor = color;
        swatch.setAttribute("aria-label", "Choose color");
        swatch.addEventListener("click", () => {
            editorColor = color;
            renderSwatches();
            saveEditor();
        });
        box.append(swatch);
    });
}

function saveEditor() {
    const startTime = document.getElementById("cal-d-start").value;
    updateEvent(openEventId, {
        title: document.getElementById("cal-d-title").value,
        notes: document.getElementById("cal-d-notes").value,
        date: document.getElementById("cal-d-date").value || selectedDate,
        startTime,
        endTime: startTime ? document.getElementById("cal-d-end").value : "", // an end time needs a start time
        color: editorColor,
    });
}

function closeEditor() {
    const title = document.getElementById("cal-d-title").value.trim();

    if (title === "") {
        deleteEvent(openEventId); // an empty event is discarded
    } else {
        updateEvent(openEventId, { title });
        // jump to the month and day the event is on
        const event = loadEvents().find((e) => e.id === openEventId);
        const [year, month] = event.date.split("-").map(Number);
        viewYear = year;
        viewMonth = month - 1;
        selectedDate = event.date;
    }
    openEventId = null;
    renderCalendar();
}

// --- events ---
document.getElementById("cal-prev").addEventListener("click", () => {
    viewMonth--;
    if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
    }
    renderCalendar();
});

document.getElementById("cal-next").addEventListener("click", () => {
    viewMonth++;
    if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
    }
    renderCalendar();
});

document.getElementById("cal-today").addEventListener("click", () => {
    const today = new Date();
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    selectedDate = dateString(today);
    renderCalendar();
});

document.getElementById("cal-add").addEventListener("click", () => {
    openEditor(addEvent(selectedDate));
});

// editor: auto-save on every change
["cal-d-title", "cal-d-notes", "cal-d-date", "cal-d-start", "cal-d-end"].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("input", saveEditor);
    el.addEventListener("change", saveEditor);
});

document.getElementById("cal-d-done").addEventListener("click", closeEditor);

document.getElementById("cal-d-delete").addEventListener("click", () => {
    deleteEvent(openEventId);
    openEventId = null;
    renderCalendar();
});

// clicking "Calendar" in the nav returns to the month view
window.addEventListener("hashchange", () => {
    if (location.hash === "#calendar") renderCalendar();
});

renderCalendar();