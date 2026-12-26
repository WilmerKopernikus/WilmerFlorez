// ============================================
// FACE ARPEGGIATOR
// ============================================

let arpStarted = false;
let arpStarting = false;
let arpMuted = false;

let arpSynth;
let arpFilter;
let arpDelay;
let arpReverb;
let arpMaster;
let arpLoop;

let arpStep = 0;
let arpDirection = 1;
let arpOctave = 0;

let arpFaceDetected = false;
let arpEyesClosed = false;
let arpLastDetection = 0;

let arpDistortion;

// Escala pentatónica menor de Do

const arpNotes = [
  "C3",
  "Eb3",
  "F3",
  "G3",
  "Bb3",
  "C4"
];
// ============================================
// INITIALIZE AUDIO
// ============================================

async function initializeArpeggiator() {

  if (arpStarted || arpStarting) return;

  arpStarting = true;

  try {

    await Tone.start();

    // Volumen general
    arpMaster = new Tone.Volume(-16).toDestination();

    // Reverberación espacial
    arpReverb = new Tone.Reverb({
      decay: 4,
      wet: 0.30
    }).connect(arpMaster);

    await arpReverb.ready;

    // Eco sincronizado con el tempo
    arpDelay = new Tone.FeedbackDelay({
      delayTime: "8n.",
      feedback: 0.30,
      wet: 0.20
    }).connect(arpReverb);

    // Distorsión
    arpDistortion = new Tone.Distortion({
      distortion: 0.8,
      wet: 0
    }).connect(arpDelay);

    // Filtro de frecuencias
    arpFilter = new Tone.Filter({
      type: "lowpass",
      frequency: 800,
      rolloff: -24,
      Q: 10
    }).connect(arpDistortion);

    // Sintetizador
    arpSynth = new Tone.Synth({

      oscillator: {
        type: "sawtooth"
      },

      envelope: {
        attack: 0.01,
        decay: 0.18,
        sustain: 0.15,
        release: 0.35
      }

    }).connect(arpFilter);

    // Tempo inicial
    Tone.Transport.bpm.value = 90;

    // Crear el arpegiador
    createArpeggiator();

    Tone.Transport.start();

    arpStarted = true;

    console.log("Face Arpeggiator activated");

  } finally {

    arpStarting = false;

  }
}
// ============================================
// ARPEGGIATOR SEQUENCER
// ============================================

function createArpeggiator() {

  arpLoop = new Tone.Loop((time) => {

    // Silencio si no hay rostro
    if (!arpFaceDetected) return;

    // Silencio si se interrumpe la detección
    if (performance.now() - arpLastDetection > 500) {
      return;
    }

    // Silencio si ambos ojos están cerrados
    if (arpEyesClosed) return;

    // Silencio manual
    if (arpMuted) return;

    // Obtener nota actual
    const baseNote = arpNotes[arpStep];

    // Transportar la nota según las cejas
    const note = Tone.Frequency(baseNote)
      .transpose(arpOctave * 12)
      .toNote();

    // Reproducir nota
    arpSynth.triggerAttackRelease(
      note,
      "32n",
      time,
      0.7
    );

    // Avanzar o retroceder
    arpStep += arpDirection;

    // Reiniciar al llegar al final
    if (arpStep >= arpNotes.length) {
      arpStep = 0;
    }

    if (arpStep < 0) {
      arpStep = arpNotes.length - 1;
    }

  }, "16n");

  arpLoop.start(0);
}
// ============================================
// FACE DATA TO MUSIC
// ============================================

function updateFaceArpeggiator(scores) {

  // Comprobar si existe un rostro
  if (scores.jawOpen === undefined) {

    arpFaceDetected = false;

    return;
  }

  arpFaceDetected = true;
  arpLastDetection = performance.now();

  if (!arpStarted) return;

  // ==========================================
  // GET FACIAL DATA
  // ==========================================

  const mouth = scores.jawOpen ?? 0;

  const smileLeft = scores.mouthSmileLeft ?? 0;
  const smileRight = scores.mouthSmileRight ?? 0;

  const smile = (smileLeft + smileRight) / 2;

  const eyebrow = scores.browInnerUp ?? 0;

  const leftEye = scores.eyeBlinkLeft ?? 0;
  const rightEye = scores.eyeBlinkRight ?? 0;

  const cheek = scores.cheekPuff ?? 0;


  // ==========================================
  // MOUTH → BPM
  // ==========================================

  const bpm = 40 + Math.pow(mouth, 2) * 460;

  Tone.Transport.bpm.rampTo(bpm, 0.08);


  // ==========================================
  // SMILE → FILTER
  // ==========================================

  const cutoff = 80 * Math.pow(200, smile);

  arpFilter.frequency.rampTo(cutoff, 0.05);


  // ==========================================
  // EYEBROWS → OCTAVE
  // ==========================================

if (eyebrow < 0.10) {

  arpOctave = -2;

} else if (eyebrow < 0.20) {

  arpOctave = -1;

} else if (eyebrow < 0.35) {

  arpOctave = 0;

} else if (eyebrow < 0.50) {

  arpOctave = 1;

} else {

  arpOctave = 2;

}


  // ==========================================
  // EYES → DIRECTION
  // ==========================================

  if (leftEye > 0.65 && rightEye < 0.30) {

    arpDirection = -1;

  }

  if (rightEye > 0.65 && leftEye < 0.30) {

    arpDirection = 1;

  }


  // ==========================================
  // BOTH EYES CLOSED → PAUSE
  // ==========================================

  arpEyesClosed =
    leftEye > 0.65 &&
    rightEye > 0.65;


  // ==========================================
  // CHEEKS → DELAY
  // ==========================================

  arpDelay.wet.rampTo(cheek * 0.9, 0.1);

  arpDelay.feedback.rampTo(
    0.1 + cheek * 0.85,
    0.1
  );

  // ==========================================
  // FROWN → DISTORTION
  // ==========================================

  const frown = scores.mouthFrownLeft ?? 0;

  arpDistortion.wet.rampTo(
    Math.min(1, frown * 3),
    0.05
  );

}
// ============================================
// AUDIO CONTROLS
// ============================================

// Activar mediante clic

document.addEventListener("click", () => {

  initializeArpeggiator().catch(console.error);

}, { capture: true });


// Activar mediante barra espaciadora

window.addEventListener("keydown", event => {

  if (event.code === "Space" && !event.repeat) {

    initializeArpeggiator().catch(console.error);

  }


  // M → Mute / Unmute

  if (event.code === "KeyM" && !event.repeat) {

    if (!arpStarted) return;

    arpMuted = !arpMuted;

    arpMaster.volume.rampTo(
      arpMuted ? -80 : -16,
      0.15
    );

  }

}, { capture: true });