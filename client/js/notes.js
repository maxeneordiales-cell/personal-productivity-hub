const NOTES_KEY = "hub.notes";
let openNoteId = null; // which note is open in the editor

// --- storage: the only place that touches localStorage ---
function loadNotes() {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY)) || [];
    // convert old {title, body} notes to the new {text} format
    return raw.map((n) =>
        n.text !== undefined
            ? n
            : { id: n.id, text: n.title + "\n" + n.body, updatedAt: n.id }
    );
}

function saveNotes(notes) {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

// --- actions ---
function createNote() {
    const note = { id: Date.now(), text: "", updatedAt: Date.now() };
    const notes = loadNotes();
    notes.unshift(note);
    saveNotes(notes);
    return note.id;
}

function updateNoteText(id, text) {
    const notes = loadNotes().map((note) =>
        note.id === id ? { ...note, text, updatedAt: Date.now() } : note
    );
    saveNotes(notes);
}

function deleteNote(id) {
    saveNotes(loadNotes().filter((note) => note.id !== id));
}

// --- helpers ---
function noteLines(text) {
    return text.split("\n").filter((line) => line.trim() !== "");
}

function noteTitle(text) {
    return noteLines(text)[0] || "New Note";
}

function notePreview(text) {
    return noteLines(text)[1] || "No additional text";
}

// --- screens ---
function showListScreen() {
    document.getElementById("note-editor-screen").hidden = true;
    document.getElementById("notes-list-screen").hidden = false;
    renderNotes();
}

function openNote(id) {
    const note = loadNotes().find((n) => n.id === id);
    openNoteId = id;
    const textBox = document.getElementById("note-text");
    textBox.value = note.text;
    document.getElementById("notes-list-screen").hidden = true;
    document.getElementById("note-editor-screen").hidden = false;
    textBox.focus();
}

function closeNote() {
    // like iPhone Notes: an empty note is discarded when you leave it
    if (document.getElementById("note-text").value.trim() === "") {
        deleteNote(openNoteId);
    }
    openNoteId = null;
    showListScreen();
}

// --- display ---
function renderNotes() {
    const list = document.getElementById("notes-list");
    const query = document.getElementById("note-search").value.trim().toLowerCase();
    list.innerHTML = "";

    const notes = loadNotes()
        .filter((note) => note.text.toLowerCase().includes(query))
        .sort((a, b) => b.updatedAt - a.updatedAt); // most recently edited first

    notes.forEach((note) => {
        const li = document.createElement("li");
        li.className = "note-row";

        const title = document.createElement("h3");
        title.textContent = noteTitle(note.text);

        const preview = document.createElement("p");
        preview.textContent = notePreview(note.text);

        li.append(title, preview);
        li.addEventListener("click", () => openNote(note.id));
        list.append(li);
    });

    document.getElementById("notes-empty").hidden = notes.length > 0;
}

// --- events ---
document.getElementById("note-new").addEventListener("click", () => {
    openNote(createNote());
});

document.getElementById("note-back").addEventListener("click", closeNote);

document.getElementById("note-delete").addEventListener("click", () => {
    deleteNote(openNoteId);
    openNoteId = null;
    showListScreen();
});

// auto-save on every keystroke
document.getElementById("note-text").addEventListener("input", (event) => {
    updateNoteText(openNoteId, event.target.value);
});

document.getElementById("note-search").addEventListener("input", renderNotes);

renderNotes();