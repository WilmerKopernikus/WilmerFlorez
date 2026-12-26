import {
  FaceLandmarker,
  FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/+esm";

async function initializeFaceLandmarker() {

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
  );

  const faceLandmarker = await FaceLandmarker.createFromOptions(
    vision,
    {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "GPU"
      },

      runningMode: "VIDEO",
      numFaces: 1,

      outputFaceBlendshapes: true
    }
  );

  return faceLandmarker;
}
const expressions = [
  "jawOpen",
  "mouthSmileLeft",
  "mouthSmileRight",
  "eyeBlinkLeft",
  "eyeBlinkRight",
  "browInnerUp",
  "mouthFrownLeft",
  "cheekPuff"
];
const visibleExpressions = expressions.filter(name =>
  !["mouthFrownLeft", "cheekPuff"].includes(name)
);
const labelsDE = {
  jawOpen: "Kieferöffnung",
  mouthSmileLeft: "Lächeln links",
  mouthSmileRight: "Lächeln rechts",
  eyeBlinkLeft: "Blinzeln links",
  eyeBlinkRight: "Blinzeln rechts",
  browInnerUp: "Innere Brauenhebung",
  mouthFrownLeft: "Mundwinkel links unten",
  cheekPuff: "Wangen aufblasen",

  mouthOpen: "Mund geöffnet",
  smiling: "Lächeln",
  eyesClosed: "Augen geschlossen"
};
const valuesContainer =
  document.getElementById("expression-values");

const statesContainer =
  document.getElementById("expression-states");

visibleExpressions.forEach(name => {

  valuesContainer.insertAdjacentHTML("beforeend", `
    <div class="expression-row">
      <span>${labelsDE[name] ?? name}</span>
      <span id="value-${name}">0,000</span>
    </div>

    <div class="expression-bar">
      <div
        class="expression-fill"
        id="bar-${name}">
      </div>
    </div>
  `);

});
function updateExpressionPanel(categories) {

  const scores = {};

  categories.forEach(category => {
    scores[category.categoryName] = category.score;
  });

  visibleExpressions.forEach(name => {

    const value = scores[name] ?? 0;

    document.getElementById(
      `value-${name}`
    ).textContent = value.toFixed(3).replace(".", ",");

    document.getElementById(
      `bar-${name}`
    ).style.width = `${value * 100}%`;

  });

  updateStates(scores);

  try {
    window.updateFaceArpeggiator?.(scores);
  } catch (error) {
    console.error("Face Arpeggiator:", error);
  }
}
function updateStates(scores) {

  const mouthOpen =
    scores.jawOpen > 0.20;

  const smiling =
    (scores.mouthSmileLeft +
     scores.mouthSmileRight) / 2 > 0.50;

  const eyesClosed =
    scores.eyeBlinkLeft > 0.60 &&
    scores.eyeBlinkRight > 0.60;

  const states = {
    mouthOpen,
    smiling,
    eyesClosed
  };

  statesContainer.innerHTML =
    Object.entries(states).map(([name, value]) => `

      <div class="expression-row">

        <span>${labelsDE[name] ?? name}</span>

        <span class="${value
          ? 'state-true'
          : 'state-false'}">

          ${value ? 'JA' : 'NEIN'}

        </span>

      </div>

    `).join("");
}
let lastVideoTime = -1;
let lastAnalysisTime = 0;

async function startAnalysis() {

  const detector = await initializeFaceLandmarker();

  function analyze(now) {

    const camera = document.querySelector("video");

    if (
      camera &&
      camera.readyState >= 2 &&
      camera.currentTime !== lastVideoTime &&
      now - lastAnalysisTime >= 100
    ) {

      lastVideoTime = camera.currentTime;
      lastAnalysisTime = now;

      const results = detector.detectForVideo(
        camera,
        now
      );

      if (results.faceBlendshapes?.length) {

        updateExpressionPanel(
          results.faceBlendshapes[0].categories
        );

      } else {

        updateExpressionPanel([]);

        statesContainer.textContent =
          "KEIN GESICHT ERKANNT";
      }
    }

    requestAnimationFrame(analyze);
  }

  requestAnimationFrame(analyze);
}

startAnalysis().catch(console.error);