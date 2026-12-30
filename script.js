const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const petalShower = document.querySelector(".petal-shower");

function showerPetals(count) {
  if (reducedMotion.matches) return;
  const petals = document.createDocumentFragment();

  for (let index = 0; index < count; index += 1) {
    const petal = document.createElement("span");
    petal.className = "falling-petal";
    petal.style.setProperty("--start", (index / count * 100 + Math.random() * 3) + "%");
    petal.style.setProperty("--size", (8 + Math.random() * 12) + "px");
    petal.style.setProperty("--drift", (Math.random() * 230 - 115) + "px");
    petal.style.setProperty("--turn", Math.round(Math.random() * 360) + "deg");
    petal.style.setProperty("--duration", (2.5 + Math.random() * 2) + "s");
    petal.style.setProperty("--delay", (Math.random() * 0.9) + "s");
    petal.addEventListener("animationend", () => petal.remove(), { once: true });
    petals.append(petal);
  }

  petalShower.replaceChildren(petals);
}

const memoryStrip = document.querySelector(".memory-strip");
const memoryThumbs = Array.from(memoryStrip.querySelectorAll(".memory-thumb"));
const memoryFeature = document.querySelector(".memory-feature");
const memoryPhotoButton = document.querySelector(".memory-photo");
const memoryPhoto = memoryPhotoButton.querySelector("img");
const memoryNarration = document.querySelector(".memory-narration");
const memoryTitle = document.querySelector(".memory-title");
const memoryStory = document.querySelector(".memory-story");
const memoryCount = document.querySelector(".memory-count");
const memoryDialog = document.querySelector(".memory-dialog");
const dialogPhoto = document.querySelector(".dialog-photo");
const dialogTitle = document.querySelector("#dialog-title");
const dialogStory = document.querySelector(".dialog-story");
const dialogIndex = document.querySelector(".dialog-index");
const slideshowButton = document.querySelector("#memory-slideshow");
const slideshowLabel = slideshowButton.querySelector(".slideshow-label");
const slideshowProgress = document.querySelector(".slideshow-progress");
const slideDuration = 4200;
const photoRequests = new WeakMap();
let activeMemory = 0;
let memoryTrigger = memoryPhotoButton;
let slideshowTimer = 0;

const bloomOutline = Array.from({ length: 72 }, (_, index) => {
  const angle = index / 72 * Math.PI * 2;
  const petalRadius = .7 + .3 * Math.cos(angle * 6);
  return [Math.cos(angle) * petalRadius, Math.sin(angle) * petalRadius];
});

function bloomMask(radius, direction) {
  const center = direction > 0 ? 62 : 38;
  return "polygon(" + bloomOutline.map(([x, y]) => (
    (center + radius * x).toFixed(2) + "% " + (50 + radius * y).toFixed(2) + "%"
  )).join(", ") + ")";
}

function setMemoryImage(photo, source, alt) {
  photo.src = source;
  photo.alt = alt;
  photo.parentElement.style.setProperty("--photo-backdrop", "url(" + JSON.stringify(source) + ")");
}

async function paintMemoryPhoto(photo, source, alt, direction = 0) {
  photoRequests.get(photo)?.reveal?.cancel();
  const request = {};
  photoRequests.set(photo, request);

  if (!direction || photo.src === source) {
    setMemoryImage(photo, source, alt);
    return;
  }

  const next = new Image();
  next.src = source;
  try {
    await next.decode();
  } catch {
    // A decode failure can still fall back to the browser's normal image load.
  }
  if (photoRequests.get(photo) !== request) return;

  if (next.naturalWidth && photo.naturalWidth) {
    const previous = photo.cloneNode();
    previous.className = "gallery-ghost";
    previous.alt = "";
    previous.setAttribute("aria-hidden", "true");
    photo.before(previous);

    const gentle = reducedMotion.matches;
    request.reveal = photo.animate([
      { clipPath: bloomMask(5, direction), opacity: .62, transform: gentle ? "none" : "scale(1.065)" },
      { clipPath: bloomMask(190, direction), opacity: 1, transform: "none" },
    ], { duration: gentle ? 520 : 690, easing: "cubic-bezier(.3, .12, .22, 1)" });

    request.reveal.finished.then(() => previous.remove(), () => previous.remove());
  }

  setMemoryImage(photo, source, alt);
}

