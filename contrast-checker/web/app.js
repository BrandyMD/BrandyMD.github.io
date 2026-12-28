const textColorPicker = document.getElementById('text-color-picker');
const textHexInput = document.getElementById('text-hex');
const bgColorPicker = document.getElementById('bg-color-picker');
const bgHexInput = document.getElementById('bg-hex');

const contrastRatioDisplay = document.getElementById('contrast-ratio');
const badgeAaNormal = document.getElementById('badge-aa-normal');
const badgeAaLarge = document.getElementById('badge-aa-large');
const badgeAaaNormal = document.getElementById('badge-aaa-normal');
const badgeAaaLarge = document.getElementById('badge-aaa-large');

const autoFixBtn = document.getElementById('btn-autofix');
const previewBox = document.getElementById('preview-box');

// Image Upload & Canvas Sampler Variables
const imageUpload = document.getElementById('image-upload');
const canvas = document.getElementById('screenshot-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const canvasContainer = document.getElementById('canvas-container');
const btnTargetText = document.getElementById('btn-target-text');
const btnTargetBg = document.getElementById('btn-target-bg');
const paletteResults = document.getElementById('palette-results');
const paletteVariations = document.getElementById('palette-variations');
const remixPalettesBtn = document.getElementById('btn-remix-palettes');
const savedPalettesSection = document.getElementById('saved-palettes-section');
const savedPalettesList = document.getElementById('saved-palettes-list');
const paletteModal = document.getElementById('palette-modal');
const paletteEmptyState = document.getElementById('palette-empty-state');
let activeColorTarget = 'text';
let currentPalettes = [];
let uploadedImageName = '';
let paletteGenerationNumber = 0;

const PALETTE_COLOR_COUNT = 6;
const INITIAL_PALETTE_VARIATIONS = 3;
const SAVED_PALETTES_KEY = 'contrastCheckerSavedPalettes';
const DESIGNER_COLORS_KEY = 'contrastCheckerDesignerColors';
const RECENT_COLORS_KEY = 'contrastCheckerRecentColors';
const MAX_DESIGNER_COLORS = 24;
const MAX_RECENT_COLORS = 8;

// Initialize event listeners
[textColorPicker, textHexInput, bgColorPicker, bgHexInput].forEach(el => {
  el.addEventListener('input', updateContrast);
});

// Image Upload Handling
imageUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  uploadedImageName = file.name || 'Uploaded image';
  const objectUrl = URL.createObjectURL(file);
  const img = new Image();

  img.onload = () => {
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);
    canvasContainer.classList.remove('hidden');
    URL.revokeObjectURL(objectUrl);
    generateImagePalettes();
  };

  img.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    alert('This image could not be opened. Please try another image.');
  };

  img.src = objectUrl;
});

// Pixel Color Extraction from Canvas
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((e.clientX - rect.left) * scaleX)));
  const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((e.clientY - rect.top) * scaleY)));

  const pixelData = ctx.getImageData(x, y, 1, 1).data;
  const sampledHex = rgbToHex([pixelData[0], pixelData[1], pixelData[2]]);
  recordRecentColor(sampledHex);

  if (activeColorTarget === 'text') {
    textColorPicker.value = sampledHex;
    textHexInput.value = sampledHex.toUpperCase();
    setSampleTarget('bg');
  } else {
    bgColorPicker.value = sampledHex;
    bgHexInput.value = sampledHex.toUpperCase();
    setSampleTarget('text');
  }

  updateContrast();
});

function setSampleTarget(target) {
  activeColorTarget = target;
  if (target === 'text') {
    btnTargetText.classList.add('active');
    btnTargetBg.classList.remove('active');
  } else {
    btnTargetBg.classList.add('active');
    btnTargetText.classList.remove('active');
  }
}

const colorModal = document.getElementById('color-modal');
const modalTitle = document.getElementById('modal-title');
const modalColorPicker = document.getElementById('modal-color-picker');
const modalHexInput = document.getElementById('modal-hex-input');
const textSwatch = document.getElementById('text-swatch');
const bgSwatch = document.getElementById('bg-swatch');
const screenshotColorsSection = document.getElementById('screenshot-colors-section');
const screenshotColorsGrid = document.getElementById('screenshot-colors-grid');
const personalColorsGrid = document.getElementById('personal-colors-grid');
const personalColorsEmpty = document.getElementById('personal-colors-empty');
const recentColorsSection = document.getElementById('recent-colors-section');
const recentColorsGrid = document.getElementById('recent-colors-grid');
const customPaletteModal = document.getElementById('custom-palette-modal');
const customPaletteNameInput = document.getElementById('custom-palette-name');
const customPaletteAvailable = document.getElementById('custom-palette-available');
const customPaletteSelected = document.getElementById('custom-palette-selected');
const customPaletteSelectionCount = document.getElementById('custom-palette-selection-count');
const customPaletteNoColors = document.getElementById('custom-palette-no-colors');
const customPaletteMinimum = document.getElementById('custom-palette-minimum');
const saveCustomPaletteButton = document.getElementById('btn-save-custom-palette');
let customPaletteSelectedColors = [];
let editingCustomPaletteId = null;
const MIN_CUSTOM_PALETTE_COLORS = 2;
const MAX_CUSTOM_PALETTE_COLORS = 12;


