const STORAGE_KEY = "examInsight.questions";

const sampleQuestions = [
  {
    subject: "수학",
    year: 2025,
    unit: "이차함수",
    difficulty: "중",
    question: "이차함수 y = ax^2 + bx + c의 그래프가 주어진 조건을 만족할 때 꼭짓점의 좌표를 구하시오.",
    keywords: ["그래프", "꼭짓점", "최대최소"],
  },
  {
    subject: "수학",
    year: 2024,
    unit: "이차함수",
    difficulty: "상",
    question: "두 점을 지나는 이차함수의 식을 구하고, x의 범위에서 최댓값을 구하시오.",
    keywords: ["식 세우기", "최댓값", "범위"],
  },
  {
    subject: "수학",
    year: 2023,
    unit: "확률",
    difficulty: "중",
    question: "조건을 만족하는 경우의 수를 구한 뒤 사건이 일어날 확률을 구하시오.",
    keywords: ["경우의 수", "확률", "조건"],
  },
  {
    subject: "영어",
    year: 2025,
    unit: "관계대명사",
    difficulty: "중",
    question: "빈칸에 들어갈 알맞은 관계대명사를 고르고 문장의 의미를 해석하시오.",
    keywords: ["who", "which", "that", "해석"],
  },
  {
    subject: "영어",
    year: 2024,
    unit: "독해",
    difficulty: "상",
    question: "글의 흐름상 주어진 문장이 들어갈 위치로 가장 적절한 곳을 고르시오.",
    keywords: ["문장삽입", "흐름", "근거"],
  },
  {
    subject: "국어",
    year: 2025,
    unit: "현대시",
    difficulty: "중",
    question: "화자의 정서와 시어의 함축적 의미를 바탕으로 작품의 주제를 서술하시오.",
    keywords: ["화자", "정서", "시어", "주제"],
  },
];

const state = {
  questions: loadQuestions(),
};

const examForm = document.querySelector("#examForm");
const predictionForm = document.querySelector("#predictionForm");
const loadSampleButton = document.querySelector("#loadSampleButton");
const clearButton = document.querySelector("#clearButton");
const subjectSelect = document.querySelector("#subjectSelect");
const totalQuestions = document.querySelector("#totalQuestions");
const totalSubjects = document.querySelector("#totalSubjects");
const latestYear = document.querySelector("#latestYear");
const analysisCards = document.querySelector("#analysisCards");
const predictionList = document.querySelector("#predictionList");
const questionTable = document.querySelector("#questionTable");

examForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(examForm);
  const question = {
    subject: cleanText(formData.get("subject")),
    year: Number(formData.get("year")),
    unit: cleanText(formData.get("unit")),
    difficulty: formData.get("difficulty"),
    question: cleanText(formData.get("question")),
    keywords: splitKeywords(formData.get("keywords")),
  };

  state.questions.push(question);
  saveQuestions();
  examForm.reset();
  document.querySelector("#difficultyInput").value = "중";
  render();
});

predictionForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const subject = subjectSelect.value;
  const count = Number(document.querySelector("#countInput").value);
  const predictions = generatePredictions(subject, count);
  renderPredictions(predictions, subject);
});

loadSampleButton.addEventListener("click", () => {
  const existing = new Set(state.questions.map(createQuestionKey));
  const newSamples = sampleQuestions.filter((question) => !existing.has(createQuestionKey(question)));
  state.questions.push(...newSamples);
  saveQuestions();
  render();
});

clearButton.addEventListener("click", () => {
  if (!state.questions.length) return;

  const confirmed = window.confirm("저장된 기출문제를 모두 삭제할까요?");
  if (!confirmed) return;

  state.questions = [];
  saveQuestions();
  predictionList.className = "prediction-list empty";
  predictionList.textContent = "과목을 선택하고 예상문제를 생성하세요.";
  render();
});

function loadQuestions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveQuestions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.questions));
}

function cleanText(value) {
  return String(value || "").trim();
}

