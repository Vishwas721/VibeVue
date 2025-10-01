// Element selection
const canvas = document.getElementById('image-canvas');
const ctx = canvas.getContext('2d');

const imageLoader = document.getElementById('image-loader');

const grayscaleBtn = document.getElementById('grayscale-btn');
const sepiaBtn = document.getElementById('sepia-btn');
const invertBtn = document.getElementById('invert-btn');

const brightnessSlider = document.getElementById('brightness-slider');
const contrastSlider = document.getElementById('contrast-slider');
const saturationSlider = document.getElementById('saturation-slider');

const brightnessVal = document.getElementById('brightness-val');
const contrastVal = document.getElementById('contrast-val');
const saturationVal = document.getElementById('saturation-val');

const textInput = document.getElementById('text-input');
const fontSelect = document.getElementById('font-select');
const fontSizeInput = document.getElementById('font-size-input');
const colorInput = document.getElementById('color-input');
const addTextBtn = document.getElementById('add-text-btn');

const resetBtn = document.getElementById('reset-btn');
const downloadBtn = document.getElementById('download-btn');

const canvasPlaceholder = document.getElementById('canvas-placeholder');

// Keep track of the original image so we can reset
let originalImage = null; // Image object
let isImageLoaded = false;

// History for undo/redo
let history = [];
let redoStack = [];

// Cropping state
let isCropping = false;
let cropStart = null;
let cropRect = null; // {x,y,w,h}
let isMouseDown = false;

// Transform buttons
const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');
const rotateLeftBtn = document.getElementById('rotate-left-btn');
const rotateRightBtn = document.getElementById('rotate-right-btn');
const flipHBtn = document.getElementById('flip-h-btn');
const flipVBtn = document.getElementById('flip-v-btn');
const cropBtn = document.getElementById('crop-btn');
const confirmCropBtn = document.getElementById('confirm-crop-btn');
const cancelCropBtn = document.getElementById('cancel-crop-btn');
const formatSelect = document.getElementById('format-select');

// ------- Image Loading (FileReader + Image object) -------
imageLoader.addEventListener('change', handleImageUpload);

function handleImageUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  // When file is read as Data URL, create image and draw it
  reader.onload = function (evt) {
    const img = new Image();
    img.onload = function () {
      originalImage = img;              // Store original image for resets
      isImageLoaded = true;

      // Set canvas size to image's natural size so we edit at full resolution
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      // Draw initial image (no filters)
      ctx.filter = 'none';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Save initial state for undo
  saveState();

      // Hide placeholder
      canvasPlaceholder.style.display = 'none';

      // Ensure any current filters are applied (useful if sliders already moved)
      applyFilters();
    };

    img.onerror = function () {
      alert('Error loading image. Try another file.');
    };

    img.src = evt.target.result;
  };

  reader.onerror = function () {
    alert('Failed to read file.');
  };

  // Read file as Data URL so it can be used as image src
  reader.readAsDataURL(file);
}

