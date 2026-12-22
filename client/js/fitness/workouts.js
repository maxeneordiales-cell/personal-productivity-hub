const WORKOUTS_KEY = "hub.workouts";

// metric: how effort is shown. "pace" = min/km, "speed" = km/h, null = nothing
const ACTIVITY_TYPES = [
    { name: "Run", color: "#B77D99", metric: "pace" },
    { name: "Ride", color: "#B7C99D", metric: "speed" },
    { name: "Walk", color: "#E3A9BF", metric: "pace" },
    { name: "Hike", color: "#E0C98F", metric: "pace" },
    { name: "Swim", color: "#A9BCC9", metric: null },
    { name: "Workout", color: "#75645B", metric: null },
];

let editingActivityId = null; // null = recording a new activity

// stopwatch state
let timerStart = null;   // Date.now() while running, null while stopped
let timerElapsed = 0;    // milliseconds counted before the current run
let timerInterval = null;

// --- storage ---
function loadWorkouts() {
    return JSON.parse(localStorage.getItem(WORKOUTS_KEY)) || [];
}

function saveWorkouts(workouts) {
    localStorage.setItem(WORKOUTS_KEY, JSON.stringify(workouts));
}

// --- actions ---
function saveActivity(activity) {
    const all = loadWorkouts();
    const index = all.findIndex((a) => a.id === activity.id);
    if (index === -1) {
        all.push(activity); // new
    } else {
        all[index] = activity; // edited
    }
    saveWorkouts(all);
}

function deleteActivity(id) {
    saveWorkouts(loadWorkouts().filter((a) => a.id !== id));
}

// --- helpers ---
function typeInfo(name) {
    return ACTIVITY_TYPES.find((t) => t.name === name) || ACTIVITY_TYPES[0];
}

function pad(n) {
    return String(n).padStart(2, "0");
}

// 3725 -> "01:02:05" (for the stopwatch)
function formatClock(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// 3725 -> "1h 02m", 1510 -> "25m 10s" (for stats)
function formatDuration(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = Math.floor(totalSeconds % 60);
    return h > 0 ? `${h}h ${pad(m)}m` : `${m}m ${pad(s)}s`;
}

// returns ["Pace", "5:30 /km"] or ["Speed", "24.5 km/h"], or null if not applicable
function effortStat(a) {
    const info = typeInfo(a.type);
    if (!info.metric || a.distance <= 0 || a.seconds <= 0) return null;

    if (info.metric === "pace") {
        const secondsPerKm = Math.round(a.seconds / a.distance);
        return ["Pace", `${Math.floor(secondsPerKm / 60)}:${pad(secondsPerKm % 60)} /km`];
    }
    return ["Speed", `${(a.distance / (a.seconds / 3600)).toFixed(1)} km/h`];
}

function partOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) return "Morning";
    if (hour < 17) return "Afternoon";
    if (hour < 21) return "Evening";
    return "Night";
}

function dateLabel(dateStr) {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (dateStr === today.toLocaleDateString("en-CA")) return "Today";
    if (dateStr === yesterday.toLocaleDateString("en-CA")) return "Yesterday";
    return new Date(dateStr + "T00:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
    });
}

// the 7 dates (Sunday to Saturday) of the current week, as "YYYY-MM-DD"
function weekDates() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - start.getDay());

    // Array.from builds an array of 7 items; the function runs once per item (i = 0..6)
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d.toLocaleDateString("en-CA");
    });
}

function sumField(items, field) {
    return items.reduce((total, item) => total + item[field], 0);
}

function makeStat(className, label, value) {
    const box = document.createElement("div");
    box.className = className;

    const big = document.createElement("span");
    big.className = "wk-stat-value";
    big.textContent = value;

    const small = document.createElement("small");
    small.textContent = label;

    box.append(big, small);
    return box;
}

// --- screens ---
function showWkScreen(name) {
    document.getElementById("wk-main").hidden = name !== "main";
    document.getElementById("wk-form-screen").hidden = name !== "form";
    // the "Fitness" title and tabs are hidden while recording, like a full-screen recorder
    document.getElementById("fit-top").hidden = name === "form";
}

