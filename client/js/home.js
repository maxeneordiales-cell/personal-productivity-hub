// Home reads from other modules, so this file must load after them.
// It uses: startOfWeek, todayString, loadReminders, listColor (reminders.js)
//          loadEvents (calendar.js)

function renderHomeWeek() {
    const box = document.getElementById("home-week");
    box.innerHTML = "";

    const start = startOfWeek(new Date());
    const todayStr = todayString();
    const events = loadEvents();
    const reminders = loadReminders().filter((r) => !r.done);

    for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const dateStr = d.toLocaleDateString("en-CA");

        // one dot per item on that day: events use their own color,
        // reminders use their list's color
        const colors = [
            ...events.filter((e) => e.date === dateStr).map((e) => e.color),
            ...reminders
                .filter((r) => r.dueDate === dateStr)
                .map((r) => listColor(r.listId)),
        ];

        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "home-day" + (dateStr === todayStr ? " today" : "");
        cell.setAttribute("aria-label", "Open weekly board");

        const letter = document.createElement("span");
        letter.className = "home-day-name";
        letter.textContent = d.toLocaleDateString("en-US", { weekday: "narrow" });

        const num = document.createElement("span");
        num.className = "num";
        num.textContent = d.getDate();

        const dots = document.createElement("div");
        dots.className = "cal-dots";
        colors.slice(0, 3).forEach((color) => {
            const dot = document.createElement("span");
            dot.className = "cal-dot";
            dot.style.backgroundColor = color;
            dots.append(dot);
        });

        cell.append(letter, num, dots);
        cell.addEventListener("click", goToWeekBoard);
        box.append(cell);
    }
}

function goToWeekBoard() {
    location.hash = "#reminders";
    // the other modules' hashchange handlers run first (they were registered
    // earlier), then this one opens the board
    window.addEventListener("hashchange", openWeek, { once: true });
}

function renderHome() {
    renderHomeWeek();
    // more cards (Today, recent notes, ...) get added here later
}

document.getElementById("home-open-week").addEventListener("click", goToWeekBoard);

// refresh the summary every time Home is shown
window.addEventListener("hashchange", () => {
    if (location.hash === "" || location.hash === "#home") renderHome();
});

renderHome();