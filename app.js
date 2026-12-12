(() => {
  const {
    PITCH_CLASSES,
    stepToDiatonic,
    formatNoteName,
    noteToPitchClass,
    noteToMidi,
    findNearestValidStep,
    playNote,
    VocabTrainer,
  } = window.MusicTheory;

  const STORAGE_KEY = 'note_trainer_state_v1';

  const defaultState = {
    settings: {
      clef: 'treble',       // 'treble' | 'bass' | 'both'
      mode: 'mixed',        // 'mixed' | 'read' | 'place'
      accidentals: 'off',   // 'on' | 'off'
      range: 'ledger',      // 'staff' | 'ledger'
      inputStyle: 'piano',  // 'buttons' | 'piano'
      sound: true,
    },
    stats: {
      streak: 0,
      total: 0,
      correct: 0,
    },
    weights: {},
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        settings: { ...defaultState.settings, ...(parsed.settings || {}) },
        stats: { ...defaultState.stats, ...(parsed.stats || {}) },
        weights: parsed.weights || {},
      };
    } catch (_) {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        settings: state.settings,
        stats: state.stats,
        weights: trainer.weights,
      }));
    } catch (_) {}
  }

  const state = loadState();
  const trainer = new VocabTrainer(state.weights);

  // DOM Elements
  const clefPill = document.getElementById('clef-pill');
  const clefPillLabel = document.getElementById('clef-pill-label');
  const streakCount = document.getElementById('streak-count');
  const accuracyPct = document.getElementById('accuracy-pct');
  const soundBtn = document.getElementById('sound-btn');
  const soundOnIcon = document.getElementById('sound-on-icon');
  const soundOffIcon = document.getElementById('sound-off-icon');
  const settingsBtn = document.getElementById('settings-btn');

  const promptSubtitle = document.getElementById('prompt-subtitle');
  const targetNoteDisplay = document.getElementById('target-note-display');
  const staffCard = document.querySelector('.staff-card');
  const staffContainer = document.getElementById('staff-container');
  const feedbackBar = document.getElementById('feedback-bar');
  const feedbackText = document.getElementById('feedback-text');

  const controlsRead = document.getElementById('controls-read');
  const controlsPiano = document.getElementById('controls-piano');
  const controlsPlace = document.getElementById('controls-place');
  const placeHint = document.getElementById('place-hint');
  const nextBtn = document.getElementById('next-btn');

  const settingsBackdrop = document.getElementById('settings-backdrop');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const resetStatsBtn = document.getElementById('reset-stats-btn');
  const segButtons = Array.from(document.querySelectorAll('.seg-btn'));

  const staffRenderer = new window.StaffRenderer(staffContainer);

  let currentCard = null;
  let placedStep = null;
  let pendingLetter = null;
  let answered = false;
  let autoAdvanceTimer = null;

  // Build 12-option grid for Mode A
  const noteButtons = PITCH_CLASSES.map((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `note-btn${item.isAccidental ? ' is-accidental' : ''}`;
    btn.dataset.pc = String(item.pc);

    const primary = document.createElement('span');
    primary.className = 'note-primary';
    primary.textContent = item.primary;
    btn.appendChild(primary);

    if (item.secondary) {
      const secondary = document.createElement('span');
      secondary.className = 'note-secondary';
      secondary.textContent = item.secondary;
      btn.appendChild(secondary);
    }

    btn.addEventListener('click', () => handleReadAnswer(item.pc, btn));
    controlsRead.appendChild(btn);
    return btn;
  });

  // Build 12-key piano keyboard for Mode A
  const BLACK_KEY_LEFT_INDEX = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
  const pianoKeys = PITCH_CLASSES.map((item) => {
    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.dataset.pc = String(item.pc);
    keyBtn.setAttribute('aria-label', item.secondary ? `${item.primary} / ${item.secondary}` : item.primary);
    if (item.isAccidental) {
      keyBtn.className = 'piano-key black';
      keyBtn.style.left = `calc(${BLACK_KEY_LEFT_INDEX[item.pc]} * 100% / 7)`;
    } else {
      keyBtn.className = 'piano-key white';
    }
    keyBtn.addEventListener('click', () => handleReadAnswer(item.pc, keyBtn));
    controlsPiano.appendChild(keyBtn);
    return keyBtn;
  });

  function updateHeaderUI() {
    const clefLabels = { treble: 'Treble', bass: 'Bass', both: 'Treble + Bass' };
    clefPillLabel.textContent = clefLabels[state.settings.clef];
    streakCount.textContent = String(state.stats.streak);

    if (state.stats.total === 0) {
      accuracyPct.textContent = '—';
    } else {
      const pct = Math.round((state.stats.correct / state.stats.total) * 100);
      accuracyPct.textContent = `${pct}%`;
    }

    soundBtn.setAttribute('aria-pressed', String(state.settings.sound));
    soundOnIcon.classList.toggle('hidden', !state.settings.sound);
    soundOffIcon.classList.toggle('hidden', state.settings.sound);
  }

  function updateSettingsUI() {
    for (const btn of segButtons) {
      const key = btn.dataset.setting;
      const val = btn.dataset.value;
      btn.classList.toggle('active', state.settings[key] === val);
    }
  }

  function clearFeedback() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    staffCard.classList.remove('state-correct', 'state-wrong');
    feedbackBar.classList.add('hidden');
    feedbackBar.classList.remove('correct', 'wrong');
    feedbackText.textContent = '';
    nextBtn.classList.add('hidden');
  }

  function showFeedback(isCorrect, message) {
    staffCard.classList.add(isCorrect ? 'state-correct' : 'state-wrong');
    feedbackBar.classList.remove('hidden', 'correct', 'wrong');
    feedbackBar.classList.add(isCorrect ? 'correct' : 'wrong');
    feedbackText.textContent = message;
  }

  function previewNoteAtStep(step) {
    if (answered || !currentCard || currentCard.mode !== 'place') return;
    const clamped = Math.max(currentCard.minStep, Math.min(currentCard.maxStep, step));
    placedStep = clamped;
    staffRenderer.updatePlacedNotes([
      { step: clamped, acc: 'none', color: '#2563eb' },
    ]);
    placeHint.textContent = 'Press Enter or Space to submit';
    placeHint.classList.add('ready');
  }

  function nextQuestion() {
    clearFeedback();
    answered = false;
    placedStep = null;
    pendingLetter = null;
    currentCard = trainer.pickNext(state.settings);

    if (currentCard.mode === 'read') {
      promptSubtitle.textContent = 'Identify this note';
      targetNoteDisplay.classList.add('hidden');
      targetNoteDisplay.textContent = '';

      const usePiano = state.settings.inputStyle === 'piano';
      controlsRead.classList.toggle('hidden', usePiano);
      controlsPiano.classList.toggle('hidden', !usePiano);
      controlsPlace.classList.add('hidden');

      for (const btn of [...noteButtons, ...pianoKeys]) {
        btn.disabled = false;
        btn.classList.remove('correct', 'wrong');
      }

      staffRenderer.render({
        clef: currentCard.clef,
        interactive: false,
        minStep: currentCard.minStep,
        maxStep: currentCard.maxStep,
        notes: [{ step: currentCard.step, acc: currentCard.acc }],
      });
    } else {
      promptSubtitle.textContent = 'Place this note on the staff';
      targetNoteDisplay.classList.remove('hidden');
      targetNoteDisplay.textContent = currentCard.letter;

      controlsRead.classList.add('hidden');
      controlsPiano.classList.add('hidden');
      controlsPlace.classList.remove('hidden');
      placeHint.textContent = 'Tap a line or space on the staff';
      placeHint.classList.remove('ready');

      staffRenderer.render({
        clef: currentCard.clef,
        interactive: true,
        minStep: currentCard.minStep,
        maxStep: currentCard.maxStep,
        notes: [],
        onPlaceStep: handlePlaceAnswer,
      });
    }
  }

  function recordOutcome(isCorrect) {
    state.stats.total += 1;
    if (isCorrect) {
      state.stats.correct += 1;
      state.stats.streak += 1;
    } else {
      state.stats.streak = 0;
    }
    trainer.recordResult(currentCard.key, isCorrect);
    saveState();
    updateHeaderUI();
  }

  function handleReadAnswer(chosenPc, clickedBtn) {
    if (answered || !currentCard || currentCard.mode !== 'read') return;
    answered = true;

    const isCorrect = chosenPc === currentCard.pc;
    const noteLabel = formatNoteName(currentCard.letter, currentCard.acc, currentCard.octave);

    for (const btn of [...noteButtons, ...pianoKeys]) {
      btn.disabled = true;
      if (Number(btn.dataset.pc) === currentCard.pc) {
        btn.classList.add('correct');
      } else if (Number(btn.dataset.pc) === chosenPc && !isCorrect) {
        btn.classList.add('wrong');
      }
    }

    if (isCorrect) {
      showFeedback(true, `✓ ${noteLabel}`);
    } else {
      if (clickedBtn) clickedBtn.classList.add('wrong');
      showFeedback(false, `✗ That's ${noteLabel}`);
    }

    if (state.settings.sound) {
      playNote(currentCard.midi);
    }

    recordOutcome(isCorrect);

    if (isCorrect) {
      autoAdvanceTimer = setTimeout(nextQuestion, 850);
    } else {
      nextBtn.classList.remove('hidden');
    }
  }

  function handlePlaceAnswer(step) {
    if (answered || step === null || !currentCard || currentCard.mode !== 'place') return;
    answered = true;
    placedStep = step;

    const placedDiatonic = stepToDiatonic(currentCard.clef, step);
    const isCorrect = placedDiatonic.letter === currentCard.letter;
    const placedName = formatNoteName(placedDiatonic.letter, 'none', placedDiatonic.octave);

    if (isCorrect) {
      staffRenderer.updatePlacedNotes([
        { step, acc: 'none', color: '#16a34a' },
      ]);
      showFeedback(true, `✓ ${placedName}`);
      if (state.settings.sound) {
        const midi = noteToMidi(placedDiatonic.letter, 'none', placedDiatonic.octave);
        playNote(midi);
      }
    } else {
      const correctStep = findNearestValidStep(
        currentCard.clef,
        currentCard.letter,
        currentCard.minStep,
        currentCard.maxStep,
        step
      );
      const correctDiatonic = stepToDiatonic(currentCard.clef, correctStep);
      const correctFullName = formatNoteName(currentCard.letter, 'none', correctDiatonic.octave);

      staffRenderer.updatePlacedNotes([
        { step, acc: 'none', x: 185, color: '#dc2626' },
        { step: correctStep, acc: 'none', x: 255, color: '#16a34a' },
      ]);

      showFeedback(false, `✗ You placed ${placedName} — ${currentCard.letter} is ${correctFullName}`);
      if (state.settings.sound) {
        const targetMidi = noteToMidi(currentCard.letter, 'none', correctDiatonic.octave);
        playNote(targetMidi);
      }
    }

    recordOutcome(isCorrect);

    if (isCorrect) {
      autoAdvanceTimer = setTimeout(nextQuestion, 900);
    } else {
      nextBtn.classList.remove('hidden');
    }
  }

  nextBtn.addEventListener('click', nextQuestion);

  // Quick Clef Cycle Pill
  clefPill.addEventListener('click', () => {
    const order = ['treble', 'bass', 'both'];
    const idx = order.indexOf(state.settings.clef);
    state.settings.clef = order[(idx + 1) % order.length];
    saveState();
    updateHeaderUI();
    updateSettingsUI();
    nextQuestion();
  });

  // Sound Toggle
  soundBtn.addEventListener('click', () => {
    state.settings.sound = !state.settings.sound;
    saveState();
    updateHeaderUI();
  });

  // Settings Modal
  function openSettings() {
    updateSettingsUI();
    settingsBackdrop.classList.remove('hidden');
    settingsBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeSettings() {
    settingsBackdrop.classList.add('hidden');
    settingsBackdrop.setAttribute('aria-hidden', 'true');
  }

  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsBackdrop.addEventListener('click', (e) => {
    if (e.target === settingsBackdrop) closeSettings();
  });

  for (const btn of segButtons) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.setting;
      const val = btn.dataset.value;
      if (state.settings[key] === val) return;
      state.settings[key] = val;
      saveState();
      updateHeaderUI();
      updateSettingsUI();
      nextQuestion();
    });
  }

  resetStatsBtn.addEventListener('click', () => {
    state.stats = { streak: 0, total: 0, correct: 0 };
    trainer.weights = {};
    trainer.requeue = [];
    saveState();
    updateHeaderUI();
    closeSettings();
    nextQuestion();
  });

  // Desktop Keyboard Input
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (!settingsBackdrop.classList.contains('hidden')) {
      if (e.key === 'Escape') closeSettings();
      return;
    }

    if (answered) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        nextQuestion();
      }
      return;
    }

    if (!currentCard) return;
    const key = e.key;
    const lower = key.toLowerCase();

    if (currentCard.mode === 'place') {
      if (key === 'ArrowUp') {
        e.preventDefault();
        previewNoteAtStep(placedStep === null ? 4 : placedStep + 1);
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        previewNoteAtStep(placedStep === null ? 4 : placedStep - 1);
      } else if ((key === 'Enter' || key === ' ') && placedStep !== null) {
        e.preventDefault();
        handlePlaceAnswer(placedStep);
      }
      return;
    }

    // Read mode
    const submitReadKey = (letter, acc) => {
      const pc = noteToPitchClass(letter, acc);
      pendingLetter = null;
      promptSubtitle.textContent = 'Identify this note';
      const btn = noteButtons.find((b) => Number(b.dataset.pc) === pc);
      if (btn) handleReadAnswer(pc, btn);
    };

    if (state.settings.accidentals === 'off') {
      if (/^[a-g]$/.test(lower)) {
        submitReadKey(lower.toUpperCase(), 'none');
      }
      return;
    }

    // With accidentals: key name (a-g) then n / b / #
    if (pendingLetter === null) {
      if (/^[a-g]$/.test(lower)) {
        pendingLetter = lower.toUpperCase();
        promptSubtitle.textContent = `Note: ${pendingLetter} — press n, b, or #`;
      }
      return;
    }

    let acc = null;
    if (lower === 'n') acc = 'none';
    else if (lower === 'b') acc = 'flat';
    else if (key === '#') acc = 'sharp';

    if (acc !== null) {
      submitReadKey(pendingLetter, acc);
    } else if (key === 'Escape' || key === 'Backspace') {
      pendingLetter = null;
      promptSubtitle.textContent = 'Identify this note';
    } else if (/^[a-g]$/.test(lower)) {
      pendingLetter = lower.toUpperCase();
      promptSubtitle.textContent = `Note: ${pendingLetter} — press n, b, or #`;
    }
  });

  // Initialize
  updateHeaderUI();
  updateSettingsUI();
  nextQuestion();
})();