// ------- Filter Application -------
// Build a CSS filter string from slider values and preset buttons, apply to ctx, redraw
function applyFilters() {
  if (!isImageLoaded || !originalImage) return;

  // Read slider numeric values
  const brightness = Number(brightnessSlider.value); // percent
  const contrast = Number(contrastSlider.value);     // percent
  const saturation = Number(saturationSlider.value); // percent

  // Update visible labels
  brightnessVal.textContent = `${brightness}%`;
  contrastVal.textContent = `${contrast}%`;
  saturationVal.textContent = `${saturation}%`;

  // Preset toggles: check which preset buttons are active
  const presetFilters = [];
  if (grayscaleBtn.classList.contains('active')) presetFilters.push('grayscale(100%)');
  if (sepiaBtn.classList.contains('active')) presetFilters.push('sepia(100%)');
  if (invertBtn.classList.contains('active')) presetFilters.push('invert(100%)');

  // Construct single filter string. Order: brightness contrast saturate [presets]
  const filterString = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${presetFilters.join(' ')}`.trim();

  // ctx.filter affects drawing operations. Set it, clear canvas, and redraw image.
  ctx.filter = filterString || 'none';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);

  // After applying visual change, save a new state so undo can revert to it
  // But don't save continuously for slider input (too chatty) — debounce by last user action.
  // For simplicity we'll push state here; advanced optimization can debounce.
  saveState();

  // After redrawing the image, keep ctx.filter for subsequent draws if desired,
  // but commonly we want text drawn without re-applying current image filters.
  // We leave ctx.filter as-is for now; when drawing text we'll temporarily set to 'none'.
}

// Attach events for sliders and preset buttons
[brightnessSlider, contrastSlider, saturationSlider].forEach(slider => {
  slider.addEventListener('input', applyFilters);
});

// Toggle preset filters (multiple can be active)
[grayscaleBtn, sepiaBtn, invertBtn].forEach(btn => {
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    applyFilters();
  });
});

// Undo/Redo logic
function saveState() {
  if (!isImageLoaded) return;
  try {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    history.push(imageData);
    // Clear redo stack on new action
    redoStack = [];
    updateUndoRedoButtons();
  } catch (err) {
    console.warn('saveState failed', err);
  }
}

function updateUndoRedoButtons() {
  if (history.length > 1) {
    undoBtn.disabled = false;
    undoBtn.classList.remove('disabled');
  } else {
    undoBtn.disabled = true;
    undoBtn.classList.add('disabled');
  }

  if (redoStack.length > 0) {
    redoBtn.disabled = false;
    redoBtn.classList.remove('disabled');
  } else {
    redoBtn.disabled = true;
    redoBtn.classList.add('disabled');
  }
}

undoBtn.addEventListener('click', () => {
  if (history.length <= 1) return;
  const last = history.pop();
  redoStack.push(last);
  const prev = history[history.length - 1];
  if (prev) ctx.putImageData(prev, 0, 0);
  updateUndoRedoButtons();
});

redoBtn.addEventListener('click', () => {
  if (redoStack.length === 0) return;
  const state = redoStack.pop();
  history.push(state);
  ctx.putImageData(state, 0, 0);
  updateUndoRedoButtons();
});

// Transformations
function rotate(degrees) {
  if (!isImageLoaded) return;
  // Create an offscreen canvas to hold rotated image
  const radians = degrees * Math.PI / 180;
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');

  // For 90 or 270 degrees swap width/height
  const newW = (Math.abs(Math.round(Math.cos(radians))) === 1) ? canvas.width : canvas.height;
  const newH = (Math.abs(Math.round(Math.cos(radians))) === 1) ? canvas.height : canvas.width;
  off.width = newW;
  off.height = newH;

  offCtx.save();
  // Move to center
  offCtx.translate(off.width / 2, off.height / 2);
  offCtx.rotate(radians);
  // Draw the current canvas content centered
  offCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  offCtx.restore();

  // Resize main canvas and draw rotated content
  canvas.width = off.width;
  canvas.height = off.height;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(off,0,0);
  // Save this state
  saveState();
}

function flip(horizontal = true) {
  if (!isImageLoaded) return;
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  off.width = canvas.width;
  off.height = canvas.height;

  offCtx.save();
  // Translate to center and flip by scaling -1 in axis
  offCtx.translate(off.width / 2, off.height / 2);
  offCtx.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
  offCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  offCtx.restore();

  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(off, 0, 0);
  saveState();
}

rotateLeftBtn.addEventListener('click', () => rotate(-90));
rotateRightBtn.addEventListener('click', () => rotate(90));
flipHBtn.addEventListener('click', () => flip(true));
flipVBtn.addEventListener('click', () => flip(false));

// Cropping logic
cropBtn.addEventListener('click', () => {
  if (!isImageLoaded) return;
  isCropping = true;
  cropRect = null;
  cropStart = null;
  cropBtn.classList.add('active');
  confirmCropBtn.classList.remove('hidden');
  cancelCropBtn.classList.remove('hidden');
});

confirmCropBtn.addEventListener('click', () => {
  if (!cropRect) return cancelCrop();
  const {x,y,w,h} = cropRect;
  // get the pixels and resize canvas
  const imgData = ctx.getImageData(x, y, w, h);
  canvas.width = w;
  canvas.height = h;
  ctx.putImageData(imgData, 0, 0);
  // exit cropping
  isCropping = false;
  cropBtn.classList.remove('active');
  confirmCropBtn.classList.add('hidden');
  cancelCropBtn.classList.add('hidden');
  cropRect = null;
  saveState();
});

function cancelCrop() {
  // redraw last saved state
  if (history.length > 0) {
    const last = history[history.length - 1];
    canvas.width = last.width;
    canvas.height = last.height;
    ctx.putImageData(last, 0, 0);
  }
  isCropping = false;
  cropBtn.classList.remove('active');
  confirmCropBtn.classList.add('hidden');
  cancelCropBtn.classList.add('hidden');
  cropRect = null;
}

cancelCropBtn.addEventListener('click', cancelCrop);

canvas.addEventListener('mousedown', (e) => {
  if (!isCropping) return;
  isMouseDown = true;
  const rect = canvas.getBoundingClientRect();
  cropStart = {x: Math.round(e.clientX - rect.left), y: Math.round(e.clientY - rect.top)};
});

canvas.addEventListener('mousemove', (e) => {
  if (!isCropping || !isMouseDown) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.round(e.clientX - rect.left);
  const y = Math.round(e.clientY - rect.top);
  const sx = Math.min(cropStart.x, x);
  const sy = Math.min(cropStart.y, y);
  const w = Math.abs(x - cropStart.x);
  const h = Math.abs(y - cropStart.y);
  // redraw current image from last saved state then draw overlay
  if (history.length > 0) {
    const last = history[history.length - 1];
    ctx.putImageData(last, 0, 0);
  }
  // draw semi-transparent overlay
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  // clear selection area
  ctx.clearRect(sx, sy, w, h);
  // draw selection border
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 1, w - 2, h - 2);
  ctx.restore();
  cropRect = {x: sx, y: sy, w, h};
});

canvas.addEventListener('mouseup', (e) => {
  if (!isCropping) return;
  isMouseDown = false;
});

// ------- Text Overlay -------
// Add text onto the center of the canvas. Multiple clicks add more text layers.
addTextBtn.addEventListener('click', () => {
  if (!isImageLoaded || !originalImage) {
    alert('Please upload an image first.');
    return;
  }

  const text = textInput.value.trim();
  if (!text) {
    alert('Enter some text to add.');
    return;
  }

  const fontFamily = fontSelect.value || 'Poppins';
  const fontSize = Number(fontSizeInput.value) || 48;
  const color = colorInput.value || '#ffffff';

  // Draw image with filters first (so text sits on top). We'll reapply filters to ensure image is up-to-date.
  applyFilters();

  // Save and temporarily clear ctx.filter so text is not filtered
  const previousFilter = ctx.filter;
  ctx.filter = 'none';

  // Configure text styles
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `${fontSize}px ${fontFamily}`;

  // Calculate center position
  const x = canvas.width / 2;
  const y = canvas.height / 2;

  // Add subtle shadow for contrast
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = Math.max(4, fontSize * 0.08);
  ctx.shadowOffsetY = 2;

  // Draw text
  ctx.fillText(text, x, y);

  // Reset shadow and restore previous filter
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = 'transparent';
  ctx.filter = previousFilter;
});

// ------- Reset Functionality -------
resetBtn.addEventListener('click', () => {
  if (!originalImage) return;

  // Reset sliders to defaults
  brightnessSlider.value = 100;
  contrastSlider.value = 100;
  saturationSlider.value = 100;

  // Update labels
  brightnessVal.textContent = '100%';
  contrastVal.textContent = '100%';
  saturationVal.textContent = '100%';

  // Clear preset button states
  [grayscaleBtn, sepiaBtn, invertBtn].forEach(b => b.classList.remove('active'));

  // Clear any canvas filters and redraw original
  ctx.filter = 'none';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
});

// ------- Download Functionality -------
downloadBtn.addEventListener('click', () => {
  if (!isImageLoaded || !originalImage) {
    alert('Upload an image first before downloading.');
    return;
  }

  const format = formatSelect.value === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'image/jpeg' ? 'jpg' : 'png';
  const dataURL = canvas.toDataURL(format, format === 'image/jpeg' ? 0.92 : 1.0);
  const a = document.createElement('a');
  a.href = dataURL;
  a.download = `edited-image.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
});

// ------- Small UX: show/hide placeholder if image present on load from memory -------
(function initPlaceHolder() {
  if (!isImageLoaded) {
    canvasPlaceholder.style.display = 'flex';
  } else {
    canvasPlaceholder.style.display = 'none';
  }
})();