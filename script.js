
"use strict";

/* =====================================================
   STUDYSPHERE — COMPLETE MAIN SCRIPT
   Browser-only version | No API | No server | No billing
===================================================== */

const STORAGE_KEY = "studysphere_data_v1";
const DB_NAME = "StudySphereFiles";
const DB_STORE = "documents";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const defaultData = {
  profile: {
    name: "Student",
    username: "",
    grade: "Class 8",
    board: "CBSE",
    curriculum: "DAV prescribed books",
    bio: "",
    avatar: ""
  },
  notes: [],
  activity: [],
  tests: [],
  darkMode: false
};

let data = loadData();
let activeNoteId = null;
let currentDocuments = [];
let quizIndex = 0;
let selectedQuizAnswer = null;
let quizAnswers = [];
let toastTimer;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    return {
      ...structuredClone(defaultData),
      ...(saved || {}),
      profile: {
        ...defaultData.profile,
        ...(saved?.profile || {})
      }
    };
  } catch {
    return structuredClone(defaultData);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  updateDashboard();
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function addActivity(title, detail = "") {
  data.activity.unshift({
    id: crypto.randomUUID(),
    title,
    detail,
    date: new Date().toISOString()
  });

  data.activity = data.activity.slice(0, 30);
  saveData();
  renderActivity();
}

/* =====================================================
   NAVIGATION
===================================================== */

function navigate(page) {
  const target = document.getElementById("page-" + page);
  if (!target) return;

  $$(".page").forEach(section => {
    section.classList.remove("active");
  });

  target.classList.add("active");

  $$(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  const names = {
    dashboard: "Dashboard",
    documents: "Document Centre",
    notes: "Notes Studio",
    tutor: "AI Tutor",
    tests: "Tests & Practice",
    analytics: "Learning Analytics",
    profile: "My Profile",
    settings: "Settings"
  };

  if ($("#pageName")) {
    $("#pageName").textContent = names[page] || "Workspace";
  }

  $("#sidebar")?.classList.remove("open");

  if (page === "documents") renderDocuments();
  if (page === "notes") renderNotesList();
  if (page === "analytics") renderAnalytics();
  if (page === "profile") fillProfileForm();
  if (page === "tutor") refreshTutorDocuments();
}

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");

  if (pageButton) {
    event.preventDefault();
    navigate(pageButton.dataset.page);
  }
});

$("#menuButton")?.addEventListener("click", () => {
  $("#sidebar")?.classList.toggle("open");
});

/* =====================================================
   PROFILE
===================================================== */