// --- week summary + feed ---
function renderWeekSummary(all) {
    const dates = weekDates();
    const week = all.filter((a) => dates.includes(a.date));

    // stat blocks
    const stats = document.getElementById("wk-stats");
    stats.innerHTML = "";
    stats.append(
        makeStat("wk-stat", "Distance", `${sumField(week, "distance").toFixed(1)} km`),
        makeStat("wk-stat", "Time", formatDuration(sumField(week, "seconds"))),
        makeStat("wk-stat", "Activities", String(week.length))
    );

    // bar chart: minutes per day
    const minutesPerDay = dates.map((date) =>
        sumField(week.filter((a) => a.date === date), "seconds") / 60
    );
    const maxMinutes = Math.max(...minutesPerDay, 1); // at least 1, so we never divide by 0
    const todayStr = new Date().toLocaleDateString("en-CA");

    const chart = document.getElementById("wk-chart");
    chart.innerHTML = "";

    dates.forEach((date, i) => {
        const col = document.createElement("div");
        col.className = "wk-bar-col" + (date === todayStr ? " today" : "");

        const track = document.createElement("div");
        track.className = "wk-bar-track";

        const bar = document.createElement("div");
        bar.className = "wk-bar";
        bar.style.height = (minutesPerDay[i] / maxMinutes) * 100 + "%";
        track.append(bar);

        const letter = document.createElement("small");
        letter.textContent = new Date(date + "T00:00").toLocaleDateString("en-US", {
            weekday: "narrow",
        });

        col.append(track, letter);
        chart.append(col);
    });
}

function renderFeed(all) {
    const feed = document.getElementById("wk-feed");
    feed.innerHTML = "";

    // newest first (by date, then by creation time)
    const sorted = [...all].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

    sorted.forEach((a) => {
        const info = typeInfo(a.type);

        const li = document.createElement("li");
        li.className = "wk-activity";

        // header: type badge + title + date
        const head = document.createElement("div");
        head.className = "wk-activity-head";

        const badge = document.createElement("span");
        badge.className = "wk-badge";
        badge.textContent = a.type;
        badge.style.backgroundColor = `color-mix(in srgb, ${info.color} 40%, white)`;

        const titleBox = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = a.title;
        const date = document.createElement("small");
        date.textContent = dateLabel(a.date);
        titleBox.append(title, date);

        head.append(badge, titleBox);

        // stats row
        const statsRow = document.createElement("div");
        statsRow.className = "wk-activity-stats";
        if (a.distance > 0) {
            statsRow.append(makeStat("wk-stat", "Distance", `${a.distance.toFixed(2)} km`));
        }
        statsRow.append(makeStat("wk-stat", "Time", formatDuration(a.seconds)));
        const effort = effortStat(a);
        if (effort) statsRow.append(makeStat("wk-stat", effort[0], effort[1]));
        if (a.kcal > 0) {
            statsRow.append(makeStat("wk-stat", "Calories", `${a.kcal} kcal`));
        }

        li.append(head, statsRow);

        if (a.notes) {
            const notes = document.createElement("p");
            notes.className = "wk-notes";
            notes.textContent = a.notes;
            li.append(notes);
        }

        li.addEventListener("click", () => openForm(a.id));
        feed.append(li);
    });

    document.getElementById("wk-empty").hidden = all.length > 0;
}

function renderWorkouts() {
    const all = loadWorkouts();
    renderWeekSummary(all);
    renderFeed(all);
    showWkScreen("main");
}

// --- stopwatch ---
function timerTotalSeconds() {
    const running = timerStart === null ? 0 : Date.now() - timerStart;
    return Math.floor((timerElapsed + running) / 1000);
}

function updateTimerDisplay() {
    document.getElementById("wk-timer-display").textContent = formatClock(timerTotalSeconds());
}

