const visualizer = document.getElementById('visualizer');
const frequencyInput = document.getElementById('frequency');
const deltaInput = document.getElementById('delta');
const volumeInput = document.getElementById('volume');
const frequencyValue = document.getElementById('frequencyValue');
const deltaValue = document.getElementById('deltaValue');
const volumeValue = document.getElementById('volumeValue');
const playPauseButton = document.getElementById('playPause');
const randomizeButton = document.getElementById('randomize');
const presetButtons = document.querySelectorAll('.panel__presets button');

let audioContext;
let gainNode;
let leftOscillator;
let rightOscillator;
let analyser;
let animationFrame;
let isPlaying = false;

function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    gainNode = audioContext.createGain();
    gainNode.gain.value = parseFloat(volumeInput.value);
    gainNode.connect(audioContext.destination);

    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.85;
    gainNode.connect(analyser);
  }
}

function createOscillators() {
  leftOscillator = audioContext.createOscillator();
  rightOscillator = audioContext.createOscillator();

  const baseFrequency = parseFloat(frequencyInput.value);
  const delta = parseFloat(deltaInput.value);

  leftOscillator.type = 'sine';
  rightOscillator.type = 'sine';
  leftOscillator.frequency.setValueAtTime(baseFrequency, audioContext.currentTime);
  rightOscillator.frequency.setValueAtTime(baseFrequency + delta, audioContext.currentTime);

  const splitter = audioContext.createChannelSplitter(2);
  const merger = audioContext.createChannelMerger(2);

  leftOscillator.connect(splitter, 0);
  rightOscillator.connect(splitter, 0);

  splitter.connect(merger, 0, 0);
  splitter.connect(merger, 1, 1);

  merger.connect(gainNode);
}

function startPlayback() {
  initAudioContext();

  if (isPlaying) return;

  createOscillators();

  leftOscillator.start();
  rightOscillator.start();
  isPlaying = true;
  playPauseButton.textContent = 'Pause';
  playPauseButton.classList.add('is-playing');
  playPauseButton.setAttribute('aria-pressed', 'true');
  startVisualizer();
}

function stopPlayback() {
  if (!isPlaying) return;

  leftOscillator?.stop();
  rightOscillator?.stop();
  leftOscillator?.disconnect();
  rightOscillator?.disconnect();

  leftOscillator = null;
  rightOscillator = null;
  isPlaying = false;
  playPauseButton.textContent = 'Play';
  playPauseButton.classList.remove('is-playing');
  playPauseButton.setAttribute('aria-pressed', 'false');
  stopVisualizer();
}

function updateFrequencies() {
  if (leftOscillator && rightOscillator) {
    const baseFrequency = parseFloat(frequencyInput.value);
    const delta = parseFloat(deltaInput.value);

    leftOscillator.frequency.linearRampToValueAtTime(
      baseFrequency,
      audioContext.currentTime + 0.12
    );
    rightOscillator.frequency.linearRampToValueAtTime(
      baseFrequency + delta,
      audioContext.currentTime + 0.12
    );
  }
}

function updateVolume() {
  if (gainNode) {
    gainNode.gain.linearRampToValueAtTime(
      parseFloat(volumeInput.value),
      audioContext.currentTime + 0.12
    );
  }
}

function randomizeSettings() {
  const randomFrequency = Math.floor(Math.random() * (720 - 180 + 1)) + 180;
  const randomDelta = parseFloat((Math.random() * (30 - 2) + 2).toFixed(1));
  const randomVolume = parseFloat((Math.random() * 0.6 + 0.3).toFixed(2));

  frequencyInput.value = randomFrequency;
  deltaInput.value = randomDelta;
  volumeInput.value = randomVolume;

  syncDisplayValues();
  updateFrequencies();
  updateVolume();
}

function handlePresetClick(event) {
  const button = event.currentTarget;
  const presetFrequency = parseFloat(button.dataset.frequency);
  const presetDelta = parseFloat(button.dataset.delta);

  frequencyInput.value = presetFrequency;
  deltaInput.value = presetDelta;

  syncDisplayValues();
  updateFrequencies();
}

function syncDisplayValues() {
  frequencyValue.textContent = `${frequencyInput.value} Hz`;
  deltaValue.textContent = `${parseFloat(deltaInput.value).toFixed(1)} Hz`;
  volumeValue.textContent = `${Math.round(parseFloat(volumeInput.value) * 100)}%`;
}

function startVisualizer() {
  if (!visualizer || !analyser) return;
  const ctx = visualizer.getContext('2d');

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = visualizer.getBoundingClientRect();
    visualizer.width = width * dpr;
    visualizer.height = height * dpr;
    ctx.scale(dpr, dpr);
  }

  const resizeObserver = new ResizeObserver(() => {
    ctx.resetTransform?.();
    resize();
  });
  resizeObserver.observe(visualizer);
  resize();

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  const bars = 128;
  const decay = new Array(bars).fill(0);

  function draw() {
    animationFrame = requestAnimationFrame(draw);
    analyser.getByteFrequencyData(dataArray);

    const { width, height } = visualizer.getBoundingClientRect();
    ctx.clearRect(0, 0, width, height);

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, 'rgba(124, 92, 255, 0.85)');
    gradient.addColorStop(0.5, 'rgba(185, 151, 255, 0.65)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.4)');

    const barWidth = width / bars;
    for (let i = 0; i < bars; i += 1) {
      const index = Math.floor((i / bars) * bufferLength);
      const value = dataArray[index] / 255;
      const targetHeight = value * height * 0.6 + Math.sin(Date.now() / 800 + i / 8) * 12;

      decay[i] = Math.max(decay[i] * 0.92, targetHeight);

      const barHeight = decay[i];
      const x = i * barWidth;
      const y = height / 2 - barHeight / 2;

      const radius = Math.min(barWidth / 2.2, barHeight / 2.2);

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth * 0.76, barHeight, radius);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }

  draw();
}

function stopVisualizer() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  const ctx = visualizer.getContext('2d');
  const { width, height } = visualizer.getBoundingClientRect();
  ctx.clearRect(0, 0, width, height);
}

playPauseButton.addEventListener('click', () => {
  if (!isPlaying) {
    startPlayback();
  } else {
    stopPlayback();
  }
});

randomizeButton.addEventListener('click', () => {
  randomizeSettings();
  if (!isPlaying) startPlayback();
});

frequencyInput.addEventListener('input', () => {
  syncDisplayValues();
  updateFrequencies();
});

deltaInput.addEventListener('input', () => {
  syncDisplayValues();
  updateFrequencies();
});

volumeInput.addEventListener('input', () => {
  syncDisplayValues();
  updateVolume();
});

presetButtons.forEach((button) => button.addEventListener('click', handlePresetClick));

syncDisplayValues();
