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

// Escala pentatónica menor de Do

const arpScales = [
  // 0 - Red: Phrygian
  ["C3", "Db3", "Eb3", "F3", "G3", "Ab3", "Bb3"],

  // 1 - Green: Dorian
  ["C3", "D3", "Eb3", "F3", "G3", "A3", "Bb3"],

  // 2 - Blue: Natural Minor
  ["C3", "D3", "Eb3", "F3", "G3", "Ab3", "Bb3"],

  // 3 - Yellow: Major
  ["C3", "D3", "E3", "F3", "G3", "A3", "B3"],

  // 4 - Cyan: Lydian
  ["C3", "D3", "E3", "F#3", "G3", "A3", "B3"],

  // 5 - White: Major Pentatonic
  ["C3", "D3", "E3", "G3", "A3"],

  // 6 - Random: Chromatic
  ["C3", "C#3", "D3", "D#3", "E3", "F3",
   "F#3", "G3", "G#3", "A3", "A#3", "B3"],

  // 7 - Random Fill: Whole Tone
  ["C3", "D3", "E3", "F#3", "G#3", "A#3"],

  // 8 - Black: Locrian
  ["C3", "Db3", "Eb3", "F3", "Gb3", "Ab3", "Bb3"]
];

let arpNotes = arpScales[8];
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

    // Filtro de frecuencias
    arpFilter = new Tone.Filter({
      type: "lowpass",
      frequency: 800,
      rolloff: -24,
      Q: 2
    }).connect(arpDelay);

    // Sintetizador
    arpSynth = new Tone.Synth({

      oscillator: {
        type: "triangle"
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
      "16n",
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

  }, "8n");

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

  const bpm = 70 + mouth * 110;

  Tone.Transport.bpm.rampTo(bpm, 0.3);


  // ==========================================
  // SMILE → FILTER
  // ==========================================

  const cutoff = 300 + smile * 5700;

  arpFilter.frequency.rampTo(cutoff, 0.2);


  // ==========================================
  // EYEBROWS → OCTAVE
  // ==========================================

  if (eyebrow < 0.25) {

    arpOctave = 0;

  } else if (eyebrow < 0.60) {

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

  const echo = 0.10 + cheek * 0.50;

  arpDelay.wet.rampTo(echo, 0.3);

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

function changeArpScale(index) {

  if (!arpScales[index]) return;

  arpNotes = arpScales[index];

  arpStep = 0;

  console.log("Musical scale:", arpNotes);

}