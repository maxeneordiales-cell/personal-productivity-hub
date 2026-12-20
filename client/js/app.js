////////// Footer
function updateFooter() {
    // get date and hour
    const now = new Date();
    const hour = now.getHours();

    // choose greeting based on hour
    let greeting;
    if (hour < 10) {
        greeting = "Good morning";
    } else if (hour < 15) {
        greeting = "Good afternoon";
    } else {
        greeting = "Good evening";
    }

    // get date text
    const dateText = now.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
    });

    // combine into one message
    const message = `${greeting}, Maxene. Today is ${dateText}.`;

    // find footer and update content
    const footer = document.getElementById("footer-message");
    footer.textContent = message;
}

updateFooter();

////////// View Switching
function showView() {
    const name = location.hash.slice(1) || "home";
    document.querySelectorAll(".view").forEach((view) => {
        view.hidden = view.id !== name;
    });
}

window.addEventListener("hashchange", showView);
showView();