function readColorCollection(key) {
  try {
    const colors = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(colors) ? colors.filter(color => /^#[0-9A-F]{6}$/i.test(color)) : [];
  } catch (error) {
    return [];
  }
}

function recordRecentColor(hex) {
  if (!/^#[0-9A-F]{6}$/i.test(hex)) return;
  const recent = readColorCollection(RECENT_COLORS_KEY)
    .filter(color => color.toUpperCase() !== hex.toUpperCase());
  recent.unshift(hex.toUpperCase());
  try {
    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(recent.slice(0, MAX_RECENT_COLORS)));
  } catch (error) {
    // Recent colors are a convenience and should never interrupt color selection.
  }
  renderDesignerColorCollections();
}

function saveDesignerColor(hex) {
  if (!/^#[0-9A-F]{6}$/i.test(hex)) return;
  const colors = readColorCollection(DESIGNER_COLORS_KEY);
  if (colors.some(color => color.toUpperCase() === hex.toUpperCase())) {
    renderDesignerColorCollections();
    return;
  }

  colors.unshift(hex.toUpperCase());
  try {
    localStorage.setItem(DESIGNER_COLORS_KEY, JSON.stringify(colors.slice(0, MAX_DESIGNER_COLORS)));
    renderDesignerColorCollections();
  } catch (error) {
    alert('This color could not be saved. Your device may be low on storage.');
  }
}

function removeDesignerColor(hex) {
  const colors = readColorCollection(DESIGNER_COLORS_KEY)
    .filter(color => color.toUpperCase() !== hex.toUpperCase());
  try {
    localStorage.setItem(DESIGNER_COLORS_KEY, JSON.stringify(colors));
    renderDesignerColorCollections();
  } catch (error) {
    alert('This color could not be removed.');
  }
}

function renderColorCollection(container, colors, actionLabel, actionHandler) {
  container.innerHTML = '';
  colors.forEach(hex => {
    const item = document.createElement('div');
    item.className = 'designer-color-item';

    const applyButton = document.createElement('button');
    applyButton.type = 'button';
    applyButton.className = 'designer-color-apply';
    applyButton.style.backgroundColor = hex;
    applyButton.title = 'Apply ' + hex + ' to ' + activeColorTarget + ' color';
    applyButton.setAttribute('aria-label', 'Apply ' + hex + ' to ' + activeColorTarget + ' color');
    applyButton.addEventListener('click', () => setQuickColor(hex));

    const code = document.createElement('span');
    code.className = 'designer-color-code';
    code.textContent = hex.toUpperCase();

    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'designer-color-action';
    action.textContent = actionLabel;
    action.setAttribute('aria-label', actionLabel + ' ' + hex);
    action.addEventListener('click', () => actionHandler(hex));

    item.append(applyButton, code, action);
    container.append(item);
  });
}

function renderDesignerColorCollections() {
  if (!screenshotColorsGrid) return;

  const screenshotColors = currentPalettes.length ? currentPalettes[0].colors : [];
  screenshotColorsSection.classList.toggle('hidden', screenshotColors.length === 0);
  renderColorCollection(screenshotColorsGrid, screenshotColors, '+ Save', saveDesignerColor);

  const personalColors = readColorCollection(DESIGNER_COLORS_KEY);
  renderColorCollection(personalColorsGrid, personalColors, 'Remove', removeDesignerColor);
  personalColorsEmpty.classList.toggle('hidden', personalColors.length > 0);

  const recentColors = readColorCollection(RECENT_COLORS_KEY);
  recentColorsSection.classList.toggle('hidden', recentColors.length === 0);
  renderColorCollection(recentColorsGrid, recentColors, '+ Save', saveDesignerColor);
}

function openCustomPaletteBuilder(paletteId = null) {
  const designerColors = readColorCollection(DESIGNER_COLORS_KEY);
  const existingPalette = paletteId ? getSavedPalettes().find(item => item.id === paletteId && item.type === 'custom') : null;

  if (!existingPalette && designerColors.length < MIN_CUSTOM_PALETTE_COLORS) {
    alert('Save at least two colors to My Designer Colors before creating a custom palette.');
    return;
  }

  editingCustomPaletteId = existingPalette ? existingPalette.id : null;
  customPaletteSelectedColors = existingPalette ? existingPalette.colors.slice(0, MAX_CUSTOM_PALETTE_COLORS) : [];
  customPaletteNameInput.value = existingPalette ? existingPalette.name : '';
  document.getElementById('custom-palette-title').textContent = existingPalette ? 'Edit Custom Palette' : 'Create Custom Palette';

  renderCustomPaletteBuilder();
  customPaletteModal.classList.remove('hidden');
  customPaletteNameInput.focus();
}

function closeCustomPaletteBuilder() {
  customPaletteModal.classList.add('hidden');
  editingCustomPaletteId = null;
}

function renderCustomPaletteBuilder() {
  const designerColors = readColorCollection(DESIGNER_COLORS_KEY);
  const availableColors = [...new Set([...designerColors, ...customPaletteSelectedColors])];
  customPaletteAvailable.innerHTML = '';
  customPaletteNoColors.classList.toggle('hidden', availableColors.length > 0);

  availableColors.forEach(hex => {
    const label = document.createElement('label');
    label.className = 'custom-palette-color-option';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = customPaletteSelectedColors.includes(hex);
    checkbox.disabled = !checkbox.checked && customPaletteSelectedColors.length >= MAX_CUSTOM_PALETTE_COLORS;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        if (!customPaletteSelectedColors.includes(hex) && customPaletteSelectedColors.length < MAX_CUSTOM_PALETTE_COLORS) {
          customPaletteSelectedColors.push(hex);
        }
      } else {
        customPaletteSelectedColors = customPaletteSelectedColors.filter(color => color !== hex);
      }
      renderCustomPaletteBuilder();
    });
    const swatch = document.createElement('span');
    swatch.className = 'custom-palette-color-swatch';
    swatch.style.backgroundColor = hex;
    const code = document.createElement('span');
    code.textContent = hex;
    label.append(checkbox, swatch, code);
    customPaletteAvailable.append(label);
  });

  customPaletteSelected.innerHTML = '';
  customPaletteSelectedColors.forEach((hex, index) => {
    const item = document.createElement('div');
    item.className = 'custom-palette-selected-item';
    const swatch = document.createElement('span');
    swatch.className = 'custom-palette-color-swatch';
    swatch.style.backgroundColor = hex;
    const code = document.createElement('span');
    code.textContent = hex;
    const moveUp = document.createElement('button');
    moveUp.type = 'button';
    moveUp.textContent = '↑';
    moveUp.title = 'Move color earlier';
    moveUp.disabled = index === 0;
    moveUp.addEventListener('click', () => moveCustomPaletteColor(index, -1));
    const moveDown = document.createElement('button');
    moveDown.type = 'button';
    moveDown.textContent = '↓';
    moveDown.title = 'Move color later';
    moveDown.disabled = index === customPaletteSelectedColors.length - 1;
    moveDown.addEventListener('click', () => moveCustomPaletteColor(index, 1));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.title = 'Remove color from this palette';
    remove.addEventListener('click', () => {
      customPaletteSelectedColors.splice(index, 1);
      renderCustomPaletteBuilder();
    });
    item.append(swatch, code, moveUp, moveDown, remove);
    customPaletteSelected.append(item);
  });

  const count = customPaletteSelectedColors.length;
  customPaletteSelectionCount.textContent = count + ' of ' + MAX_CUSTOM_PALETTE_COLORS + ' selected';
  customPaletteMinimum.textContent = count < MIN_CUSTOM_PALETTE_COLORS
    ? 'Select at least 2 colors. You can use up to 12.'
    : 'Your palette is ready to save.';
  saveCustomPaletteButton.disabled = count < MIN_CUSTOM_PALETTE_COLORS || !customPaletteNameInput.value.trim();
}