function makeAvatar(name) {
  const initial = (name || "S").trim().charAt(0).toUpperCase() || "S";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">
      <rect width="100%" height="100%" fill="#dbe5ef"/>
      <text x="50%" y="54%" dominant-baseline="middle"
        text-anchor="middle" font-family="Arial" font-size="75"
        fill="#385574">${initial}</text>
    </svg>`;

  return "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(svg);
}

function profileImage() {
  return data.profile.avatar || makeAvatar(data.profile.name);
}

function updateUserDisplay() {
  const profile = data.profile;

  if ($("#welcomeName")) {
    $("#welcomeName").textContent = profile.name || "Student";
  }

  if ($("#sidebarName")) {
    $("#sidebarName").textContent = profile.name || "Student";
  }

  if ($("#sidebarGrade")) {
    $("#sidebarGrade").textContent = profile.grade || "Student";
  }

  ["#sidebarAvatar", "#topAvatar", "#profileAvatar"].forEach(selector => {
    if ($(selector)) $(selector).src = profileImage();
  });
}

function fillProfileForm() {
  const fields = {
    "#profileName": data.profile.name,
    "#profileUsername": data.profile.username,
    "#profileGrade": data.profile.grade,
    "#profileBoard": data.profile.board,
    "#profileCurriculum": data.profile.curriculum,
    "#profileBio": data.profile.bio
  };

  Object.entries(fields).forEach(([selector, value]) => {
    if ($(selector)) $(selector).value = value || "";
  });

  if ($("#profileAvatar")) {
    $("#profileAvatar").src = profileImage();
  }
}

$("#profileForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const username = $("#profileUsername")?.value.trim() || "";

  if (username && !/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    showToast("Username must be 3–24 characters using letters, numbers or _.");
    return;
  }

  data.profile.name = $("#profileName")?.value.trim() || "Student";
  data.profile.username = username;
  data.profile.grade = $("#profileGrade")?.value || "Class 8";
  data.profile.board = $("#profileBoard")?.value || "CBSE";
  data.profile.curriculum = $("#profileCurriculum")?.value.trim() || "";
  data.profile.bio = $("#profileBio")?.value.trim() || "";

  saveData();
  updateUserDisplay();

  addActivity("Profile updated", "Your learning profile was edited.");
  showToast("Profile saved!");
});

$("#avatarInput")?.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file.");
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    showToast("Please choose an image smaller than 2 MB.");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    data.profile.avatar = reader.result;
    saveData();
    updateUserDisplay();
    showToast("Profile picture updated!");
  };

  reader.readAsDataURL(file);
  event.target.value = "";
});

/* =====================================================
   DOCUMENT DATABASE
===================================================== */

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeDocument(documentData) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DB_STORE, "readwrite");

    transaction.objectStore(DB_STORE).put(documentData);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getAllDocuments() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const request = db.transaction(DB_STORE, "readonly")
      .objectStore(DB_STORE).getAll();

    request.onsuccess = () => {
      db.close();
      resolve(request.result || []);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function removeDocument(id) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DB_STORE, "readwrite");

    transaction.objectStore(DB_STORE).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

/* =====================================================
   DOCUMENT CENTRE
===================================================== */

$("#documentInput")?.addEventListener("change", async event => {
  const files = [...event.target.files];
  if (!files.length) return;

  let added = 0;

  for (const file of files) {
    if (file.size > 15 * 1024 * 1024) {
      showToast(file.name + " is larger than 15 MB.");
      continue;
    }

    try {
      await storeDocument({
        id: crypto.randomUUID(),
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        date: new Date().toISOString(),
        subject: "General",
        blob: file
      });

      added++;
    } catch (error) {
      console.error(error);
      showToast("Could not save " + file.name);
    }
  }

  event.target.value = "";

  await renderDocuments();
  await refreshTutorDocuments();

  if (added) {
    addActivity(
      added + " document(s) uploaded",
      "Added to your document library."
    );

    showToast(added + " file(s) uploaded!");
  }
});

async function renderDocuments() {
  const tbody = $("#documentTable");
  if (!tbody) return;

  try {
    currentDocuments = await getAllDocuments();
  } catch (error) {
    console.error(error);
    tbody.innerHTML = `
      <tr><td colspan="5" class="empty-state">
        Could not load documents.
      </td></tr>`;
    return;
  }

  const search = ($("#documentSearch")?.value || "").toLowerCase();
  const subject = $("#subjectFilter")?.value || "";

  const filtered = currentDocuments.filter(doc =>
    doc.name.toLowerCase().includes(search) &&
    (!subject || doc.subject === subject)
  );

  const subjects = [
    ...new Set(currentDocuments.map(doc => doc.subject || "General"))
  ];

  const subjectSelect = $("#subjectFilter");

  if (subjectSelect) {
    const oldSubject = subjectSelect.value;

    subjectSelect.innerHTML =
      `<option value="">All subjects</option>` +
      subjects.map(s =>
        `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`
      ).join("");

    subjectSelect.value = subjects.includes(oldSubject) ? oldSubject : "";
  }

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr><td colspan="5" class="empty-state">
        No matching documents found.
      </td></tr>`;

    updateDashboard();
    return;
  }

  tbody.innerHTML = filtered.map(doc => {
    const extension = doc.name.includes(".")
      ? doc.name.split(".").pop().slice(0, 4).toUpperCase()
      : "FILE";

    return `
      <tr>
        <td>
          <div class="file-name">
            <span class="file-type">${escapeHTML(extension)}</span>
            ${escapeHTML(doc.name)}
          </div>
        </td>

        <td>
          <select class="select-input doc-subject"
            data-id="${doc.id}">
            ${[
              "General", "Mathematics", "Science",
              "Social Science", "English", "Hindi", "Computer"
            ].map(s =>
              `<option ${doc.subject === s ? "selected" : ""}>${s}</option>`
            ).join("")}
          </select>
        </td>

        <td>${formatDate(doc.date)}</td>
        <td>${formatSize(doc.size)}</td>

        <td>
          <div class="table-actions">
            <button data-download="${doc.id}">Download</button>
            <button data-delete-doc="${doc.id}">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join("");

  updateDashboard();
}

$("#documentSearch")?.addEventListener("input", renderDocuments);
$("#subjectFilter")?.addEventListener("change", renderDocuments);

$("#documentTable")?.addEventListener("change", async event => {
  if (!event.target.matches(".doc-subject")) return;

  const doc = currentDocuments.find(
    item => item.id === event.target.dataset.id
  );

  if (!doc) return;

  doc.subject = event.target.value;

  await storeDocument(doc);
  await refreshTutorDocuments();

  showToast("Document subject updated.");
});

$("#documentTable")?.addEventListener("click", async event => {
  const downloadId = event.target.dataset.download;
  const deleteId = event.target.dataset.deleteDoc;

  if (downloadId) {
    const doc = currentDocuments.find(item => item.id === downloadId);
    if (!doc) return;

    const url = URL.createObjectURL(doc.blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = doc.name;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (deleteId) {
    if (!confirm("Delete this document?")) return;

    await removeDocument(deleteId);
    await renderDocuments();
    await refreshTutorDocuments();

    addActivity("Document deleted", "A file was removed from your library.");
    showToast("Document deleted.");
  }
});

/* =====================================================
   NOTES STUDIO
===================================================== */

function renderNotesList() {
  const list = $("#notesList");
  if (!list) return;

  if (!data.notes.length) {
    list.innerHTML = `<p class="empty-state">No notes yet. Create your first one.</p>`;
    return;
  }

  list.innerHTML = data.notes.map(note => `
    <button class="note-list-item ${note.id === activeNoteId ? "active" : ""}"
      data-note-id="${note.id}">
      <strong>${escapeHTML(note.title || "Untitled note")}</strong>
      <small>${escapeHTML(note.subject || "General")} · ${formatDate(note.updatedAt)}</small>
    </button>
  `).join("");
}

function clearNoteEditor() {
  activeNoteId = null;

  if ($("#noteTitle")) $("#noteTitle").value = "";
  if ($("#noteContent")) $("#noteContent").innerHTML = "";
  if ($("#noteSubject")) $("#noteSubject").value = "General";
  if ($("#noteStatus")) $("#noteStatus").textContent = "New note";

  renderNotesList();
}

function openNote(id) {
  const note = data.notes.find(item => item.id === id);
  if (!note) return;

  activeNoteId = id;

  $("#noteTitle").value = note.title;
  $("#noteContent").innerHTML = note.content;
  $("#noteSubject").value = note.subject || "General";
  $("#noteStatus").textContent = "Last saved " + formatDate(note.updatedAt);

  renderNotesList();
}

$("#newNoteButton")?.addEventListener("click", clearNoteEditor);

$("#notesList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-note-id]");
  if (button) openNote(button.dataset.noteId);
});

$("#saveNoteButton")?.addEventListener("click", () => {
  const title = $("#noteTitle").value.trim() || "Untitled note";
  const content = $("#noteContent").innerHTML;
  const subject = $("#noteSubject").value;
  const now = new Date().toISOString();

  if (activeNoteId) {
    const note = data.notes.find(item => item.id === activeNoteId);

    if (note) {
      Object.assign(note, {
        title, content, subject, updatedAt: now
      });
    }
  } else {
    activeNoteId = crypto.randomUUID();

    data.notes.unshift({
      id: activeNoteId,
      title,
      content,
      subject,
      createdAt: now,
      updatedAt: now
    });
  }

  saveData();
  renderNotesList();

  $("#noteStatus").textContent = "Saved just now";

  addActivity("Note saved", title);
  showToast("Note saved!");
});

$("#deleteNoteButton")?.addEventListener("click", () => {
  if (!activeNoteId) {
    clearNoteEditor();
    return;
  }

  if (!confirm("Delete this note?")) return;

  data.notes = data.notes.filter(note => note.id !== activeNoteId);

  saveData();
  clearNoteEditor();

  showToast("Note deleted.");
});

$$(".editor-toolbar [data-command]").forEach(button => {
  button.addEventListener("click", () => {
    $("#noteContent")?.focus();

    document.execCommand(
      button.dataset.command,
      false,
      null
    );
  });
});

/* =====================================================
   AI TUTOR — BROWSER DOCUMENT ASSISTANT
===================================================== */

let tutorDocumentText = "";
let tutorDocumentName = "";

function addChatMessage(message, sender) {
  const bubble = document.createElement("div");

  bubble.className = "chat-bubble " + sender;
  bubble.textContent = message;

  $("#chatMessages")?.appendChild(bubble);

  if ($("#chatMessages")) {
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
  }

  return bubble;
}

function createTutorTools() {
  const form = $("#chatForm");

  if (!form || $("#tutorDocumentTools")) return;

  const panel = document.createElement("section");

  panel.id = "tutorDocumentTools";

  panel.style.cssText = `
    background:var(--card-bg,#fff);
    border:1px solid var(--border,#ddd);
    border-radius:12px;
    padding:16px;
    margin-bottom:16px;
  `;

  panel.innerHTML = `
    <h3 style="margin:0 0 12px">Document Study Tools</h3>

    <label for="tutorDocumentSelect">
      Choose an uploaded document
    </label>

    <select id="tutorDocumentSelect"
      style="width:100%;padding:10px;margin:8px 0 14px;border-radius:8px">
      <option value="">Choose a document...</option>
    </select>

    <div style="
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
      gap:8px;
    ">
      <button type="button" data-tutor-action="explain">
        Explain thoroughly
      </button>

      <button type="button" data-tutor-action="summary">
        Summarise document
      </button>

      <button type="button" data-tutor-action="points">
        Important points
      </button>

      <button type="button" data-tutor-action="words">
        Difficult words
      </button>

      <button type="button" data-tutor-action="notes">
        Revision notes
      </button>

      <button type="button" data-tutor-action="questions">
        Questions & answers
      </button>

      <button type="button" data-tutor-action="test">
        Test me
      </button>
    </div>

    <p id="tutorDocumentStatus"
      style="font-size:13px;margin-top:12px;color:var(--muted,#777)">
      Select a document to begin.
    </p>
  `;

  form.parentNode.insertBefore(panel, form);

  panel.addEventListener("click", event => {
    const button = event.target.closest("[data-tutor-action]");
    if (!button) return;

    runDocumentAction(button.dataset.tutorAction);
  });

  $("#tutorDocumentSelect").addEventListener(
    "change",
    loadTutorDocument
  );

  refreshTutorDocuments();
}

async function refreshTutorDocuments() {
  const select = $("#tutorDocumentSelect");
  if (!select) return;

  try {
    const docs = await getAllDocuments();
    const previous = select.value;

    select.innerHTML = `<option value="">Choose a document...</option>`;

    docs.forEach(doc => {
      const option = document.createElement("option");

      option.value = doc.id;
      option.textContent = doc.name;

      select.appendChild(option);
    });

    if (docs.some(doc => doc.id === previous)) {
      select.value = previous;
    }

    if ($("#tutorDocumentStatus")) {
      $("#tutorDocumentStatus").textContent = docs.length
        ? `${docs.length} document(s) available.`
        : "Upload a document in Document Centre first.";
    }
  } catch (error) {
    console.error(error);
    $("#tutorDocumentStatus").textContent =
      "Could not load your documents.";
  }
}

async function loadTutorDocument() {
  const id = $("#tutorDocumentSelect")?.value;

  tutorDocumentText = "";
  tutorDocumentName = "";

  if (!id) {
    $("#tutorDocumentStatus").textContent =
      "Choose a document to begin.";
    return;
  }

  try {
    const docs = await getAllDocuments();
    const doc = docs.find(item => item.id === id);

    if (!doc) throw new Error("Document not found.");

    tutorDocumentName = doc.name;

    const extension = doc.name.split(".").pop().toLowerCase();

    const supported = [
      "txt", "md", "csv", "json", "html", "htm"
    ];

    if (!supported.includes(extension)) {
      throw new Error(
        "This format is not supported yet. Try a TXT or MD document."
      );
    }

    tutorDocumentText = await doc.blob.text();

    if (!tutorDocumentText.trim()) {
      throw new Error("This document appears to be empty.");
    }

    $("#tutorDocumentStatus").textContent =
      "Loaded successfully: " + doc.name;

    addChatMessage(
      "Document loaded: " + doc.name +
      "\nChoose one of the study tools above.",
      "assistant"
    );

  } catch (error) {
    $("#tutorDocumentStatus").textContent = error.message;
  }
}

function getTutorParagraphs() {
  return tutorDocumentText
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .split(/\n+/)
    .map(text => text.trim())
    .filter(text => text.length > 15);
}

function getTutorSentences() {
  return tutorDocumentText
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
}

function generateDocumentResponse(action) {
  const paragraphs = getTutorParagraphs();
  const sentences = getTutorSentences();

  if (!paragraphs.length) {
    return "I couldn't find readable text in this document.";
  }

  switch (action) {

    case "explain":
      return (
        "DOCUMENT BREAKDOWN\n" +
        "Document: " + tutorDocumentName +
        "\n\n" +
        paragraphs.map((paragraph, index) =>
          "SECTION " + (index + 1) + "\n\n" +
          paragraph
        ).join("\n\n") +
        "\n\nThese are the original document sections, organised for reading. " +
        "A genuine AI explanation in simpler language requires an AI model."
      );

    case "summary":
      return (
        "DOCUMENT SUMMARY\n\n" +
        paragraphs.slice(0, 10).join("\n\n") +
        (paragraphs.length > 10
          ? "\n\nThe document contains more sections."
          : "")
      );

    case "points":
      return (
        "IMPORTANT POINTS\n\n" +
        sentences.slice(0, 20).map((sentence, index) =>
          (index + 1) + ". " + sentence.trim()
        ).join("\n\n")
      );

    case "words": {
      const words = [
        ...new Set(
          tutorDocumentText.match(/\b[a-zA-Z]{9,}\b/g) || []
        )
      ];

      return (
        "POTENTIALLY DIFFICULT WORDS\n\n" +
        (words.length
          ? words.slice(0, 30).join("\n")
          : "No long words were found.") +
        "\n\nThese words were selected by length, not by verified difficulty. Definitions are not automatically available."
      );
    }

    case "notes":
      return (
        "REVISION NOTES\n\n" +
        paragraphs.map((paragraph, index) =>
          "TOPIC " + (index + 1) + "\n" + paragraph
        ).join("\n\n")
      );

    case "questions":
      return (
        "PRACTICE QUESTIONS\n\n" +
        sentences.slice(0, 10).map((sentence, index) =>
          "Q" + (index + 1) +
          ". Explain this statement in your own words:\n" +
          sentence.trim()
        ).join("\n\n") +
        "\n\nUse your document to prepare your answers."
      );

    case "test":
      return (
        "YOUR DOCUMENT PRACTICE TEST\n\n" +
        sentences.slice(0, 5).map((sentence, index) =>
          "Question " + (index + 1) + ":\n" +
          "Explain this idea without looking at your document:\n" +
          sentence.trim()
        ).join("\n\n") +
        "\n\nWrite your answers in your notebook and compare them with the document."
      );

    default:
      return "Please choose a study tool.";
  }
}

function runDocumentAction(action) {
  if (!tutorDocumentText) {
    addChatMessage(
      "Please select a supported text document first.",
      "assistant"
    );
    return;
  }

  const labels = {
    explain: "Explain thoroughly",
    summary: "Summarise document",
    points: "Important points",
    words: "Difficult words",
    notes: "Revision notes",
    questions: "Questions and answers",
    test: "Test me"
  };

  addChatMessage(labels[action] || action, "user");

  addChatMessage(
    generateDocumentResponse(action),
    "assistant"
  );
}

function answerFromDocument(question) {
  const sentences = getTutorSentences();

  const keywords = question.toLowerCase()
    .split(/\W+/)
    .filter(word => word.length > 3);

  const matches = sentences.filter(sentence => {
    const text = sentence.toLowerCase();

    return keywords.some(word => text.includes(word));
  });

  if (!matches.length) {
    return (
      "I couldn't find a matching passage in your selected document.\n\n" +
      "Try using words that appear in the document."
    );
  }

  return (
    "MATCHING DOCUMENT PASSAGES\n\n" +
    matches.slice(0, 5).join("\n\n") +
    "\n\nThese are matching passages, not independently generated explanations."
  );
}

$("#chatForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#chatInput");
  const message = input.value.trim();

  if (!message) return;

  addChatMessage(message, "user");
  input.value = "";

  let response;

  if (tutorDocumentText) {
    response = answerFromDocument(message);
  } else {
    response =
      "Please upload and select a supported text document first. " +
      "I can then search its contents for relevant passages.\n\n" +
      "This browser-only version does not have a generative AI model connected.";
  }

  addChatMessage(response, "assistant");
});

$("#clearChatButton")?.addEventListener("click", () => {
  if ($("#chatMessages")) {
    $("#chatMessages").innerHTML = "";
  }

  addChatMessage(
    "Chat cleared. What would you like to study?",
    "assistant"
  );
});

createTutorTools();

/* =====================================================
   QUIZZES
===================================================== */

const quizQuestions = [
  {
    question: "What is the value of 2⁵?",
    options: ["10", "16", "32", "64"],
    answer: 2,
    explanation: "2⁵ = 2 × 2 × 2 × 2 × 2 = 32."
  },
  {
    question: "Which gas do plants absorb during photosynthesis?",
    options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Hydrogen"],
    answer: 1,
    explanation: "Plants use carbon dioxide and water to make food."
  },
  {
    question: "What is the smallest prime number?",
    options: ["0", "1", "2", "3"],
    answer: 2,
    explanation: "2 is the smallest prime number."
  },
  {
    question: "Which part of a cell controls most cell activities?",
    options: ["Nucleus", "Cell wall", "Cytoplasm", "Vacuole"],
    answer: 0,
    explanation: "The nucleus contains genetic material and controls many cell activities."
  },
  {
    question: "What is the sum of the interior angles of a triangle?",
    options: ["90°", "180°", "270°", "360°"],
    answer: 1,
    explanation: "The interior angles of a triangle add up to 180°."
  }
];

function renderQuiz() {
  const area = $("#quizArea");
  if (!area) return;

  const question = quizQuestions[quizIndex];

  $("#quizProgress").textContent =
    `Question ${quizIndex + 1} of ${quizQuestions.length}`;

  area.innerHTML = `
    <h2 class="quiz-question">${escapeHTML(question.question)}</h2>

    <div class="quiz-options">
      ${question.options.map((option, index) => `
        <button class="quiz-option ${
          selectedQuizAnswer === index ? "selected" : ""
        }"
          data-answer="${index}"
          ${selectedQuizAnswer !== null ? "disabled" : ""}>
          ${String.fromCharCode(65 + index)}. ${escapeHTML(option)}
        </button>
      `).join("")}
    </div>

    <div id="quizFeedback" class="quiz-feedback"></div>
  `;

  if (selectedQuizAnswer !== null) showQuizFeedback();

  $("#nextQuestionButton").textContent =
    quizIndex === quizQuestions.length - 1
      ? "Finish quiz"
      : "Next question →";

  $("#nextQuestionButton").disabled = selectedQuizAnswer === null;
}

function showQuizFeedback() {
  const question = quizQuestions[quizIndex];
  const correct = selectedQuizAnswer === question.answer;

  $$(".quiz-option").forEach(button => {
    const index = Number(button.dataset.answer);

    if (index === question.answer) {
      button.classList.add("correct");
    }

    if (index === selectedQuizAnswer && !correct) {
      button.classList.add("incorrect");
    }
  });

  if ($("#quizFeedback")) {
    $("#quizFeedback").textContent =
      (correct ? "Correct! " : "Not quite. ") +
      question.explanation;
  }
}

$("#quizArea")?.addEventListener("click", event => {
  const button = event.target.closest("[data-answer]");

  if (!button || selectedQuizAnswer !== null) return;

  selectedQuizAnswer = Number(button.dataset.answer);
  quizAnswers[quizIndex] = selectedQuizAnswer;

  showQuizFeedback();

  $("#nextQuestionButton").disabled = false;
});

function restartQuiz() {
  quizIndex = 0;
  selectedQuizAnswer = null;
  quizAnswers = [];

  renderQuiz();
}

$("#restartQuizButton")?.addEventListener("click", restartQuiz);

$("#nextQuestionButton")?.addEventListener("click", () => {
  if (selectedQuizAnswer === null) return;

  if (quizIndex < quizQuestions.length - 1) {
    quizIndex++;
    selectedQuizAnswer = null;
    renderQuiz();
    return;
  }

  const score = quizAnswers.reduce((total, answer, index) =>
    total + (answer === quizQuestions[index].answer ? 1 : 0), 0
  );

  data.tests.unshift({
    id: crypto.randomUUID(),
    score,
    total: quizQuestions.length,
    date: new Date().toISOString()
  });

  saveData();

  addActivity(
    "Practice quiz completed",
    `Score: ${score}/${quizQuestions.length}`
  );

  $("#quizArea").innerHTML = `
    <div class="quiz-result">
      <p class="eyebrow">QUIZ COMPLETED</p>
      <h2 class="quiz-question">
        You scored ${score} out of ${quizQuestions.length}.
      </h2>
      <p class="muted">
        ${score === 5
          ? "Excellent work!"
          : "Keep practising. Every attempt helps you learn."}
      </p>
    </div>`;

  $("#quizProgress").textContent = "Completed";
  $("#nextQuestionButton").disabled = true;
  $("#quizBestScore").textContent = `${score}/${quizQuestions.length}`;

  updateDashboard();
});

function updateBestScore() {
  if (!$("#quizBestScore")) return;

  if (!data.tests.length) {
    $("#quizBestScore").textContent = "No tests yet";
    return;
  }

  const best = Math.max(
    ...data.tests.map(test => test.score / test.total)
  );

  $("#quizBestScore").textContent =
    `${Math.round(best * 100)}% best score`;
}

/* =====================================================
   DASHBOARD & ANALYTICS
===================================================== */

async function updateDashboard() {
  let docs = 0;

  try {
    docs = (await getAllDocuments()).length;
  } catch (error) {
    console.warn("Could not count documents", error);
  }

  if ($("#statDocuments")) $("#statDocuments").textContent = docs;
  if ($("#statNotes")) $("#statNotes").textContent = data.notes.length;
  if ($("#statTests")) $("#statTests").textContent = data.tests.length;

  const sessions = data.activity.filter(item =>
    item.title.toLowerCase().includes("quiz") ||
    item.title.toLowerCase().includes("note") ||
    item.title.toLowerCase().includes("document")
  ).length;

  if ($("#statSessions")) $("#statSessions").textContent = sessions;

  if ($("#analyticsDocuments")) $("#analyticsDocuments").textContent = docs;
  if ($("#analyticsNotes")) $("#analyticsNotes").textContent = data.notes.length;
  if ($("#analyticsTests")) $("#analyticsTests").textContent = data.tests.length;

  const best = data.tests.length
    ? Math.max(...data.tests.map(test => test.score / test.total))
    : null;

  if ($("#analyticsBest")) {
    $("#analyticsBest").textContent =
      best === null ? "—" : Math.round(best * 100) + "%";
  }

  updateBestScore();
}

function renderActivity() {
  const html = data.activity.slice(0, 7).map(item => `
    <div class="activity-item">
      <span class="activity-dot"></span>
      <div>
        <strong>${escapeHTML(item.title)}</strong>
        <small>
          ${escapeHTML(item.detail || "")} · ${formatDate(item.date)}
        </small>
      </div>
    </div>
  `).join("");

  const empty = `
    <p class="empty-state">
      Your activity will appear here as you use StudySphere.
    </p>`;

  if ($("#recentActivity")) {
    $("#recentActivity").innerHTML = html || empty;
  }

  if ($("#analyticsActivity")) {
    $("#analyticsActivity").innerHTML = html || empty;
  }
}

function renderAnalytics() {
  updateDashboard();
  renderActivity();
}

/* =====================================================
   SETTINGS
===================================================== */

function applyTheme() {
  document.body.classList.toggle("dark", Boolean(data.darkMode));

  if ($("#darkModeToggle")) {
    $("#darkModeToggle").checked = Boolean(data.darkMode);
  }
}

$("#darkModeToggle")?.addEventListener("change", event => {
  data.darkMode = event.target.checked;

  saveData();
  applyTheme();
});

$("#exportDataButton")?.addEventListener("click", () => {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "studysphere-data.json";
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showToast("Your StudySphere data was exported.");
});

$("#resetDataButton")?.addEventListener("click", async () => {
  const confirmed = confirm(
    "This will permanently delete your StudySphere profile, notes, activity and uploaded documents from this browser. Continue?"
  );

  if (!confirmed) return;

  localStorage.removeItem(STORAGE_KEY);

  try {
    const db = await openDatabase();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction(DB_STORE, "readwrite");

      transaction.objectStore(DB_STORE).clear();

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    db.close();

  } catch (error) {
    console.error(error);
  }

  data = structuredClone(defaultData);

  activeNoteId = null;
  tutorDocumentText = "";
  tutorDocumentName = "";

  updateUserDisplay();
  fillProfileForm();
  renderNotesList();
  renderDocuments();
  refreshTutorDocuments();
  renderActivity();
  updateDashboard();
  applyTheme();
  clearNoteEditor();

  showToast("StudySphere data reset.");
  navigate("dashboard");
});

/* =====================================================
   INITIAL STARTUP
===================================================== */

if ($("#todayLabel")) {
  $("#todayLabel").textContent =
    new Date().toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short"
    });
}

updateUserDisplay();
fillProfileForm();
applyTheme();
renderNotesList();
renderDocuments();
renderActivity();
updateDashboard();
renderQuiz();
refreshTutorDocuments();
navigate("dashboard");

console.log("StudySphere loaded successfully.");
