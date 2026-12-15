import { getQuizHistory } from "./storage.js";

const cardElements = {
  card: document.querySelector("#flashcard"),
  question: document.querySelector(".card-question"),
  answer: document.querySelector(".card-answer"),
  position: document.querySelector("#card-position"),
  previous: document.querySelector("#previous"),
  next: document.querySelector("#next"),
  know: document.querySelector("#know-it"),
  learning: document.querySelector("#still-learning"),
  filter: document.querySelector("#chapter-filter")
};

const progressElements = {
  bar: document.querySelector("#task-progress"),
  count: document.querySelector("#progress-count"),
  known: document.querySelector("#known-count"),
  learning: document.querySelector("#learning-count")
};

let cards = [];
let deck = [];
let currentIndex = 0;

async function loadCards() {
  try {
    const response = await fetch("./mpepCards.json");
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const data = await response.json();
    const saved = JSON.parse(localStorage.getItem("patentPrepProgress")) || {};
    cards = data.map((card) => ({
      ...card,
      known: Boolean(saved[card.id])
    }));

    updateBestQuizScore();
    buildChapterFilter();
    filterByChapter();
  } catch (error) {
    console.error(error);
    cardElements.question.textContent = "Unable to load study cards.";
  }
}

function buildChapterFilter() {
  const chapters = [...new Set(cards.map((card) => card.mpep_chapter))];
  cardElements.filter.innerHTML = '<option value="all">All chapters and topics</option>';

  chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter;
    option.textContent = chapter;
    cardElements.filter.appendChild(option);
  });
}

function renderDeck() {
  if (deck.length === 0) {
    cardElements.question.textContent = "No cards match this chapter or topic.";
    cardElements.answer.textContent = "";
    cardElements.position.textContent = "Card 0 of 0";
    return;
  }

  const card = deck[currentIndex];
  cardElements.card.classList.remove("flipped");
  cardElements.question.textContent = card.front;
  cardElements.answer.textContent = card.back;
  cardElements.position.textContent = `Card ${currentIndex + 1} of ${deck.length}`;

  const status = card.known ? "Know It" : "Still Learning";
  cardElements.learning.setAttribute("aria-pressed", String(!card.known));
  cardElements.know.setAttribute("aria-pressed", String(card.known));
  cardElements.card.setAttribute("aria-label", `${card.mpep_chapter}. ${status}. Press Enter or Space to flip.`);
  cardElements.card.setAttribute("aria-pressed", "false");
}

function flipCard() {
  cardElements.card.classList.toggle("flipped");
  cardElements.card.setAttribute("aria-pressed", String(cardElements.card.classList.contains("flipped")));
}

function filterByChapter() {
  const chapter = cardElements.filter.value;
  deck = chapter === "all"
    ? [...cards]
    : cards.filter((card) => card.mpep_chapter === chapter);
  currentIndex = 0;
  renderDeck();
  updateStats();
}

function markCard(known) {
  if (deck.length === 0) return;

  deck[currentIndex].known = known;
  saveProgress();
  updateStats();
  renderDeck();
}

function saveProgress() {
  const progress = cards.reduce((saved, card) => {
    saved[card.id] = card.known;
    return saved;
  }, {});
  localStorage.setItem("patentPrepProgress", JSON.stringify(progress));
}

function updateStats() {
  const knownCount = cards.reduce((count, card) => count + (card.known ? 1 : 0), 0);
  const learningCount = cards.length - knownCount;
  const percent = cards.length ? Math.round((knownCount / cards.length) * 100) : 0;

  progressElements.bar.value = percent;
  progressElements.bar.textContent = `${percent}%`;
  progressElements.count.textContent = `${knownCount} known of ${cards.length} cards`;
  progressElements.known.textContent = knownCount;
  progressElements.learning.textContent = learningCount;
}

function updateBestQuizScore(history = getQuizHistory()) {
  const best = history.reduce((highest, result) => Math.max(highest, result.score), 0);
  document.querySelector("#best-quiz-score").textContent = `${best} / 10`;
}

function moveCard(direction) {
  if (deck.length === 0) return;
  currentIndex = (currentIndex + direction + deck.length) % deck.length;
  renderDeck();
}

cardElements.card.addEventListener("click", flipCard);
cardElements.card.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    flipCard();
  }
});
cardElements.previous.addEventListener("click", () => moveCard(-1));
cardElements.next.addEventListener("click", () => moveCard(1));
cardElements.know.addEventListener("click", () => markCard(true));
cardElements.learning.addEventListener("click", () => markCard(false));
cardElements.filter.addEventListener("change", filterByChapter);

loadCards();