function moveCustomPaletteColor(index, direction) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= customPaletteSelectedColors.length) return;
  [customPaletteSelectedColors[index], customPaletteSelectedColors[newIndex]] =
    [customPaletteSelectedColors[newIndex], customPaletteSelectedColors[index]];
  renderCustomPaletteBuilder();
}

function saveCustomPalette() {
  const name = customPaletteNameInput.value.trim();
  if (!name) {
    alert('Please enter a name for your palette.');
    customPaletteNameInput.focus();
    return;
  }
  if (customPaletteSelectedColors.length < MIN_CUSTOM_PALETTE_COLORS) {
    alert('Choose at least two colors for your palette.');
    return;
  }

  const wasEditing = Boolean(editingCustomPaletteId);
  const saved = getSavedPalettes();
  if (editingCustomPaletteId) {
    const palette = saved.find(item => item.id === editingCustomPaletteId && item.type === 'custom');
    if (!palette) {
      alert('This custom palette could not be found. Please close the editor and try again.');
      return;
    }
    palette.name = name;
    palette.colors = [...customPaletteSelectedColors];
    palette.updatedAt = new Date().toISOString();
  } else {
    saved.unshift({
      id: 'custom-' + Date.now() + '-' + Math.random().toString(16).slice(2),
      type: 'custom',
      name,
      colors: [...customPaletteSelectedColors],
      source: 'My Designer Colors',
      createdAt: new Date().toISOString()
    });
  }

  try {
    localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(saved));
    closeCustomPaletteBuilder();
    renderSavedPalettes();
    alert(wasEditing ? 'Custom palette updated.' : 'Custom palette saved on this device.');
  } catch (error) {
    alert('The custom palette could not be saved. Your device may be low on storage.');
  }
}

