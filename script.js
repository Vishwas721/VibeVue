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

  // Convert canvas to data URL
  const dataURL = canvas.toDataURL('image/png');

  // Create a temporary anchor and click it to start download
  const a = document.createElement('a');
  a.href = dataURL;
  a.download = 'edited-image.png';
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