DECEMBER 20

Project: Personal Productivity Hub (GitHub repo: personal-hub)
Goal: full-stack personal hub with notes, reminders, tasks/planner,
calendar, fitness/calorie tracker, and an academic reviewer
(NotebookLM-style). I may add more features later, so it should be
easy to extend (each feature is a module: DB table + API routes + UI page).

Me: beginner. I want to write the code myself, with you guiding me
step by step (explanations, hints, code reviews, not full solutions).

Stack plan: HTML/CSS/vanilla JS frontend, then Node + Express + SQLite
backend (Python/Flask is an alternative I may consider before Phase 2).

Done:
- Tools installed, repo created and cloned
- client/index.html: header, nav (Home, Notes, Reminders, Tasks,
  Calendar, Fitness, Reviewer), main, footer
- client/js/app.js: updateFooter() shows a time-based greeting + date

Next: Step 3, CSS for nav bar and layout (style.css is empty).
Then: Notes module with localStorage, then the Express backend.

////////////////////////////////////////////////////////////
PALETTE COLORS:

:root {
  /* Backgrounds */
  --bg-primary: #FFFCFD;
  --bg-secondary: #F5E6E8;

  /* Pastel Dream colors */
  --pastel-pink: #FADADD;
  --pastel-blue: #CDE7F0;
  --pastel-yellow: #FFF1B8;
  --pastel-purple: #DCD0FF;
  --pastel-green: #CDE8D5;

  /* Text */
  --text-primary: #454052;
  --text-secondary: #898394;

  /* UI */
  --border: #EEE8F0;
  --card-bg: #FFFFFF;
}