customPaletteNameInput.addEventListener('input', renderCustomPaletteBuilder);

function addCurrentColorToDesignerPalette() {
  const currentHex = activeColorTarget === 'text' ? textColorPicker.value : bgColorPicker.value;
  saveDesignerColor(currentHex);
}

function openColorModal(target) {
  activeColorTarget = target;
  modalTitle.innerText = `Select ${target.charAt(0).toUpperCase() + target.slice(1)} Color`;

  const currentHex = target === 'text' ? textColorPicker.value : bgColorPicker.value;
  modalColorPicker.value = currentHex;
  modalHexInput.value = currentHex.toUpperCase();

  renderDesignerColorCollections();
  colorModal.classList.remove('hidden');
}

function closeColorModal() {
  colorModal.classList.add('hidden');
}

function hexToRgb(hex) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const num = parseInt(hex, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function getLuminance([r, g, b]) {
  const [aR, aG, aB] = [r, g, b].map(v => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * aR + 0.7152 * aG + 0.0722 * aB;
}

function calculateRatio(hex1, hex2) {
  const lum1 = getLuminance(hexToRgb(hex1));
  const lum2 = getLuminance(hexToRgb(hex2));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function onModalColorInput(val) {
  if (/^#[0-9A-F]{6}$/i.test(val)) {
    modalColorPicker.value = val;
    modalHexInput.value = val.toUpperCase();
    setQuickColor(val);
  }
}

function updateContrast(e) {
  if (e && e.target === textColorPicker) textHexInput.value = textColorPicker.value.toUpperCase();
  if (e && e.target === bgColorPicker) bgHexInput.value = bgColorPicker.value.toUpperCase();

  const textHex = textColorPicker.value;
  const bgHex = bgColorPicker.value;

  textSwatch.style.backgroundColor = textHex;
  bgSwatch.style.backgroundColor = bgHex;

  const ratio = calculateRatio(textHex, bgHex);
  contrastRatioDisplay.innerText = ratio.toFixed(2) + ':1';

  updateBadge(badgeAaNormal, ratio >= 4.5);
  updateBadge(badgeAaLarge, ratio >= 3.0);
  updateBadge(badgeAaaNormal, ratio >= 7.0);
  updateBadge(badgeAaaLarge, ratio >= 4.5);

  if (ratio < 7.0) {
    autoFixBtn.classList.remove('hidden');
  } else {
    autoFixBtn.classList.add('hidden');
  }

  previewBox.style.backgroundColor = bgHex;
  previewBox.style.color = textHex;
}

function updateBadge(el, isPass) {
  if (isPass) {
    el.classList.add('pass');
    el.innerText = el.innerText.replace('❌', '').replace('✓', '') + ' ✓';
  } else {
    el.classList.remove('pass');
    el.innerText = el.innerText.replace('✓', '').replace('❌', '') + ' ❌';
  }
}

function swapColors() {
  const temp = textColorPicker.value;
  textColorPicker.value = bgColorPicker.value;
  bgColorPicker.value = temp;
  textHexInput.value = textColorPicker.value.toUpperCase();
  bgHexInput.value = bgColorPicker.value.toUpperCase();
  updateContrast();
}

function setQuickColor(hex) {
  recordRecentColor(hex);
  if (activeColorTarget === 'text') {
    textColorPicker.value = hex;
    textHexInput.value = hex.toUpperCase();
  } else {
    bgColorPicker.value = hex;
    bgHexInput.value = hex.toUpperCase();
  }

  if (modalColorPicker) modalColorPicker.value = hex;
  if (modalHexInput) modalHexInput.value = hex.toUpperCase();

  updateContrast();
}

function autoFixContrast() {
  const bgHex = bgColorPicker.value;
  let bgRgb = hexToRgb(bgHex);

  const findBestTextColor = (bgH) => {
    const directions = ['darken', 'lighten'];
    let best = { hex: textColorPicker.value, ratio: 0 };

    directions.forEach(dir => {
      let textRgb = hexToRgb(textColorPicker.value);
      let currentHex = textColorPicker.value;
      let step = dir === 'darken' ? -2 : 2;

      for (let i = 0; i < 150; i++) {
        let nextRgb = textRgb.map(c => Math.min(255, Math.max(0, c + step)));
        let nextHex = rgbToHex(nextRgb);
        let ratio = calculateRatio(nextHex, bgH);
        if (ratio > best.ratio) best = { hex: nextHex, ratio: ratio };
        if (nextHex === currentHex || ratio >= 7.0) break;
        textRgb = nextRgb;
        currentHex = nextHex;
      }
    });
    return best;
  };

  let result = findBestTextColor(bgHex);

  if (result.ratio < 7.0) {
    const bgLum = getLuminance(bgRgb);
    let bgStep = bgLum > 0.5 ? 2 : -2;
    let currentBgRgb = [...bgRgb];

    for (let i = 0; i < 100; i++) {
      currentBgRgb = currentBgRgb.map(c => Math.min(255, Math.max(0, c + bgStep)));
      let currentBgHex = rgbToHex(currentBgRgb);
      let textResult = findBestTextColor(currentBgHex);

      if (textResult.ratio >= 7.0 || currentBgHex === '#FFFFFF' || currentBgHex === '#000000') {
        bgColorPicker.value = currentBgHex;
        bgHexInput.value = currentBgHex.toUpperCase();
        result = textResult;
        break;
      }
    }
  }

  textColorPicker.value = result.hex;
  textHexInput.value = result.hex.toUpperCase();
  updateContrast();
}

/* Automatic image palette extraction */
function createSeededRandom(seed) {
  let value = seed >>> 0;
  return function () {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function getImageSamples() {
  const maxSide = 180;
  const scale = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = Math.max(1, Math.round(canvas.width * scale));
  sampleCanvas.height = Math.max(1, Math.round(canvas.height * scale));
  const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
  sampleContext.drawImage(canvas, 0, 0, sampleCanvas.width, sampleCanvas.height);

  const pixels = sampleContext.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
  const samples = [];

  for (let i = 0; i < pixels.length; i += 16) {
    if (pixels[i + 3] < 128) continue;
    samples.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
  }

  return samples;
}

function colorDistance(a, b) {
  const redMean = (a[0] + b[0]) / 2;
  const red = a[0] - b[0];
  const green = a[1] - b[1];
  const blue = a[2] - b[2];
  return (2 + redMean / 256) * red * red + 4 * green * green + (2 + (255 - redMean) / 256) * blue * blue;
}

function extractPalette(samples, seed) {
  const random = createSeededRandom(seed);
  const centers = [samples[Math.floor(random() * samples.length)].slice()];

  // K-means++ style seeding helps select colors from different parts of the image.
  while (centers.length < PALETTE_COLOR_COUNT) {
    const distances = samples.map(pixel => Math.min(...centers.map(center => colorDistance(pixel, center))));
    const total = distances.reduce((sum, distance) => sum + distance, 0);
    if (!total) break;

    let target = random() * total;
    let chosenIndex = 0;
    for (let i = 0; i < distances.length; i++) {
      target -= distances[i];
      if (target <= 0) {
        chosenIndex = i;
        break;
      }
    }
    centers.push(samples[chosenIndex].slice());
  }

  while (centers.length < PALETTE_COLOR_COUNT) {
    centers.push(samples[Math.floor(random() * samples.length)].slice());
  }

  let clusters = [];
  for (let iteration = 0; iteration < 10; iteration++) {
    clusters = centers.map(() => ({ count: 0, total: [0, 0, 0] }));

    samples.forEach(pixel => {
      let closest = 0;
      let closestDistance = Infinity;
      centers.forEach((center, index) => {
        const distance = colorDistance(pixel, center);
        if (distance < closestDistance) {
          closestDistance = distance;
          closest = index;
        }
      });

      clusters[closest].count++;
      clusters[closest].total[0] += pixel[0];
      clusters[closest].total[1] += pixel[1];
      clusters[closest].total[2] += pixel[2];
    });

    centers.forEach((center, index) => {
      const cluster = clusters[index];
      if (cluster.count) {
        centers[index] = cluster.total.map(value => value / cluster.count);
      } else {
        centers[index] = samples[Math.floor(random() * samples.length)].slice();
      }
    });
  }

  // Return the actual average color of each cluster, ordered from darkest to lightest.
  return centers
    .map(center => rgbToHex(center))
    .filter((hex, index, all) => all.indexOf(hex) === index)
    .sort((a, b) => getLuminance(hexToRgb(a)) - getLuminance(hexToRgb(b)));
}

function generateImagePalettes() {
  const samples = getImageSamples();
  if (!samples.length) {
    paletteResults.classList.add('hidden');
    alert('No usable colors could be found in this image.');
    return;
  }

  paletteGenerationNumber++;
  const imageSeed = canvas.width * 31 + canvas.height * 17 + samples.length * 13;
  const variationNames = ['Dominant', 'Balanced', 'Accent'];
  const variationDescriptions = [
    'The strongest color groups in your image.',
    'A varied mix of tones from across your image.',
    'An alternate interpretation with different color groupings.'
  ];

  currentPalettes = [];
  for (let i = 0; i < INITIAL_PALETTE_VARIATIONS; i++) {
    let colors = extractPalette(samples, imageSeed + (paletteGenerationNumber * 7919) + (i * 104729));

    // If an image contains fewer than six distinct colors, fill remaining slots with unique tonal variants.
    let toneStep = 1;
    while (colors.length < PALETTE_COLOR_COUNT) {
      const source = hexToRgb(colors[(colors.length - 1) % colors.length]);
      const direction = colors.length % 2 === 0 ? 1 : -1;
      const adjusted = source.map(channel => Math.max(0, Math.min(255, channel + (direction * 18 * toneStep))));
      const candidate = rgbToHex(adjusted);
      if (!colors.includes(candidate)) colors.push(candidate);
      toneStep++;
      if (toneStep > 20) break;
    }

    currentPalettes.push({
      id: `generated-${paletteGenerationNumber}-${i}`,
      name: variationNames[i],
      description: variationDescriptions[i],
      colors: colors.slice(0, PALETTE_COLOR_COUNT)
    });
  }

  renderGeneratedPalettes();
}

function renderGeneratedPalettes() {
  paletteVariations.innerHTML = '';

  currentPalettes.forEach((palette, paletteIndex) => {
    const card = document.createElement('div');
    card.className = 'generated-palette-card';

    const heading = document.createElement('div');
    heading.className = 'generated-palette-heading';

    const title = document.createElement('strong');
    title.textContent = `Palette ${paletteIndex + 1}: ${palette.name}`;

    const description = document.createElement('p');
    description.textContent = palette.description;

    heading.append(title);
    card.append(heading, description);

    const swatches = document.createElement('div');
    swatches.className = 'generated-swatches';

    palette.colors.forEach(hex => {
      const item = document.createElement('div');
      item.className = 'generated-swatch-item';

      const swatchButton = document.createElement('button');
      swatchButton.type = 'button';
      swatchButton.className = 'generated-swatch';
      swatchButton.style.backgroundColor = hex;
      swatchButton.title = `Apply ${hex} to ${activeColorTarget} color`;
      swatchButton.setAttribute('aria-label', `Apply ${hex} to ${activeColorTarget} color`);
      swatchButton.addEventListener('click', () => setQuickColor(hex));

      const code = document.createElement('span');
      code.textContent = hex.toUpperCase();

      const saveColorButton = document.createElement('button');
      saveColorButton.type = 'button';
      saveColorButton.className = 'btn-add-color';
      saveColorButton.textContent = '+ My Colors';
      saveColorButton.addEventListener('click', () => saveDesignerColor(hex));

      item.append(swatchButton, code, saveColorButton);
      swatches.append(item);
    });

    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'btn btn-save-palette';
    saveButton.textContent = 'Save Palette';
    saveButton.addEventListener('click', () => savePalette(palette));

    card.append(swatches, saveButton);
    paletteVariations.append(card);
  });

  paletteResults.classList.remove('hidden');
  updatePaletteEmptyState();
}

function updatePaletteEmptyState() {
  const hasGeneratedPalettes = currentPalettes.length > 0;
  const hasSavedPalettes = getSavedPalettes().length > 0;
  paletteEmptyState.classList.toggle('hidden', hasGeneratedPalettes || hasSavedPalettes);
}

remixPalettesBtn.addEventListener('click', generateImagePalettes);

function openPaletteModal() {
  paletteModal.classList.remove('hidden');
  renderSavedPalettes();
  updatePaletteEmptyState();
}

function closePaletteModal() {
  paletteModal.classList.add('hidden');
}

paletteModal.addEventListener('click', (event) => {
  if (event.target === paletteModal) closePaletteModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !customPaletteModal.classList.contains('hidden')) {
    closeCustomPaletteBuilder();
  } else if (event.key === 'Escape' && !paletteModal.classList.contains('hidden')) {
    closePaletteModal();
  }
});

function getSavedPalettes() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_PALETTES_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function savePalette(palette) {
  const suggestedName = palette.name + ' Palette';
  const name = prompt('Name this palette:', suggestedName);
  if (name === null) return;

  const trimmedName = name.trim();
  if (!trimmedName) {
    alert('Please enter a name for your palette.');
    return;
  }

  const saved = getSavedPalettes();
  saved.unshift({
    id: `saved-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: trimmedName,
    colors: palette.colors.slice(0, PALETTE_COLOR_COUNT),
    source: uploadedImageName,
    createdAt: new Date().toISOString()
  });

  try {
    localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(saved));
    renderSavedPalettes();
    alert('Palette saved on this device.');
  } catch (error) {
    alert('The palette could not be saved. Your device may be low on storage.');
  }
}

function renderSavedPalettes() {
  const saved = getSavedPalettes();
  savedPalettesList.innerHTML = '';

  saved.forEach(palette => {
    const card = document.createElement('div');
    card.className = 'saved-palette-card';

    const heading = document.createElement('div');
    heading.className = 'saved-palette-heading';

    const title = document.createElement('strong');
    title.textContent = palette.name;

    const source = document.createElement('span');
    source.textContent = palette.type === 'custom' ? 'Custom palette' : (palette.source ? `From: ${palette.source}` : 'Saved palette');

    heading.append(title, source);
    card.append(heading);

    const swatches = document.createElement('div');
    swatches.className = 'generated-swatches';

    palette.colors.forEach(hex => {
      const item = document.createElement('div');
      item.className = 'generated-swatch-item';

      const swatchButton = document.createElement('button');
      swatchButton.type = 'button';
      swatchButton.className = 'generated-swatch';
      swatchButton.style.backgroundColor = hex;
      swatchButton.title = `Apply ${hex} to ${activeColorTarget} color`;
      swatchButton.setAttribute('aria-label', `Apply ${hex} to ${activeColorTarget} color`);
      swatchButton.addEventListener('click', () => setQuickColor(hex));

      const code = document.createElement('span');
      code.textContent = hex.toUpperCase();
      item.append(swatchButton, code);
      swatches.append(item);
    });

    const actions = document.createElement('div');
    actions.className = 'saved-palette-actions';

    const renameButton = document.createElement('button');
    renameButton.type = 'button';
    renameButton.className = 'btn btn-secondary';
    renameButton.textContent = 'Rename';
    renameButton.addEventListener('click', () => renameSavedPalette(palette.id));

    if (palette.type === 'custom') {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn btn-secondary';
      editButton.textContent = 'Edit Colors';
      editButton.addEventListener('click', () => openCustomPaletteBuilder(palette.id));
      actions.append(editButton);
    }

    const exportImageButton = document.createElement('button');
    exportImageButton.type = 'button';
    exportImageButton.className = 'btn btn-secondary';
    exportImageButton.textContent = 'Export Image';
    exportImageButton.addEventListener('click', () => exportPaletteImage(palette.id));

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn-delete-palette';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', () => deleteSavedPalette(palette.id));

    actions.append(renameButton, exportImageButton, deleteButton);
    card.append(swatches, actions);
    savedPalettesList.append(card);
  });

  savedPalettesSection.classList.toggle('hidden', saved.length === 0);
  updatePaletteEmptyState();
}

function renameSavedPalette(id) {
  const saved = getSavedPalettes();
  const palette = saved.find(item => item.id === id);
  if (!palette) return;

  const name = prompt('Rename this palette:', palette.name);
  if (name === null) return;
  if (!name.trim()) {
    alert('Please enter a name for your palette.');
    return;
  }

  palette.name = name.trim();
  localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(saved));
  renderSavedPalettes();
}

function deleteSavedPalette(id) {
  if (!confirm('Delete this saved palette?')) return;
  const saved = getSavedPalettes().filter(item => item.id !== id);
  localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(saved));
  renderSavedPalettes();
}

function safeExportFileName(name) {
  return String(name || 'palette')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'palette';
}

async function exportPaletteImage(id) {
  const palette = getSavedPalettes().find(item => item.id === id);
  if (!palette || !Array.isArray(palette.colors) || !palette.colors.length) return;

  const colors = palette.colors.filter(color => /^#[0-9A-F]{6}$/i.test(color));
  if (!colors.length) {
    alert('This palette does not contain any exportable colors.');
    return;
  }

  const columns = Math.min(6, colors.length);
  const rows = Math.ceil(colors.length / columns);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 390 + rows * 205;
  const context = canvas.getContext('2d');

  context.fillStyle = '#151922';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#4778c7';
  context.fillRect(72, 66, 9, 94);
  context.fillStyle = '#ffffff';
  context.font = 'bold 48px Arial, sans-serif';
  context.fillText(palette.name || 'My Color Palette', 108, 112, 990);
  context.fillStyle = '#aeb8ca';
  context.font = '24px Arial, sans-serif';
  context.fillText('COLOR PALETTE  •  CONTRAST CHECKER', 108, 158);

  const gap = 18;
  const left = 72;
  const top = 230;
  const cardWidth = (canvas.width - left * 2 - gap * (columns - 1)) / columns;
  const cardHeight = 168;

  colors.forEach((hex, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = left + column * (cardWidth + gap);
    const y = top + row * (cardHeight + 30);
    context.fillStyle = '#222a38';
    context.fillRect(x, y, cardWidth, cardHeight);
    context.fillStyle = hex;
    context.fillRect(x + 8, y + 8, cardWidth - 16, 102);
    context.fillStyle = '#ffffff';
    context.font = 'bold 23px Arial, sans-serif';
    context.textAlign = 'center';
    context.fillText(hex.toUpperCase(), x + cardWidth / 2, y + 143);
  });

  context.textAlign = 'left';
  context.fillStyle = '#8994a8';
  context.font = '18px Arial, sans-serif';
  context.fillText('Created with Contrast Checker', 72, canvas.height - 42);

  const imageData = canvas.toDataURL('image/png');
  const fileName = safeExportFileName(palette.name) + '-palette';

  try {
    const media = window.Capacitor?.Plugins?.Media;
    if (window.Capacitor?.isNativePlatform?.() && media?.savePhoto) {
      const albumName = 'Contrast Checker';
      let albumsResult = await media.getAlbums();
      let album = albumsResult.albums?.find(item => item.name === albumName);
      if (!album) {
        await media.createAlbum({ name: albumName });
        albumsResult = await media.getAlbums();
        album = albumsResult.albums?.find(item => item.name === albumName);
      }
      if (!album?.identifier) {
        throw new Error('The Contrast Checker photo album could not be opened.');
      }
      await media.savePhoto({
        path: imageData,
        albumIdentifier: album.identifier,
        fileName
      });
      alert('Palette image saved to your photo gallery in the Contrast Checker album.');
      return;
    }

    const link = document.createElement('a');
    link.href = imageData;
    link.download = fileName + '.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (error) {
    console.error('Palette image export failed:', error);
    alert('The palette image could not be saved. Please try again.');
  }
}

async function exportAllPalettesBackup() {
  const backup = {
    format: 'contrast-checker-palettes',
    version: 1,
    exportedAt: new Date().toISOString(),
    savedPalettes: getSavedPalettes(),
    designerColors: readColorCollection(DESIGNER_COLORS_KEY)
  };

  if (!backup.savedPalettes.length && !backup.designerColors.length) {
    alert('There are no saved palettes or designer colors to back up yet.');
    return;
  }

  const fileName = 'Contrast-Checker-Backup-' + new Date().toISOString().slice(0, 10) + '.json';
  const fileData = JSON.stringify(backup, null, 2);

  try {
    const filesystem = window.Capacitor?.Plugins?.Filesystem;
    if (window.Capacitor?.isNativePlatform?.() && filesystem?.writeFile) {
      await filesystem.writeFile({
        path: 'Contrast Checker/' + fileName,
        data: fileData,
        directory: 'DOCUMENTS',
        encoding: 'utf8',
        recursive: true
      });
      alert('Backup saved in your phone’s Documents folder, inside Contrast Checker.');
      return;
    }

    const blob = new Blob([fileData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Palette backup export failed:', error);
    alert('The backup file could not be saved. Please try again.');
  }
}

function importPalettesBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const backup = JSON.parse(String(reader.result || ''));
      if (backup.format !== 'contrast-checker-palettes' || backup.version !== 1 ||
          !Array.isArray(backup.savedPalettes) || !Array.isArray(backup.designerColors)) {
        throw new Error('This is not a supported Contrast Checker backup file.');
      }

      const validPalettes = backup.savedPalettes.filter(palette =>
        palette && typeof palette.name === 'string' &&
        Array.isArray(palette.colors) &&
        palette.colors.length >= 2 && palette.colors.length <= 12 &&
        palette.colors.every(color => typeof color === 'string' && /^#[0-9A-F]{6}$/i.test(color))
      );

      const existing = getSavedPalettes();
      const existingIds = new Set(existing.map(palette => palette.id).filter(Boolean));
      const imported = validPalettes
        .filter(palette => !palette.id || !existingIds.has(palette.id))
        .map(palette => ({
          ...palette,
          id: palette.id || ('imported-' + Date.now() + '-' + Math.random().toString(16).slice(2)),
          name: palette.name.trim().slice(0, 40),
          colors: palette.colors.map(color => color.toUpperCase())
        }))
        .filter(palette => palette.name);

      const currentDesignerColors = readColorCollection(DESIGNER_COLORS_KEY);
      const importedDesignerColors = backup.designerColors.filter(color =>
        typeof color === 'string' && /^#[0-9A-F]{6}$/i.test(color)
      ).map(color => color.toUpperCase());
      const mergedDesignerColors = [...new Set([...importedDesignerColors, ...currentDesignerColors])].slice(0, MAX_DESIGNER_COLORS);

      localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify([...imported, ...existing]));
      localStorage.setItem(DESIGNER_COLORS_KEY, JSON.stringify(mergedDesignerColors));
      renderSavedPalettes();
      renderDesignerColorCollections();
      alert('Backup restored. ' + imported.length + ' palette(s) and ' +
        Math.max(0, mergedDesignerColors.length - currentDesignerColors.length) +
        ' designer color(s) added.');
    } catch (error) {
      console.error('Palette backup import failed:', error);
      alert(error.message || 'This backup file could not be imported.');
    }
  };
  reader.onerror = () => alert('The backup file could not be read.');
  reader.readAsText(file);
}

function resetApp() {
  textColorPicker.value = '#007BFF';
  textHexInput.value = '#007BFF';
  bgColorPicker.value = '#FFFFFF';
  bgHexInput.value = '#FFFFFF';

  canvasContainer.classList.add('hidden');
  paletteResults.classList.add('hidden');
  imageUpload.value = '';
  uploadedImageName = '';
  currentPalettes = [];
  updatePaletteEmptyState();
  renderDesignerColorCollections();

  setSampleTarget('text');
  updateContrast();
}

// Initial Run
updateContrast();
renderSavedPalettes();