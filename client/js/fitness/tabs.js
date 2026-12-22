function showFitTab(name) {
    document.getElementById("fit-workouts").hidden = name !== "workouts";
    document.getElementById("fit-calories").hidden = name !== "calories";

    document.querySelectorAll("#fit-tabs button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === name);
    });
}

document.querySelectorAll("#fit-tabs button").forEach((btn) => {
    btn.addEventListener("click", () => showFitTab(btn.dataset.tab));
});