function splitKeywords(value) {
  return cleanText(value)
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function createQuestionKey(question) {
  return `${question.subject}-${question.year}-${question.unit}-${question.question}`;
}

function groupBySubject() {
  return state.questions.reduce((groups, question) => {
    groups[question.subject] ||= [];
    groups[question.subject].push(question);
    return groups;
  }, {});
}

function analyzeSubject(questions) {
  const latest = Math.max(...questions.map((question) => question.year));
  const unitMap = new Map();
  const difficultyMap = new Map();
  const keywordMap = new Map();

  questions.forEach((question) => {
    const recencyWeight = 1 + Math.max(0, question.year - (latest - 2)) * 0.35;

    if (!unitMap.has(question.unit)) {
      unitMap.set(question.unit, {
        unit: question.unit,
        count: 0,
        score: 0,
        years: new Set(),
        difficulties: new Map(),
        keywords: new Map(),
      });
    }

    const unit = unitMap.get(question.unit);
    unit.count += 1;
    unit.score += recencyWeight;
    unit.years.add(question.year);
    unit.difficulties.set(question.difficulty, (unit.difficulties.get(question.difficulty) || 0) + 1);

    difficultyMap.set(question.difficulty, (difficultyMap.get(question.difficulty) || 0) + 1);

    question.keywords.forEach((keyword) => {
      keywordMap.set(keyword, (keywordMap.get(keyword) || 0) + recencyWeight);
      unit.keywords.set(keyword, (unit.keywords.get(keyword) || 0) + recencyWeight);
    });
  });

  const units = Array.from(unitMap.values())
    .map((unit) => ({
      ...unit,
      years: Array.from(unit.years).sort((a, b) => b - a),
      topDifficulty: getTopEntry(unit.difficulties)?.[0] || "중",
      topKeywords: getTopEntries(unit.keywords, 4).map(([keyword]) => keyword),
    }))
    .sort((a, b) => b.score - a.score);

  return {
    latest,
    units,
    topUnits: units.slice(0, 3),
    topDifficulty: getTopEntry(difficultyMap)?.[0] || "중",
    topKeywords: getTopEntries(keywordMap, 6).map(([keyword]) => keyword),
  };
}

function getTopEntry(map) {
  return getTopEntries(map, 1)[0];
}

function getTopEntries(map, limit) {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

function generatePredictions(subject, count) {
  const questions = state.questions.filter((question) => question.subject === subject);
  if (!questions.length) return [];

  const analysis = analyzeSubject(questions);
  const templates = [
    "{unit} 단원의 핵심 개념을 활용해 조건을 만족하는 값을 구하는 문제",
    "최근 자주 나온 {keywords} 키워드를 바탕으로 풀이 과정을 서술하는 문제",
    "{unit} 유형의 자료를 해석하고 정답의 근거를 설명하는 문제",
    "두 개 이상의 개념을 연결해 {difficulty} 난이도로 해결하는 복합 문제",
    "기출 변형 형태로 조건 일부를 바꾸어 실전 적용력을 확인하는 문제",
  ];

  return Array.from({ length: count }, (_, index) => {
    const unit = analysis.units[index % analysis.units.length];
    const keywords = unit.topKeywords.length ? unit.topKeywords.join(", ") : analysis.topKeywords.join(", ");
    const difficulty = unit.topDifficulty || analysis.topDifficulty;
    const template = templates[index % templates.length];

    return {
      rank: index + 1,
      unit: unit.unit,
      probability: Math.min(96, Math.round(55 + unit.score * 12 + unit.count * 4)),
      difficulty,
      reason: `${unit.years.join(", ")}년에 ${unit.count}회 출제되었고 최근 출제 가중치가 높습니다.`,
      question: template
        .replaceAll("{unit}", unit.unit)
        .replaceAll("{keywords}", keywords || unit.unit)
        .replaceAll("{difficulty}", difficulty),
      keywords,
    };
  });
}

function render() {
  renderSummary();
  renderSubjectOptions();
  renderAnalysis();
  renderQuestionTable();
}

function renderSummary() {
  const subjects = new Set(state.questions.map((question) => question.subject));
  const years = state.questions.map((question) => question.year);

  totalQuestions.textContent = state.questions.length;
  totalSubjects.textContent = subjects.size;
  latestYear.textContent = years.length ? Math.max(...years) : "-";
}

function renderSubjectOptions() {
  const selected = subjectSelect.value;
  const subjects = Object.keys(groupBySubject()).sort((a, b) => a.localeCompare(b, "ko"));

  subjectSelect.innerHTML = '<option value="">과목을 선택하세요</option>';
  subjects.forEach((subject) => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    subjectSelect.append(option);
  });

  if (subjects.includes(selected)) {
    subjectSelect.value = selected;
  }
}

function renderAnalysis() {
  const groups = groupBySubject();
  const subjects = Object.keys(groups);

  if (!subjects.length) {
    analysisCards.className = "analysis-grid empty";
    analysisCards.textContent = "아직 입력된 기출문제가 없습니다.";
    return;
  }

  analysisCards.className = "analysis-grid";
  analysisCards.innerHTML = subjects
    .sort((a, b) => a.localeCompare(b, "ko"))
    .map((subject) => {
      const analysis = analyzeSubject(groups[subject]);
      const topUnitTags = analysis.topUnits
        .map((unit) => `<span>${escapeHtml(unit.unit)} · ${unit.count}회</span>`)
        .join("");
      const keywordTags = analysis.topKeywords
        .map((keyword) => `<span>${escapeHtml(keyword)}</span>`)
        .join("");

      return `
        <article class="analysis-card">
          <div class="card-header">
            <h3>${escapeHtml(subject)}</h3>
            <strong>${groups[subject].length}문항</strong>
          </div>
          <p>최근 출제 연도: ${analysis.latest}년 · 주요 난이도: ${analysis.topDifficulty}</p>
          <div class="tag-group">${topUnitTags || "<span>단원 없음</span>"}</div>
          <div class="keyword-row">${keywordTags || "<span>키워드 없음</span>"}</div>
        </article>
      `;
    })
    .join("");
}

function renderPredictions(predictions, subject) {
  if (!predictions.length) {
    predictionList.className = "prediction-list empty";
    predictionList.textContent = "선택한 과목의 기출문제가 부족합니다.";
    return;
  }

  predictionList.className = "prediction-list";
  predictionList.innerHTML = predictions
    .map((prediction) => `
      <article class="prediction-card">
        <div class="prediction-rank">${prediction.rank}</div>
        <div>
          <div class="prediction-title">
            <h3>${escapeHtml(subject)} 예상문제 ${prediction.rank}</h3>
            <span>${prediction.probability}% 가능성</span>
          </div>
          <p class="prediction-question">${escapeHtml(prediction.question)}</p>
          <p class="prediction-meta">단원: ${escapeHtml(prediction.unit)} · 난이도: ${prediction.difficulty}</p>
          <p class="prediction-reason">${escapeHtml(prediction.reason)}</p>
          <p class="prediction-keywords">핵심 키워드: ${escapeHtml(prediction.keywords || "없음")}</p>
        </div>
      </article>
    `)
    .join("");
}

function renderQuestionTable() {
  if (!state.questions.length) {
    questionTable.className = "table-wrap empty";
    questionTable.textContent = "저장된 문항이 없습니다.";
    return;
  }

  questionTable.className = "table-wrap";
  questionTable.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>과목</th>
          <th>연도</th>
          <th>단원</th>
          <th>난이도</th>
          <th>문제</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        ${state.questions
          .map((question, index) => `
            <tr>
              <td>${escapeHtml(question.subject)}</td>
              <td>${question.year}</td>
              <td>${escapeHtml(question.unit)}</td>
              <td>${question.difficulty}</td>
              <td>${escapeHtml(question.question)}</td>
              <td><button class="delete-button" type="button" data-index="${index}">삭제</button></td>
            </tr>
          `)
          .join("")}
      </tbody>
    </table>
  `;

  questionTable.querySelectorAll(".delete-button").forEach((button) => {
    button.addEventListener("click", () => {
      state.questions.splice(Number(button.dataset.index), 1);
      saveQuestions();
      render();
    });
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

render();
