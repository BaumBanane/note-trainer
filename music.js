(() => {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_TO_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  // The 12 chromatic pitch classes shown in Mode A
  const PITCH_CLASSES = [
    { pc: 0, primary: 'C', secondary: '', isAccidental: false },
    { pc: 1, primary: 'C♯', secondary: 'D♭', isAccidental: true },
    { pc: 2, primary: 'D', secondary: '', isAccidental: false },
    { pc: 3, primary: 'D♯', secondary: 'E♭', isAccidental: true },
    { pc: 4, primary: 'E', secondary: '', isAccidental: false },
    { pc: 5, primary: 'F', secondary: '', isAccidental: false },
    { pc: 6, primary: 'F♯', secondary: 'G♭', isAccidental: true },
    { pc: 7, primary: 'G', secondary: '', isAccidental: false },
    { pc: 8, primary: 'G♯', secondary: 'A♭', isAccidental: true },
    { pc: 9, primary: 'A', secondary: '', isAccidental: false },
    { pc: 10, primary: 'A♯', secondary: 'B♭', isAccidental: true },
    { pc: 11, primary: 'B', secondary: '', isAccidental: false },
  ];

  // Common accidentals for Mode B & Mode A (avoids rare enharmonics like E#, B#, Cb, Fb)
  const COMMON_SPELLING_OPTIONS = [
    { letter: 'C', acc: 'none' },
    { letter: 'C', acc: 'sharp' },
    { letter: 'D', acc: 'flat' },
    { letter: 'D', acc: 'none' },
    { letter: 'D', acc: 'sharp' },
    { letter: 'E', acc: 'flat' },
    { letter: 'E', acc: 'none' },
    { letter: 'F', acc: 'none' },
    { letter: 'F', acc: 'sharp' },
    { letter: 'G', acc: 'flat' },
    { letter: 'G', acc: 'none' },
    { letter: 'G', acc: 'sharp' },
    { letter: 'A', acc: 'flat' },
    { letter: 'A', acc: 'none' },
    { letter: 'A', acc: 'sharp' },
    { letter: 'B', acc: 'flat' },
    { letter: 'B', acc: 'none' },
  ];

  const CLEF_BASE_DIATONIC = {
    treble: 4 * 7 + 2, // E4 (bottom line, step 0)
    bass: 2 * 7 + 4,   // G2 (bottom line, step 0)
  };

  function stepToDiatonic(clef, step) {
    const base = CLEF_BASE_DIATONIC[clef];
    const total = base + step;
    const octave = Math.floor(total / 7);
    const idx = ((total % 7) + 7) % 7;
    return { letter: LETTERS[idx], octave, total };
  }

  function accidentalOffset(acc) {
    if (acc === 'sharp') return 1;
    if (acc === 'flat') return -1;
    return 0;
  }

  function accidentalSymbol(acc) {
    if (acc === 'sharp') return '♯';
    if (acc === 'flat') return '♭';
    return '';
  }

  function formatNoteName(letter, acc, octave = '') {
    return `${letter}${accidentalSymbol(acc)}${octave}`;
  }

  function noteToPitchClass(letter, acc) {
    return ((LETTER_TO_SEMITONE[letter] + accidentalOffset(acc)) % 12 + 12) % 12;
  }

  function noteToMidi(letter, acc, octave) {
    return (octave + 1) * 12 + LETTER_TO_SEMITONE[letter] + accidentalOffset(acc);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function getStepRange(rangeSetting) {
    if (rangeSetting === 'ledger') {
      return { min: -4, max: 12 };
    }
    return { min: 0, max: 8 };
  }

  function getValidStepsForLetter(clef, letter, minStep, maxStep) {
    const matches = [];
    for (let s = minStep; s <= maxStep; s++) {
      if (stepToDiatonic(clef, s).letter === letter) {
        matches.push(s);
      }
    }
    return matches;
  }

  function findNearestValidStep(clef, letter, minStep, maxStep, referenceStep) {
    const valid = getValidStepsForLetter(clef, letter, minStep, maxStep);
    if (valid.length === 0) return 4;
    let best = valid[0];
    let bestDist = Math.abs(best - referenceStep);
    for (let i = 1; i < valid.length; i++) {
      const dist = Math.abs(valid[i] - referenceStep);
      if (dist < bestDist) {
        best = valid[i];
        bestDist = dist;
      }
    }
    return best;
  }

  // Lightweight Web Audio API synthesizer
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playNote(midi, duration = 0.55) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  // Adaptive vocabulary trainer queue
  class VocabTrainer {
    constructor(weights = {}) {
      this.weights = weights; // key -> number (higher = needs more practice)
      this.requeue = [];      // [{ key, dueIn }]
      this.lastKey = null;
    }

    getWeight(key) {
      return this.weights[key] ?? 3.0;
    }

    recordResult(key, correct) {
      const cur = this.getWeight(key);
      if (correct) {
        this.weights[key] = Math.max(0.8, cur * 0.72);
      } else {
        this.weights[key] = Math.min(10.0, cur + 3.0);
        // Schedule reinforcement 2 to 4 cards from now
        const delay = 2 + Math.floor(Math.random() * 2);
        this.requeue = this.requeue.filter((item) => item.key !== key);
        this.requeue.push({ key, dueIn: delay });
      }
    }

    pickNext(settings) {
      // Tick down requeue counters
      for (const item of this.requeue) {
        item.dueIn -= 1;
      }

      const clefs = settings.clef === 'both' ? ['treble', 'bass'] : [settings.clef];
      const { min, max } = getStepRange(settings.range);
      const allowAcc = settings.accidentals === 'on';
      let mode =
        settings.mode === 'mixed'
          ? Math.random() < 0.5
            ? 'read'
            : 'place'
          : settings.mode;

      // Check if a missed card is due
      const dueIdx = this.requeue.findIndex((item) => item.dueIn <= 0);
      let chosenCard = null;

      if (dueIdx !== -1) {
        const dueItem = this.requeue.splice(dueIdx, 1)[0];
        const parsed = this.parseKey(dueItem.key);
        const validForMode =
          parsed &&
          (parsed.acc === 'none' || settings.mode !== 'place');
        if (
          validForMode &&
          clefs.includes(parsed.clef) &&
          (allowAcc || parsed.acc === 'none') &&
          dueItem.key !== this.lastKey
        ) {
          const cardMode = parsed.acc !== 'none' ? 'read' : mode;
          chosenCard = this.materializeCard(parsed, min, max, cardMode);
        }
      }

      if (!chosenCard) {
        // Build candidate pool (accidentals only in read mode)
        const useAcc = allowAcc && mode === 'read';
        const pool = [];
        for (const clef of clefs) {
          const spellings = useAcc
            ? COMMON_SPELLING_OPTIONS
            : LETTERS.map((letter) => ({ letter, acc: 'none' }));

          for (const sp of spellings) {
            const key = `${clef}:${sp.letter}:${sp.acc}`;
            const validSteps = getValidStepsForLetter(clef, sp.letter, min, max);
            if (validSteps.length > 0) {
              pool.push({
                key,
                clef,
                letter: sp.letter,
                acc: sp.acc,
                weight: key === this.lastKey ? 0.05 : this.getWeight(key),
              });
            }
          }
        }

        let totalWeight = 0;
        for (const item of pool) totalWeight += item.weight;

        let r = Math.random() * totalWeight;
        let picked = pool[0];
        for (const item of pool) {
          r -= item.weight;
          if (r <= 0) {
            picked = item;
            break;
          }
        }
        chosenCard = this.materializeCard(picked, min, max, mode);
      }

      this.lastKey = chosenCard.key;
      return chosenCard;
    }

    parseKey(key) {
      const parts = key.split(':');
      if (parts.length !== 3) return null;
      return { clef: parts[0], letter: parts[1], acc: parts[2], key };
    }

    materializeCard({ clef, letter, acc, key }, minStep, maxStep, mode) {
      const validSteps = getValidStepsForLetter(clef, letter, minStep, maxStep);
      const step = validSteps[Math.floor(Math.random() * validSteps.length)];
      const diatonic = stepToDiatonic(clef, step);

      return {
        key,
        mode,
        clef,
        letter,
        acc,
        step,
        octave: diatonic.octave,
        pc: noteToPitchClass(letter, acc),
        midi: noteToMidi(letter, acc, diatonic.octave),
        minStep,
        maxStep,
      };
    }
  }

  window.MusicTheory = {
    PITCH_CLASSES,
    stepToDiatonic,
    accidentalSymbol,
    formatNoteName,
    noteToPitchClass,
    noteToMidi,
    findNearestValidStep,
    playNote,
    VocabTrainer,
  };
})();