function renderMemoryDialog(direction = 0) {
  const thumb = memoryThumbs[activeMemory];
  dialogTitle.textContent = thumb.dataset.title;
  dialogStory.textContent = thumb.dataset.story;
  dialogIndex.textContent = (activeMemory + 1) + " of " + memoryThumbs.length;
  paintMemoryPhoto(dialogPhoto, thumb.querySelector("img").src, thumb.dataset.alt, direction);
}

function keepThumbnailVisible(thumb) {
  const strip = memoryStrip.getBoundingClientRect();
  const item = thumb.getBoundingClientRect();
  if (item.left < strip.left || item.right > strip.right) {
    const left = memoryStrip.scrollLeft + item.left - strip.left - (strip.width - item.width) / 2;
    memoryStrip.scrollTo({ left, behavior: reducedMotion.matches ? "instant" : "smooth" });
  }
}

function selectMemory(index) {
  const count = memoryThumbs.length;
  const next = (index + count) % count;
  if (next === activeMemory) return;
  const direction = Math.sign(index - activeMemory);
  memoryThumbs[activeMemory].setAttribute("aria-pressed", "false");
  activeMemory = next;
  const thumb = memoryThumbs[next];
  const { title, story, alt } = thumb.dataset;

  thumb.setAttribute("aria-pressed", "true");
  memoryPhotoButton.setAttribute("aria-label", "Enlarge photo: " + title);
  memoryTitle.textContent = title;
  memoryStory.textContent = story;
  memoryCount.textContent = "Memory " + String(next + 1).padStart(2, "0") + " / " + String(count).padStart(2, "0");
  keepThumbnailVisible(thumb);
  paintMemoryPhoto(memoryPhoto, thumb.querySelector("img").src, alt, memoryDialog.open ? 0 : direction);

  if (memoryDialog.open) {
    renderMemoryDialog(direction);
  } else {
    memoryNarration.getAnimations().forEach((animation) => animation.cancel());
    memoryNarration.animate([
      { opacity: .35, transform: reducedMotion.matches ? "none" : "translateX(" + direction * 8 + "px)" },
      { opacity: 1, transform: "none" },
    ], { duration: 410, easing: "ease-out" });
  }
}

function updateSlideshowProgress() {
  slideshowProgress.getAnimations().forEach((animation) => animation.cancel());
  if (slideshowTimer) {
    slideshowProgress.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { duration: slideDuration, fill: "forwards" });
  }
}

function stopSlideshow() {
  if (!slideshowTimer) return;
  clearInterval(slideshowTimer);
  slideshowTimer = 0;
  slideshowButton.setAttribute("aria-pressed", "false");
  slideshowLabel.textContent = "Play slideshow";
  memoryFeature.classList.remove("is-playing");
  updateSlideshowProgress();
}

slideshowButton.addEventListener("click", () => {
  if (slideshowTimer) {
    stopSlideshow();
    return;
  }

  slideshowButton.setAttribute("aria-pressed", "true");
  slideshowLabel.textContent = "Pause slideshow";
  memoryFeature.classList.add("is-playing");
  slideshowTimer = setInterval(() => {
    selectMemory(activeMemory + 1);
    updateSlideshowProgress();
  }, slideDuration);
  updateSlideshowProgress();
});

new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting || !slideshowTimer) return;
  const { top, bottom } = memoryFeature.getBoundingClientRect();
  if (bottom <= 0 || top >= window.innerHeight) stopSlideshow();
}).observe(memoryFeature);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSlideshow();
});

function chooseMemory(index) {
  stopSlideshow();
  selectMemory(index);
}

memoryThumbs.forEach((thumb, index) => {
  thumb.addEventListener("click", () => chooseMemory(index));
  thumb.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    chooseMemory(index + (event.key === "ArrowLeft" ? -1 : 1));
    memoryThumbs[activeMemory].focus({ preventScroll: true });
  });
});

document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => chooseMemory(activeMemory + Number(button.dataset.step)));
});

function openMemory(trigger, index = activeMemory) {
  chooseMemory(index);
  memoryTrigger = trigger;
  renderMemoryDialog();
  memoryDialog.showModal();
  document.body.classList.add("dialog-open");
}

