const data = window.QUESTIONS;
const ids = ["vacuole", "mitochondrion", "ribosome", "er"];
const names = {
  vacuole: "Vacuole",
  mitochondrion: "Mitochondrion",
  ribosome: "Ribosome",
  er: "Endoplasmic Reticulum"
};
const positions = {
  vacuole: [72.22, 63.82],
  mitochondrion: [28.89, 37.50],
  ribosome: [72.22, 37.50],
  er: [28.89, 63.82]
};
const counts = Object.fromEntries(ids.map(id => [id, 0]));
const panel = document.getElementById("panel");
let active = "";
let mode = "cell";
let remaining = 90;
let timer = null;
let lastBeep = -1;

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function play(id, volume = .45) {
  const audio = document.getElementById(id);
  if (!audio) return;
  audio.volume = volume;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function startAmbient() {
  const audio = document.getElementById("ambient");
  if (audio.paused) {
    audio.volume = .12;
    audio.play().catch(() => {});
  }
}

function percent() {
  return ids.filter(id => counts[id] === 2).length * 25;
}

function allComplete() {
  return ids.every(id => counts[id] === 2);
}

function renderStatus(animate = false) {
  const value = percent();
  document.getElementById("percent").textContent = value + "%";
  document.getElementById("readiness-text").textContent =
    value === 100 ? "CELL READY · START DIVISION" : "CELL READINESS · " + value + "%";
  const fill = document.getElementById("fill");
  fill.style.width = value + "%";
  if (animate) {
    fill.classList.remove("flash");
    void fill.offsetWidth;
    fill.classList.add("flash");
    setTimeout(() => fill.classList.remove("flash"), 850);
  }
  document.getElementById("segments").innerHTML = ids.map(id => {
    const count = counts[id];
    const state = count === 2 ? "✓" : count + "/2";
    const kind = count === 2 ? "done" : count === 1 ? "half" : "";
    return '<div class="segment ' + kind + '">' + escapeText(names[id].toUpperCase()) +
      " · " + state + "</div>";
  }).join("");
  renderHotspots();
}

function renderHotspots() {
  document.getElementById("hotspots").innerHTML = ids.map(id => {
    const [x, y] = positions[id];
    const done = counts[id] === 2;
    return '<button class="hotspot ' + (done ? "done" : "") +
      (active === id ? " selected" : "") + '" style="left:' + x + '%;top:' + y +
      '%" data-id="' + id + '" aria-label="' + escapeText(names[id]) +
      '"><span>' + escapeText(names[id].toUpperCase()) +
      (counts[id] ? " " + (done ? "✓" : counts[id] + "/2") : "") +
      "</span></button>";
  }).join("");
  document.querySelectorAll(".hotspot").forEach(button => {
    button.addEventListener("click", () => chooseOrganelle(button.dataset.id));
  });
}

function chooseOrganelle(id) {
  if (mode !== "cell" || counts[id] === 2) return;
  startAmbient();
  play("select", .36);
  active = id;
  renderHotspots();
  showQuestion();
}

function stopTimer() {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

function showQuestion() {
  stopTimer();
  mode = "question";
  remaining = 90;
  lastBeep = -1;
  const index = counts[active];
  const question = data[active].questions[index];
  panel.innerHTML = '<h2>' + escapeText(names[active]).toUpperCase() + '</h2>' +
    '<div class="eyebrow">QUESTION ' + (index + 1) + ' OF 2</div>' +
    '<div id="timer" class="timer">TIME LEFT 01:30</div>' +
    '<p class="prompt">' + escapeText(question.prompt) + '</p>' +
    question.options.map((option, i) =>
      '<button class="choice" data-choice="' + i + '">' + escapeText(option) + '</button>'
    ).join("") +
    '<button id="back" class="action">CANCEL — BACK TO CELL</button>';
  panel.querySelectorAll(".choice").forEach(button =>
    button.addEventListener("click", () => submit(Number(button.dataset.choice)))
  );
  document.getElementById("back").addEventListener("click", backToCell);
  const deadline = Date.now() + 90000;
  timer = setInterval(() => {
    if (mode !== "question") return;
    remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const label = document.getElementById("timer");
    if (label) {
      label.textContent = "TIME LEFT " +
        String(Math.floor(remaining / 60)).padStart(2, "0") + ":" +
        String(remaining % 60).padStart(2, "0");
      label.classList.toggle("warning", remaining <= 10);
    }
    if (remaining <= 10 && remaining > 0 && remaining % 2 === 0 && remaining !== lastBeep) {
      play("timer-sound", .19);
      lastBeep = remaining;
    }
    if (remaining === 0) feedback(false, true);
  }, 100);
}

function submit(choice) {
  if (mode !== "question") return;
  const question = data[active].questions[counts[active]];
  feedback(choice === question.answer, false);
}

function feedback(correct, timedOut) {
  if (mode !== "question") return;
  stopTimer();
  mode = "feedback";
  const question = data[active].questions[counts[active]];
  if (correct) {
    counts[active] += 1;
    const complete = counts[active] === 2;
    play(complete ? "progress-sound" : "correct", complete ? .42 : .28);
    const ring = document.getElementById("celebration");
    ring.style.left = positions[active][0] + "%";
    ring.style.top = positions[active][1] + "%";
    ring.classList.remove("play");
    void ring.offsetWidth;
    ring.classList.add("play");
    renderStatus(complete);
  } else {
    play("incorrect", .25);
  }
  panel.innerHTML = '<h2>' + escapeText(names[active]).toUpperCase() + '</h2>' +
    '<p class="feedback ' + (correct ? "good" : "bad") + '">' +
    (correct ? (counts[active] === 2 ? "ORGANELLE COMPLETE!" : "CORRECT! +1 ORGANELLE POINT") :
      (timedOut ? "TIME'S UP" : "NOT QUITE")) + '</p>' +
    (correct ? "" : '<p class="answer">Correct answer: ' +
      escapeText(question.options[question.answer]) + '</p>') +
    '<p class="muted">' + escapeText(question.explanation) + '</p>' +
    (correct
      ? '<button id="next" class="action">' +
        (allComplete() ? "FINISH CELL DIVISION" : "CONTINUE") + '</button>'
      : '<button id="retry" class="action">TRY AGAIN</button>' +
        '<button id="back" class="action">BACK TO CELL</button>');
  if (correct) {
    document.getElementById("next").addEventListener("click",
      allComplete() ? showFinal : continueAfterAnswer);
  } else {
    document.getElementById("retry").addEventListener("click", showQuestion);
    document.getElementById("back").addEventListener("click", backToCell);
  }
}

function continueAfterAnswer() {
  if (counts[active] < 2) showQuestion();
  else backToCell();
}

function backToCell() {
  stopTimer();
  mode = "cell";
  active = "";
  renderHotspots();
  showIdle();
}

function showIdle() {
  panel.innerHTML = '<h2>PICK AN ORGANELLE</h2>' +
    '<p class="muted">Select one of the labelled structures inside the cell. Each organelle has two questions.</p>' +
    ids.map(id => '<p class="eyebrow">' + escapeText(names[id]).toUpperCase() + " · " +
      (counts[id] === 2 ? "COMPLETE" : counts[id] + " / 2 CORRECT") + "</p>").join("") +
    '<p class="muted">A wrong answer shows the correct answer and a short explanation. Your progress is kept.</p>';
}

function showFinal() {
  stopTimer();
  mode = "final";
  panel.innerHTML = '<h2>CELL DIVISION COMPLETE</h2>' +
    '<p class="muted">Watch mitosis and cytokinesis form two daughter cells.</p>' +
    '<div class="division"><div class="daughter"></div><div class="daughter"></div></div>' +
    '<button id="restart" class="action">PLAY AGAIN</button>';
  document.getElementById("restart").addEventListener("click", () => {
    ids.forEach(id => counts[id] = 0);
    active = "";
    mode = "cell";
    renderStatus();
    showIdle();
  });
}

renderStatus();
showIdle();
