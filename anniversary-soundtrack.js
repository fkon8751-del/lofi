(() => {
  const audio = document.querySelector("#anniversary-audio");
  if (!audio) return;

  const controls = [...document.querySelectorAll("[data-audio-toggle]")];
  const status = document.querySelector("#audio-status");
  const carry = new URLSearchParams(location.search);
  const position = Number(carry.get("song-position"));
  let automaticPlayback = carry.get("song-paused") !== "1";

  function restorePosition() {
    if (position > 0 && Number.isFinite(position) && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(position, Math.max(0, audio.duration - .05));
    }
  }

  if (audio.readyState >= 1) restorePosition();
  else audio.addEventListener("loadedmetadata", restorePosition, { once: true });

  function renderControls() {
    const playing = !audio.paused && !audio.ended;
    const label = playing ? "Pause our song" : "Play our song";
    for (const button of controls) {
      button.classList.toggle("is-playing", playing);
      const text = button.querySelector("[data-audio-label]");
      if (text) text.textContent = label;
      else button.setAttribute("aria-label", label);
    }
  }

  function showError() {
    if (!status) return;
    status.textContent = "The song is unavailable right now.";
    status.hidden = false;
  }

  async function start() {
    if (!automaticPlayback || !audio.paused) return true;
    try {
      await audio.play();
      if (status) status.hidden = true;
      return true;
    } catch (error) {
      if (error.name === "NotAllowedError") return false;
      if (error.name !== "AbortError") showError();
      return true;
    }
  }

  function playOnInteraction(event) {
    if (!event.isTrusted || event.target?.closest?.("[data-audio-toggle], .lily-intro")) return;
    start();
  }

  // Separate local HTML documents resume the recording at the last position.
  function openPage(event) {
    const link = event.target?.closest?.("[data-soundtrack-link]");
    if (!link) {
      playOnInteraction(event);
      return;
    }

    const destination = new URL(link.href);
    if (audio.currentTime > 0) destination.searchParams.set("song-position", audio.currentTime.toFixed(2));
    else destination.searchParams.delete("song-position");
    if (!automaticPlayback) destination.searchParams.set("song-paused", "1");
    else destination.searchParams.delete("song-paused");
    link.href = destination.href;
  }

  document.addEventListener("click", openPage, { capture: true });
  document.addEventListener("keydown", playOnInteraction, { capture: true });

  for (const button of controls) {
    button.addEventListener("click", () => {
      if (!audio.paused) {
        automaticPlayback = false;
        audio.pause();
        return;
      }
      automaticPlayback = true;
      if (audio.ended) audio.currentTime = 0;
      start();
    });
  }

  ["play", "pause", "ended"].forEach((event) => audio.addEventListener(event, renderControls));
  audio.addEventListener("error", showError);
  if (audio.error) showError();
  renderControls();

  window.anniversarySoundtrack = { start };
  const startsWithBloom = audio.hasAttribute("data-sync-intro") && (!location.hash || location.hash === "#top");
  if (!startsWithBloom) start();
})();