// puts a number of seconds into the h / m / s boxes (0 = leave them blank)
function setDurationFields(totalSeconds) {
    const blank = totalSeconds === 0;
    document.getElementById("wk-h").value = blank ? "" : Math.floor(totalSeconds / 3600);
    document.getElementById("wk-m").value = blank ? "" : Math.floor((totalSeconds % 3600) / 60);
    document.getElementById("wk-s").value = blank ? "" : Math.floor(totalSeconds % 60);
}

function toggleTimer() {
    const button = document.getElementById("wk-timer-toggle");

    if (timerStart === null) {
        // start (or resume)
        timerStart = Date.now();
        timerInterval = setInterval(updateTimerDisplay, 500);
        button.textContent = "Stop";
    } else {
        // stop: remember the time so far, and fill in the duration boxes
        timerElapsed += Date.now() - timerStart;
        timerStart = null;
        clearInterval(timerInterval);
        setDurationFields(timerTotalSeconds());
        button.textContent = "Resume";
    }
    updateTimerDisplay();
}

function resetTimer() {
    clearInterval(timerInterval);
    timerStart = null;
    timerElapsed = 0;
    document.getElementById("wk-timer-toggle").textContent = "Start";
    updateTimerDisplay();
}

// --- record / edit form ---
function openForm(id = null) {
    editingActivityId = id;
    resetTimer();
    const a = id === null ? null : loadWorkouts().find((x) => x.id === id);

    const select = document.getElementById("wk-type");
    select.innerHTML = "";
    ACTIVITY_TYPES.forEach((t) => {
        const option = document.createElement("option");
        option.textContent = t.name;
        select.append(option);
    });

    document.getElementById("wk-form-title").textContent = a ? "Edit Activity" : "New Activity";
    document.getElementById("wk-title").value = a ? a.title : "";
    select.value = a ? a.type : ACTIVITY_TYPES[0].name;
    document.getElementById("wk-date").value = a ? a.date : new Date().toLocaleDateString("en-CA");
    setDurationFields(a ? a.seconds : 0);
    document.getElementById("wk-dist").value = a && a.distance ? a.distance : "";
    document.getElementById("wk-kcal").value = a && a.kcal ? a.kcal : "";
    document.getElementById("wk-notes").value = a ? a.notes : "";

    document.getElementById("wk-timer-card").hidden = a !== null; // no stopwatch when editing
    document.getElementById("wk-delete").hidden = a === null;

    showWkScreen("form");
}

function closeForm() {
    resetTimer();
    editingActivityId = null;
    renderWorkouts();
}

function submitForm() {
    // if the stopwatch is still running, stop it first so its time lands in the boxes
    if (timerStart !== null) toggleTimer();

    const seconds =
        Number(document.getElementById("wk-h").value || 0) * 3600 +
        Number(document.getElementById("wk-m").value || 0) * 60 +
        Number(document.getElementById("wk-s").value || 0);
    const distance = Number(document.getElementById("wk-dist").value || 0);

    if (seconds === 0 && distance === 0) {
        alert("Add a duration or a distance.");
        return;
    }

    const type = document.getElementById("wk-type").value;
    saveActivity({
        id: editingActivityId ?? Date.now(),
        date: document.getElementById("wk-date").value || new Date().toLocaleDateString("en-CA"),
        type,
        title: document.getElementById("wk-title").value.trim() || `${partOfDay()} ${type}`,
        seconds,
        distance,
        kcal: Number(document.getElementById("wk-kcal").value || 0),
        notes: document.getElementById("wk-notes").value.trim(),
    });
    closeForm();
}

// --- events ---
document.getElementById("wk-record").addEventListener("click", () => openForm());
document.getElementById("wk-cancel").addEventListener("click", closeForm);
document.getElementById("wk-save").addEventListener("click", submitForm);
document.getElementById("wk-timer-toggle").addEventListener("click", toggleTimer);
document.getElementById("wk-timer-reset").addEventListener("click", resetTimer);

document.getElementById("wk-delete").addEventListener("click", () => {
    if (!confirm("Delete this activity?")) return;
    deleteActivity(editingActivityId);
    closeForm();
});

renderWorkouts();