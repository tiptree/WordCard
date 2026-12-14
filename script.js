(() => {
  "use strict";

  const BATCH_SIZE = 10;
  const $ = (id) => document.getElementById(id);

  const ui = {
    loading: $("loading"), error: $("error"), quiz: $("quiz"), result: $("result"),
    setLabel: $("set-label"), overallProgress: $("overall-progress"),
    progressBar: $("set-progress-bar"), questionCount: $("question-count"),
    kanji: $("kanji"), reading: $("reading"), reveal: $("reveal-button"),
    selfCheck: $("self-check"), known: $("known-button"), unknown: $("unknown-button"),
    resultKicker: $("result-kicker"), resultTitle: $("result-title"),
    resultPercent: $("result-percent"), resultDetail: $("result-detail"),
    knownCount: $("known-count"), unknownCount: $("unknown-count"),
    totalPercent: $("total-percent"), next: $("next-button"), restart: $("restart-button")
  };

  let allQuestions = [];
  let questions = [];
  let currentIndex = 0;
  let batchKnown = 0;
  let batchUnknown = 0;
  let totalKnown = 0;
  let totalAnswered = 0;
  let batchNumber = 0;

  // CSVのカンマ・ダブルクォート・改行に対応
  function parseCSV(text) {
    const rows = [];
    let row = [], field = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') quoted = false;
        else field += ch;
      } else {
        if (ch === '"') quoted = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
        else if (ch !== "\r") field += ch;
      }
    }
    row.push(field);
    if (row.some(v => v.trim() !== "")) rows.push(row);
    return rows;
  }

  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function showError(message) {
    ui.loading.hidden = true;
    ui.quiz.hidden = true;
    ui.error.hidden = false;
    ui.error.textContent = message;
  }

  async function loadQuestions() {
    try {
      const response = await fetch("./data.csv", { cache: "no-store" });
      if (!response.ok) throw new Error("data.csv を読み込めませんでした。");
      const csvText = (await response.text()).replace(/^\uFEFF/, "");
      const rows = parseCSV(csvText);
      if (rows.length < 2) throw new Error("data.csv に問題データがありません。");

      // 1行目は見出し。A列=漢字、B列=読み
      allQuestions = rows.slice(1)
        .map(row => ({ kanji: (row[0] || "").trim(), reading: (row[1] || "").trim() }))
        .filter(item => item.kanji && item.reading);

      if (!allQuestions.length) throw new Error("A列に漢字、B列に読みが入っているか確認してください。");
      startOver();
      ui.loading.hidden = true;
      ui.quiz.hidden = false;
    } catch (error) {
      showError(error.message + " GitHubに data.csv が置かれているか確認してください。");
    }
  }

  function updateOverallProgress() {
    ui.overallProgress.textContent = `${totalAnswered} / ${allQuestions.length}問`;
  }

  function startBatch() {
    const start = batchNumber * BATCH_SIZE;
    questions = allQuestions.slice(start, start + BATCH_SIZE);
    currentIndex = 0;
    batchKnown = 0;
    batchUnknown = 0;
    ui.result.hidden = true;
    ui.quiz.hidden = false;
    renderQuestion();
  }

  function renderQuestion() {
    const item = questions[currentIndex];
    ui.setLabel.textContent = `${batchNumber + 1}セット目`;
    ui.questionCount.textContent = `${currentIndex + 1} / ${questions.length}問`;
    ui.progressBar.style.width = `${(currentIndex / questions.length) * 100}%`;
    ui.kanji.textContent = item.kanji;
    ui.reading.textContent = "";
    ui.reveal.hidden = false;
    ui.selfCheck.hidden = true;
    updateOverallProgress();
  }

  function revealAnswer() {
    ui.reading.textContent = questions[currentIndex].reading;
    ui.reveal.hidden = true;
    ui.selfCheck.hidden = false;
  }

  function recordAnswer(known) {
    if (known) { batchKnown++; totalKnown++; }
    else batchUnknown++;
    totalAnswered++;
    currentIndex++;

    if (currentIndex < questions.length) renderQuestion();
    else showBatchResult();
  }

  function showBatchResult() {
    ui.quiz.hidden = true;
    ui.result.hidden = false;
    const count = questions.length;
    const percent = Math.round((batchKnown / count) * 100);
    const totalPercent = Math.round((totalKnown / totalAnswered) * 100);
    ui.resultKicker.textContent = `${batchNumber + 1}セット目の結果`;
    ui.resultTitle.textContent = "お疲れさまでした！";
    ui.resultPercent.textContent = percent;
    ui.resultDetail.textContent = `${count}問中 ${batchKnown}問わかりました`;
    ui.knownCount.textContent = batchKnown;
    ui.unknownCount.textContent = batchUnknown;
    ui.totalPercent.textContent = `${totalPercent}%`;
    ui.progressBar.style.width = "100%";
    ui.next.hidden = (batchNumber + 1) * BATCH_SIZE >= allQuestions.length;
    ui.next.textContent = "次の10問へ";
    if (ui.next.hidden) {
      ui.resultTitle.textContent = "全問題終了！";
      ui.resultKicker.textContent = "学習結果";
      ui.resultDetail.textContent = `全${totalAnswered}問の学習が終わりました。`;
    }
    updateOverallProgress();
  }

  function startOver() {
    allQuestions = shuffle(allQuestions);
    totalKnown = 0;
    totalAnswered = 0;
    batchNumber = 0;
    startBatch();
  }

  ui.reveal.addEventListener("click", revealAnswer);
  ui.known.addEventListener("click", () => recordAnswer(true));
  ui.unknown.addEventListener("click", () => recordAnswer(false));
  ui.next.addEventListener("click", () => {
    batchNumber++;
    startBatch();
  });
  ui.restart.addEventListener("click", startOver);

  loadQuestions();
})();
