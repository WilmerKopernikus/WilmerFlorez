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
let arpDistortion;
let kickSynth;
let kickLoop;

const kickBpm = 130;

let arpStep = 0;
let arpDirection = 1;
let arpOctave = 0;

let arpFaceDetected = false;
let arpEyesClosed = false;
let arpLastDetection = 0;

// Escala pentatónica menor de Do

const arpNotes = [
  "F2",
  "C3",
  "Ab3",
  "C3",

  "F3",
  "C3",
  "Eb3",
  "Ab2",

  "F2",
  "C3",
  "Db4",
  "C3",

  "Ab3",
  "Eb3",
  "G3",
  "C3"
];

const arpChromaticNotes = [
  "C3", "C#3", "D3", "Eb3",
  "E3", "F3", "F#3", "G3",
  "Ab3", "A3", "Bb3", "B3",
  "C4", "C#4", "D4", "Eb4",
  "E4", "F4", "F#4", "G4",
  "Ab4", "A4", "Bb4", "B4"
];

let arpRandomMode = false;

window.setArpRandomMode = function (enabled) {

  arpRandomMode = enabled;

};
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

    // Techno kick drum
kickSynth = new Tone.MembraneSynth({

  pitchDecay: 0.05,
  octaves: 6,

  oscillator: {
    type: "sine"
  },

  envelope: {
    attack: 0.001,
    decay: 0.3,
    sustain: 0,
    release: 0.15
  }

}).connect(arpMaster);

kickSynth.volume.value = -6;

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
      Q: 2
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
    createKick();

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

    // Silencio manual
    if (arpMuted) return;

    // Obtener nota actual

    const baseNote = arpRandomMode
      ? arpChromaticNotes[
          Math.floor(Math.random() * arpChromaticNotes.length)
        ]
      : arpNotes[arpStep];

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
// KICK DRUM SEQUENCER
// ============================================

function createKick() {

  kickLoop = new Tone.Loop((time) => {

    if (!arpFaceDetected) return;

    if (performance.now() - arpLastDetection > 500) return;

    if (arpMuted) return;

    kickSynth.triggerAttackRelease(
      "C1",
      0.15,
      time,
      0.9
    );

  }, 60 / kickBpm);

  kickLoop.start(0);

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

  const bpm = 100 + mouth * 400;

  Tone.Transport.bpm.rampTo(bpm, 0.3);


  // ==========================================
  // SMILE + MOUTH → FILTER
  // ==========================================

  const filterControl = Math.max(smile, mouth);

  const cutoff = 400 * Math.pow(17500 / 400, filterControl);
  const resonance = 2 + filterControl * (14 - 2);

  arpFilter.frequency.rampTo(cutoff, 0.1);
  arpFilter.Q.rampTo(resonance, 0.1);

  // ==========================================
  // MOUTH → DISTORTION
  // ==========================================

  const distortionWet = Math.min(0.8, mouth * 1.5);

  arpDistortion.wet.rampTo(distortionWet, 0.1);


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
// BOTH EYES CLOSED → LOWER OCTAVE
// ==========================================

    arpEyesClosed =
      leftEye > 0.65 &&
      rightEye > 0.65;

    if (arpEyesClosed) {
      arpOctave -= 2;
    }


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