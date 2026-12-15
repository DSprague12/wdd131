import { getQuizHistory, recordQuizResult } from "./storage.js";

const quizElements = {
  time: document.querySelector("#quiz-time"),
  progress: document.querySelector("#quiz-progress"),
  score: document.querySelector("#quiz-score"),
  chapter: document.querySelector("#quiz-chapter"),
  question: document.querySelector("#quiz-question"),
  options: document.querySelector("#answer-options"),
  feedback: document.querySelector("#quiz-feedback"),
  panelScore: document.querySelector("#quiz-panel-score"),
  panelBest: document.querySelector("#quiz-panel-best"),
  progressBar: document.querySelector("#quiz-progress-bar"),
  panelProgress: document.querySelector("#quiz-panel-progress")
};

let cards = [];
let quizQuestions = [];
let quizIndex = 0;
let quizScore = 0;
let quizSeconds = 90;
let quizTimer;
let answerLocked = false;
let quizFinished = false;
let answerTimeout;
let quizRun = 0;

async function loadCards() {
  try {
    const response = await fetch("./mpepCards.json");
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    cards = await response.json();
    updateBestQuizScore();
    startQuiz();
  } catch (error) {
    console.error(error);
    quizElements.chapter.textContent = "";
    quizElements.question.textContent = "Unable to load quiz questions.";
    quizElements.options.replaceChildren();
  }
}

function updateBestQuizScore(history = getQuizHistory()) {
  const best = history.reduce((highest, result) => Math.max(highest, result.score), 0);
  quizElements.panelBest.textContent = `${best} / 10`;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function startQuiz() {
  clearInterval(quizTimer);
  clearTimeout(answerTimeout);
  quizRun += 1;
  const currentQuizRun = quizRun;
  quizFinished = false;
  quizQuestions = shuffle(cards).slice(0, Math.min(10, cards.length));
  quizIndex = 0;
  quizScore = 0;
  quizSeconds = 90;
  answerLocked = false;

  quizElements.score.textContent = "0";
  quizElements.panelScore.textContent = "0";
  quizElements.time.textContent = "01:30";
  quizElements.feedback.textContent = "";
  quizElements.chapter.textContent = "";

  if (quizQuestions.length === 0) {
    quizElements.progress.textContent = "0 / 0";
    quizElements.question.textContent = "No quiz questions are available.";
    quizElements.options.replaceChildren();
    quizElements.progressBar.max = 1;
    quizElements.progressBar.value = 0;
    quizElements.panelProgress.textContent = "0 questions available";
    return;
  }

  renderQuestion();
  quizTimer = setInterval(() => {
    if (quizFinished || currentQuizRun !== quizRun) return;
    quizSeconds -= 1;
    const minutes = Math.floor(quizSeconds / 60);
    const seconds = String(quizSeconds % 60).padStart(2, "0");
    quizElements.time.textContent = `${String(minutes).padStart(2, "0")}:${seconds}`;
    if (quizSeconds <= 0) finishQuiz();
  }, 1000);
}

function renderQuestion() {
  if (quizIndex >= quizQuestions.length) {
    finishQuiz();
    return;
  }

  answerLocked = false;
  const question = quizQuestions[quizIndex];
  const sourceOptions = question.options || [
    question.back,
    ...shuffle(cards
      .filter((card) => card.id !== question.id)
      .map((card) => card.back))
      .slice(0, 3)
  ];
  const options = shuffle([
    ...new Set([
      question.back,
      ...sourceOptions.filter((option) => option !== question.back)
    ])
  ]).slice(0, 4);

  quizElements.progress.textContent = `${quizIndex + 1} / ${quizQuestions.length}`;
  quizElements.chapter.textContent = question.topic && question.topic !== question.mpep_chapter
    ? `${question.mpep_chapter} · ${question.topic}`
    : question.mpep_chapter;
  quizElements.progressBar.max = quizQuestions.length;
  quizElements.progressBar.value = quizIndex;
  quizElements.panelProgress.textContent = `${quizIndex} of ${quizQuestions.length} questions completed`;
  quizElements.question.textContent = question.front;
  quizElements.feedback.textContent = "";
  quizElements.options.replaceChildren();

  options.forEach((option) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer-button";
    button.textContent = option;
    button.addEventListener("click", () => checkAnswer(button, option, question.back));
    quizElements.options.appendChild(button);
  });
}

function checkAnswer(selectedButton, selectedAnswer, correctAnswer) {
  if (answerLocked || quizFinished) return;
  answerLocked = true;

  const buttons = [...quizElements.options.querySelectorAll(".answer-button")];
  buttons.forEach((button) => {
    button.disabled = true;
    if (button.textContent === correctAnswer) button.classList.add("correct");
  });

  if (selectedAnswer === correctAnswer) {
    quizScore += 1;
    selectedButton.classList.add("correct");
    quizElements.feedback.textContent = `Correct! Score: ${quizScore}`;
  } else {
    selectedButton.classList.add("incorrect");
    quizElements.feedback.textContent = `Incorrect. The answer is: ${correctAnswer}`;
  }

  quizElements.score.textContent = quizScore;
  quizElements.panelScore.textContent = quizScore;

  const currentQuizRun = quizRun;
  answerTimeout = setTimeout(() => {
    if (quizFinished || currentQuizRun !== quizRun) return;
    quizIndex += 1;
    renderQuestion();
  }, 1300);
}

function finishQuiz() {
  if (quizFinished) return;
  quizFinished = true;
  clearInterval(quizTimer);
  clearTimeout(answerTimeout);
  const history = recordQuizResult(quizScore);
  const completedQuestions = Math.min(quizQuestions.length, quizIndex + (answerLocked ? 1 : 0));
  updateBestQuizScore(history);
  quizElements.progressBar.value = completedQuestions;
  quizElements.panelProgress.textContent = `${completedQuestions} of ${quizQuestions.length} questions completed`;
  quizElements.chapter.textContent = "";
  quizElements.question.innerHTML = `
    <div class="quiz-results">
      <h2>Quiz Complete</h2>
      <p>You scored ${quizScore} out of ${quizQuestions.length}.</p>
      <button type="button" class="restart-button" id="restart-quiz">Restart Quiz</button>
    </div>
  `;
  quizElements.options.replaceChildren();
  quizElements.feedback.textContent = "";
  document.querySelector("#restart-quiz").addEventListener("click", startQuiz);
}

loadCards();
