const FITNESS_KEY = "hub.fitness";
const DEFAULT_GOALS = { eat: 2000, move: 500, exercise: 30 };
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const SVG_NS = "http://www.w3.org/2000/svg";

// one entry per ring: outer = eaten, middle = move, inner = exercise
const RINGS = [
    { key: "eat", label: "Eaten", unit: "kcal", color: "#B77D99", radius: 52 },
    { key: "move", label: "Move", unit: "kcal", color: "#B7C99D", radius: 40 },
    { key: "exercise", label: "Exercise", unit: "min", color: "#E0C98F", radius: 28 },
];

let fitDate = new Date().toLocaleDateString("en-CA"); // the day being viewed

// --- storage: everything lives in one object ---
function loadFitness() {
    const data = JSON.parse(localStorage.getItem(FITNESS_KEY)) || {};
    return {
        goals: { ...DEFAULT_GOALS, ...data.goals },
        food: data.food || [],
        workouts: data.workouts || [],
    };
}

function saveFitness(data) {
    localStorage.setItem(FITNESS_KEY, JSON.stringify(data));
}

// --- actions ---
function addFood(meal, name, kcal) {
    const data = loadFitness();
    data.food.push({ id: Date.now(), date: fitDate, meal, name, kcal });
    saveFitness(data);
}

function deleteFood(id) {
    const data = loadFitness();
    data.food = data.food.filter((f) => f.id !== id);
    saveFitness(data);
    renderFitness();
}

function addWorkout(type, minutes, kcal) {
    const data = loadFitness();
    data.workouts.push({ id: Date.now(), date: fitDate, type, minutes, kcal });
    saveFitness(data);
}

function deleteWorkout(id) {
    const data = loadFitness();
    data.workouts = data.workouts.filter((w) => w.id !== id);
    saveFitness(data);
    renderFitness();
}

// --- helpers ---
function sum(items, field) {
    return items.reduce((total, item) => total + item[field], 0);
}

function moveFitDate(days) {
    const d = new Date(fitDate + "T00:00");
    d.setDate(d.getDate() + days);
    fitDate = d.toLocaleDateString("en-CA");
    renderFitness();
}

// draws one ring: a faint full circle (track) plus a colored arc (progress)
function addRing(svg, radius, color, fraction) {
    const circumference = 2 * Math.PI * radius;

    function makeCircle() {
        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("cx", 60);
        circle.setAttribute("cy", 60);
        circle.setAttribute("r", radius);
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", color);
        circle.setAttribute("stroke-width", 9);
        return circle;
    }

    const track = makeCircle();
    track.setAttribute("stroke-opacity", 0.25);
    svg.append(track);

    if (fraction > 0) {
        const bar = makeCircle();
        bar.setAttribute("stroke-linecap", "round");
        // dash length = how much of the circle is filled (capped at 100%)
        bar.setAttribute(
            "stroke-dasharray",
            `${circumference * Math.min(fraction, 1)} ${circumference}`
        );
        bar.setAttribute("transform", "rotate(-90 60 60)"); // start at the top
        svg.append(bar);
    }
}

// --- display ---
function renderRings(totals, goals) {
    const svg = document.getElementById("fit-rings");
    const legend = document.getElementById("fit-legend");
    svg.innerHTML = "";
    legend.innerHTML = "";

    RINGS.forEach((ring) => {
        addRing(svg, ring.radius, ring.color, totals[ring.key] / goals[ring.key]);

        const li = document.createElement("li");

        const dot = document.createElement("span");
        dot.className = "legend-dot";
        dot.style.backgroundColor = ring.color;

        const text = document.createElement("span");
        text.textContent = `${ring.label}: ${totals[ring.key]} / ${goals[ring.key]} ${ring.unit}`;

        li.append(dot, text);
        legend.append(li);
    });
}

// shared by the food and workout lists
// entries look like { id, name, detail, value }
function renderEntries(listId, entries, onDelete) {
    const list = document.getElementById(listId);
    list.innerHTML = "";

    entries.forEach((entry) => {
        const li = document.createElement("li");
        li.className = "fit-row";

        const info = document.createElement("div");
        info.className = "fit-name";
        const name = document.createElement("span");
        name.textContent = entry.name;
        const detail = document.createElement("small");
        detail.textContent = entry.detail;
        info.append(name, detail);

        const value = document.createElement("span");
        value.className = "fit-value";
        value.textContent = entry.value;

        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "×";
        del.setAttribute("aria-label", "Delete");
        del.addEventListener("click", () => onDelete(entry.id));

        li.append(info, value, del);
        list.append(li);
    });

    list.hidden = entries.length === 0; // no empty box when there's nothing yet
}

function renderFitness() {
    const data = loadFitness();
    const food = data.food.filter((f) => f.date === fitDate);
    const workouts = data.workouts.filter((w) => w.date === fitDate);

    // date label
    const todayStr = new Date().toLocaleDateString("en-CA");
    document.getElementById("fit-date").textContent =
        fitDate === todayStr
            ? "Today"
            : new Date(fitDate + "T00:00").toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
              });

    // rings
    const totals = {
        eat: sum(food, "kcal"),
        move: sum(workouts, "kcal"),
        exercise: sum(workouts, "minutes"),
    };
    renderRings(totals, data.goals);

    // food list, ordered Breakfast -> Snack
    renderEntries(
        "fit-food-list",
        food
            .sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))
            .map((f) => ({ id: f.id, name: f.name, detail: f.meal, value: `${f.kcal} kcal` })),
        deleteFood
    );

    // workout list
    renderEntries(
        "fit-workout-list",
        workouts.map((w) => ({
            id: w.id,
            name: w.type,
            detail: `${w.minutes} min`,
            value: `${w.kcal} kcal`,
        })),
        deleteWorkout
    );

    // goal inputs
    document.getElementById("goal-eat").value = data.goals.eat;
    document.getElementById("goal-move").value = data.goals.move;
    document.getElementById("goal-exercise").value = data.goals.exercise;
}

// --- events ---
document.getElementById("fit-prev").addEventListener("click", () => moveFitDate(-1));
document.getElementById("fit-next").addEventListener("click", () => moveFitDate(1));
document.getElementById("fit-today").addEventListener("click", () => {
    fitDate = new Date().toLocaleDateString("en-CA");
    renderFitness();
});

document.getElementById("fit-food-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addFood(
        document.getElementById("fit-food-meal").value,
        document.getElementById("fit-food-name").value.trim(),
        Number(document.getElementById("fit-food-kcal").value)
    );
    document.getElementById("fit-food-name").value = "";
    document.getElementById("fit-food-kcal").value = "";
    renderFitness();
});

document.getElementById("fit-workout-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addWorkout(
        document.getElementById("fit-workout-type").value.trim(),
        Number(document.getElementById("fit-workout-min").value),
        Number(document.getElementById("fit-workout-kcal").value)
    );
    event.target.reset();
    renderFitness();
});

// goals: save when a value changes (ignore 0 or empty so we never divide by zero)
[
    ["goal-eat", "eat"],
    ["goal-move", "move"],
    ["goal-exercise", "exercise"],
].forEach(([id, key]) => {
    document.getElementById(id).addEventListener("change", (event) => {
        const value = Number(event.target.value);
        const data = loadFitness();
        if (value > 0) data.goals[key] = value;
        saveFitness(data);
        renderFitness();
    });
});

renderFitness();