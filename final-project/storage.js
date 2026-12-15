export function getQuizHistory() {
  return JSON.parse(localStorage.getItem("patentPrepQuizHistory")) || [];
}

export function recordQuizResult(score) {
  const history = getQuizHistory();
  history.push({ score, date: new Date().toISOString() });
  localStorage.setItem("patentPrepQuizHistory", JSON.stringify(history));
  return history;
}