memoryPhotoButton.addEventListener("click", () => openMemory(memoryPhotoButton));
document.querySelectorAll("[data-collage-memory]").forEach((tile) => {
  tile.addEventListener("click", () => openMemory(tile, Number(tile.dataset.collageMemory)));
});
document.querySelector(".dialog-close").addEventListener("click", () => memoryDialog.close());
document.querySelector(".dialog-prev").addEventListener("click", () => chooseMemory(activeMemory - 1));
document.querySelector(".dialog-next").addEventListener("click", () => chooseMemory(activeMemory + 1));
memoryDialog.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  chooseMemory(activeMemory + (event.key === "ArrowLeft" ? -1 : 1));
});
memoryDialog.addEventListener("click", (event) => {
  if (event.target === memoryDialog) memoryDialog.close();
});
memoryDialog.addEventListener("close", () => {
  document.body.classList.remove("dialog-open");
  memoryTrigger.focus({ preventScroll: true });
});

function enablePhotoSwipe(surface) {
  let start;
  surface.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  surface.addEventListener("touchend", (event) => {
    const end = event.changedTouches[0];
    if (!start || !end) return;
    const horizontal = end.clientX - start.clientX;
    const vertical = end.clientY - start.clientY;
    start = null;
    if (Math.abs(horizontal) > 50 && Math.abs(horizontal) > Math.abs(vertical)) {
      event.preventDefault();
      chooseMemory(activeMemory + (horizontal > 0 ? -1 : 1));
    }
  });
  surface.addEventListener("touchcancel", () => { start = null; });
}

enablePhotoSwipe(memoryPhotoButton);
enablePhotoSwipe(dialogPhoto.parentElement);

const petalButtons = Array.from(document.querySelectorAll(".petal-button"));
const petalNote = document.querySelector(".petal-note");
const petalTitle = document.querySelector("#petal-title");
const petalMessage = document.querySelector("#petal-message");
const petalProgress = document.querySelector("#petal-discovery");
const openedPetals = new Set();
let selectedPetal;

petalButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedPetal?.setAttribute("aria-pressed", "false");
    selectedPetal = button;
    button.setAttribute("aria-pressed", "true");
    button.classList.add("is-opened");
    openedPetals.add(button);
    petalTitle.textContent = button.dataset.title;
    petalMessage.textContent = button.dataset.note;
    petalProgress.textContent = openedPetals.size + " of " + petalButtons.length + " opened";

    if (!reducedMotion.matches) {
      petalNote.animate([{ opacity: .63 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    }
  });
});

const envelope = document.querySelector("#envelope");
const envelopeLabel = document.querySelector("#envelope-label");

envelope.addEventListener("toggle", () => {
  envelopeLabel.textContent = envelope.open ? "Fold the letter" : "Break the seal";
});

const surprise = document.querySelector("#surprise-button");
const surpriseMessage = document.querySelector("#surprise-message");

surprise.addEventListener("click", () => {
  if (surpriseMessage.hidden) {
    surpriseMessage.hidden = false;
    surpriseMessage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 550, easing: "ease-out" });
    surprise.setAttribute("aria-expanded", "true");
    surprise.firstChild.textContent = "More petals ";
  }
  showerPetals(35);
});

const song = document.querySelector("#anniversary-audio");
const player = document.querySelector(".player");
const progress = document.querySelector("#track-progress");
const elapsed = document.querySelector("#elapsed");
const duration = document.querySelector("#duration");

function formatTime(seconds) {
  const time = Math.floor(seconds);
  return Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
}

function renderPlayback() {
  player.classList.toggle("is-playing", !song.paused && !song.ended);
}

function renderTime() {
  const hasDuration = Number.isFinite(song.duration) && song.duration > 0;
  progress.disabled = !hasDuration;
  progress.max = hasDuration ? song.duration : 1;
  progress.value = song.currentTime;
  progress.style.setProperty("--progress", hasDuration ? song.currentTime / song.duration * 100 + "%" : "0%");
  elapsed.textContent = formatTime(song.currentTime);
  duration.textContent = hasDuration ? formatTime(song.duration) : "–:––";
  progress.setAttribute("aria-valuetext", hasDuration ? elapsed.textContent + " of " + duration.textContent : "Unavailable");
}

["play", "pause", "ended"].forEach((event) => song.addEventListener(event, renderPlayback));
["loadedmetadata", "durationchange", "timeupdate"].forEach((event) => song.addEventListener(event, renderTime));
progress.addEventListener("input", () => {
  song.currentTime = progress.valueAsNumber;
  renderTime();
});
renderPlayback();
renderTime();
