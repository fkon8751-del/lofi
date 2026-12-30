(() => {
  const root = document.documentElement;
  const page = document.querySelector("#anniversary-page");
  const intro = document.querySelector("#lily-intro");
  const introArt = intro.querySelector(".lily-intro-art");
  const introStart = intro.querySelector(".intro-start");
  const canvas = document.querySelector("#lily-intro-canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    root.classList.remove("lily-intro-pending");
    return;
  }

  const bloomButton = document.querySelector("#bloom-button");
  const heading = document.querySelector("#anniversary-title");
  const message = document.querySelector("#bloom-message");
  const viewport = { width: 0, height: 0, pixelRatio: 1 };

  const sceneWidth = 560;
  const sceneHeight = 650;
  const framingWidth = 500;
  const sceneDuration = 5100;
  const growthDuration = 8500;
  const bloomHoldDuration = 2800;
  const flowerFadeDuration = 460;
  const pageFadeDuration = 1850;
  const sceneRate = sceneDuration / growthDuration;
  const stem = [[280, 610], [245, 505], [312, 401], [282, 263]];
  const base = stem[0];
  const flower = stem[3];

  const mint = {
    fill: ["#27656d8f", "#227b8b7f", "#123b4b47"],
    outline: "#7aeee08a",
    vein: "#a1f7db57",
    particles: ["#2bbcb59c", "#69e3cfb0", "#befbeaaf", "#3ecfdd83"],
  };
  const orchid = {
    fill: ["#b4468065", "#b34d916a", "#b254a752"],
    outline: "#ffb0e3a3",
    vein: "#ffc1e783",
    particles: ["#ee64ad8c", "#ffa4d487", "#fff0fac9", "#ffb2e782"],
  };
  const blush = {
    fill: ["#c33c6b92", "#be507c8e", "#c2659f63"],
    outline: "#ffc8e7ba",
    vein: "#ffc4dd86",
    particles: ["#ee6c9f9c", "#ffa9ce9e", "#fff3e9cc", "#ffb1d6a3"],
  };

  let seed = 4179;
  let animationFrame = 0;
  let holdTimer = 0;
  let fadeAnimations = [];
  let elapsed = 0;
  let lastFrame = null;
  let replaying = false;
  let introRun = 0;

  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function clamp(value) {
    return Math.min(1, Math.max(0, value));
  }

  function smooth(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  function phase(time, start, length) {
    return smooth((time - start) / length);
  }

  function mix(from, to, weight) {
    return from + (to - from) * weight;
  }

  function pointOn(curve, t) {
    const u = 1 - t;
    const a = u ** 3;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t ** 3;

    return [
      a * curve[0][0] + b * curve[1][0] + c * curve[2][0] + d * curve[3][0],
      a * curve[0][1] + b * curve[1][1] + c * curve[2][1] + d * curve[3][1],
    ];
  }

  function surfacePoint(curve, width, t, side, leaf) {
    const [x, y] = pointOn(curve, t);
    const [beforeX, beforeY] = pointOn(curve, Math.max(0, t - .005));
    const [afterX, afterY] = pointOn(curve, Math.min(1, t + .005));
    const tangentX = afterX - beforeX;
    const tangentY = afterY - beforeY;
    const length = Math.hypot(tangentX, tangentY) || 1;
    const taper = Math.sin(Math.PI * t) ** (leaf ? 1.02 : .85);
    const offset = side * width * taper * (leaf ? 1.1 - .5 * t : .69 + .53 * t);

    return [x - tangentY * offset / length, y + tangentX * offset / length];
  }

  function makeRibbon(curve, width, palette, leaf, foldOffset = 0) {
    const origin = curve[0];
    const tip = curve[3];
    const segments = 32;
    const outline = [];
    const veins = [-.45, 0, .45].map(() => []);
    const dots = [[], [], [], []];

    function sample(t, side) {
      const [x, y] = surfacePoint(curve, width, t, side, leaf);
      const foldWidth = .095 + .075 * Math.sin(Math.PI * t);
      return {
        x, y,
        foldedX: origin[0] + (x - origin[0]) * foldWidth + foldOffset * Math.sin(Math.PI * t),
        foldedY: origin[1] - t * (123 + foldOffset) + side * 11 * Math.sin(Math.PI * t),
      };
    }

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      outline.push(sample(t, -1));
      veins.forEach((vein, index) => vein.push(sample(t * .94, [-.42, 0, .42][index] * (1 - .4 * t))));
    }
    for (let i = segments; i >= 0; i -= 1) {
      outline.push(sample(i / segments, 1));
    }

    const density = leaf ? 180 : 615;
    for (let i = 0; i < density; i += 1) {
      const t = .04 + random() * .92;
      const edge = i % 5 === 0;
      const side = edge ? (random() < .5 ? -1 : 1) * (.9 + random() * .075) : random() * 1.84 - .92;
      const sparkle = edge && random() > .55;
      const point = sample(t, side);
      point.size = sparkle ? 1.1 + random() * 1.12 : .48 + random() * 1.26;
      dots[sparkle ? 2 : i % 4].push(point);
    }

    return { origin, tip, outline, veins, dots, palette };
  }

  function makeLeaf(t, tip, firstHandle, secondHandle, width) {
    return { t, ribbon: makeRibbon([pointOn(stem, t), firstHandle, secondHandle, tip], width, mint, true) };
  }

  const leaves = [
    makeLeaf(.20, [177, 506], [236, 522], [203, 506], 20),
    makeLeaf(.31, [398, 466], [318, 483], [356, 452], 23),
    makeLeaf(.42, [146, 441], [238, 459], [193, 426], 24),
    makeLeaf(.54, [426, 388], [332, 403], [384, 367], 27),
    makeLeaf(.65, [167, 362], [242, 378], [205, 347], 22),
    makeLeaf(.75, [373, 322], [321, 343], [350, 308], 17),
    makeLeaf(.84, [218, 315], [273, 323], [234, 300], 13),
  ];

  // The curved centerlines and wider shoulders give each of the six petals its own shape.
  const petals = [
    makeRibbon([flower, [260, 209], [272, 129], [301, 97]], 53, orchid, false, -8),
    makeRibbon([flower, [220, 211], [159, 128], [87, 154]], 57, orchid, false, -4),
    makeRibbon([flower, [333, 204], [399, 118], [487, 136]], 61, orchid, false, 0),
    makeRibbon([flower, [232, 252], [172, 283], [97, 331]], 54, blush, false, 3),
    makeRibbon([flower, [343, 251], [421, 255], [470, 324]], 59, blush, false, 7),
    makeRibbon([flower, [263, 294], [311, 345], [290, 392]], 51, blush, false, 11),
  ];

  const roots = Array.from({ length: 11 }, (_, i) => {
    const spread = (i - 5) / 5;
    const length = 30 + random() * 48;
    return [
      base,
      [280 + spread * 17, 610 + random() * 13],
      [280 + spread * length * .55, 621 + random() * 12],
      [280 + spread * length, 624 + random() * 14],
    ];
  });

  const stamens = [
    [flower, [257, 238], [231, 221], [210, 193]],
    [flower, [261, 233], [252, 200], [250, 174]],
    [flower, [289, 232], [278, 188], [283, 157]],
    [flower, [308, 232], [305, 182], [321, 170]],
    [flower, [321, 232], [333, 185], [354, 174]],
    [flower, [316, 245], [352, 227], [369, 205]],
  ];

  const motes = Array.from({ length: 148 }, () => {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random());
    return {
      x: 280 + Math.cos(angle) * distance * 253,
      y: 327 + Math.sin(angle) * distance * 303,
      size: .55 + random() * 1.5,
      light: .16 + random() * .7,
      angle,
      warm: random() > .41,
    };
  });

  const stemDust = Array.from({ length: 355 }, (_, index) => {
    const t = index / 355;
    const [x, y] = pointOn(stem, t);
    const spread = 3 + 5 * (1 - t);
    return {
      t,
      x: x + (random() - .5) * spread * 2,
      y: y + (random() - .5) * 6,
      size: .55 + random() * 1.3,
    };
  });

  function glow(x, y, radius, color, strength) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    context.globalAlpha = strength;
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.globalAlpha = 1;
  }

  function curveStroke(curve, progress, color, width) {
    const segments = Math.ceil(progress * 40);
    if (segments < 1) return;
    context.beginPath();
    context.moveTo(...curve[0]);
    for (let step = 1; step <= segments; step += 1) {
      context.lineTo(...pointOn(curve, progress * step / segments));
    }
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  }

  function drawRibbon(ribbon, size, opening) {
    if (size <= .005) return;

    const { origin, tip, outline, veins, dots, palette } = ribbon;
    const unfolded = opening === 1;

    function plot(path, close) {
      context.beginPath();
      path.forEach((point, index) => {
        const x = unfolded ? point.x : mix(point.foldedX, point.x, opening);
        const y = unfolded ? point.y : mix(point.foldedY, point.y, opening);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      if (close) context.closePath();
    }

    context.save();
    context.translate(origin[0], origin[1]);
    context.scale(size, size);
    context.translate(-origin[0], -origin[1]);
    context.globalAlpha = Math.min(1, size * 1.75);

    const endX = mix(origin[0] + 10, tip[0], opening);
    const endY = mix(origin[1] - 126, tip[1], opening);
    const fill = context.createLinearGradient(origin[0], origin[1], endX, endY);
    palette.fill.forEach((color, index) => fill.addColorStop(index / 2, color));

    plot(outline, true);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = palette.outline;
    context.lineWidth = .8;
    context.stroke();

    context.strokeStyle = palette.vein;
    context.lineWidth = .55;
    veins.forEach((vein) => {
      plot(vein, false);
      context.stroke();
    });

    context.globalCompositeOperation = "lighter";
    dots.forEach((group, index) => {
      context.fillStyle = palette.particles[index];
      group.forEach((point) => {
        const x = unfolded ? point.x : mix(point.foldedX, point.x, opening);
        const y = unfolded ? point.y : mix(point.foldedY, point.y, opening);
        context.fillRect(x, y, point.size, point.size);
      });
    });
    context.restore();
  }

  function drawAtmosphere(time, bloom) {
    const awake = phase(time, 200, 850);
    if (awake === 0) return;
    glow(282, 249, 226, "#a634805c", bloom * .65);
    glow(281, 463, 180, "#17869024", awake * .7);

    for (const mote of motes) {
      const shimmer = .6 + .4 * Math.sin(mote.angle * 3 + time / 680);
      const x = mote.x + Math.sin(mote.angle + time / 1630) * 4;
      const y = mote.y + Math.cos(mote.angle + time / 1920) * 5;
      context.globalAlpha = mote.light * shimmer * awake * (mote.warm ? .25 + bloom * .7 : .62);
      context.fillStyle = mote.warm ? "#ffd2de" : "#8eefe0";
      context.fillRect(x, y, mote.size, mote.size);
    }
    context.globalAlpha = 1;

    const sparkles = [[109, 238, 5], [440, 235, 8], [401, 90, 6], [150, 129, 4], [372, 415, 4], [153, 547, 5]];
    sparkles.forEach(([x, y, size], index) => {
      const shine = bloom * (.64 + .36 * Math.sin(index + time / 495));
      if (shine <= .02) return;
      glow(x, y, size * 3, "#ffacd957", shine);
      context.globalAlpha = shine;
      context.strokeStyle = index % 2 === 0 ? "#fff5db" : "#f5b9e7";
      context.lineWidth = .7;
      context.beginPath();
      context.moveTo(x - size * .6, y);
      context.lineTo(x + size * .6, y);
      context.moveTo(x, y - size);
      context.lineTo(x, y + size);
      context.stroke();
      context.globalAlpha = 1;
    });
  }

  function drawStem(time) {
    const spark = phase(time, 0, 350);
    const growth = clamp((time - 310) / 2460);
    const rootsGrowing = phase(time, 220, 1040);

    glow(base[0], base[1], 30, "#45c4ffad", spark * (.85 - growth * .45));
    glow(base[0], base[1], 8, "#edddff", spark * (.92 - growth * .44));
    roots.forEach((root, index) => {
      curveStroke(root, rootsGrowing, index % 2 ? "#955bce66" : "#458fd49a", .7);
    });

    curveStroke(stem, growth, "#44ced329", 13);
    curveStroke(stem, growth, "#41ded16b", 5);
    curveStroke(stem, growth, "#b1ffe2af", 1.3);

    context.fillStyle = "#9eecf0ae";
    for (const dot of stemDust) {
      if (dot.t > growth) break;
      if (dot.t === 0 && growth === 0) continue;
      context.fillRect(dot.x, dot.y, dot.size, dot.size);
    }
    if (growth > 0 && growth < 1) {
      const tip = pointOn(stem, growth);
      glow(tip[0], tip[1], 12, "#a5faee", .8);
    }

    leaves.forEach(({ t, ribbon }) => {
      drawRibbon(ribbon, phase(time, 310 + t * 2460, 770), 1);
    });
  }

  function drawFlower(time) {
    const bud = phase(time, 2300, 760);
    const opening = phase(time, 3070, 1600);
    if (bud === 0) return;

    glow(flower[0], flower[1] - 53 * (1 - opening), 77, "#f677ac91", bud * (.56 + opening * .21));
    petals.forEach((petal, index) => {
      const unfold = phase(time, 3000 + index * 66, 1520);
      drawRibbon(petal, bud, unfold);
    });

    const center = phase(time, 3520, 1060);
    if (center === 0) return;

    glow(flower[0], flower[1], 35, "#fff293d4", center * .92);
    stamens.forEach((stamen, index) => {
      const reach = phase(time, 3550 + index * 46, 891);
      curveStroke(stamen, reach, "#ffd7845f", 4.6);
      curveStroke(stamen, reach, "#fff2b8ce", 1.35);
      if (reach <= .2) return;
      const [x, y] = pointOn(stamen, reach);
      glow(x, y, 11.5, "#ffd579cc", reach);
      context.save();
      context.translate(x, y);
      context.rotate(index * .24 - .8);
      context.fillStyle = "#ffe7a0";
      context.beginPath();
      context.ellipse(0, 0, 1.75, 3.5, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  }

  function paint(time) {
    const { width, height, pixelRatio } = viewport;
    if (!width || !height) return;

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const scale = Math.min(width / framingWidth, height / sceneHeight);
    context.translate((width - sceneWidth * scale) / 2, (height - sceneHeight * scale) / 2);
    context.scale(scale, scale);
    context.lineCap = "round";
    context.lineJoin = "round";

    drawAtmosphere(time, phase(time, 2800, 1700));
    drawStem(time);
    drawFlower(time);
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (viewport.width === width && viewport.height === height && viewport.pixelRatio === pixelRatio) return;

    Object.assign(viewport, { width, height, pixelRatio });
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    paint(elapsed);
  }

  function closeIntro() {
    if (intro.hidden) return;
    cancelAnimationFrame(animationFrame);
    clearTimeout(holdTimer);
    const restoreFocus = replaying || intro.contains(document.activeElement);

    intro.hidden = true;
    introStart.hidden = true;
    fadeAnimations.forEach((animation) => animation.cancel());
    fadeAnimations = [];
    intro.classList.remove("is-leaving");
    root.classList.remove("lily-intro-active", "lily-intro-locked", "lily-intro-pending");
    page.inert = false;

    if (replaying) message.textContent = "For you, in every season.";
    if (restoreFocus) {
      const target = replaying ? bloomButton : heading;
      target.focus({ preventScroll: true });
    }
    replaying = false;
  }

  function revealPage() {
    if (intro.hidden || intro.classList.contains("is-leaving")) return;
    if (typeof intro.animate !== "function") {
      closeIntro();
      return;
    }

    if (intro.contains(document.activeElement)) intro.focus({ preventScroll: true });
    intro.classList.add("is-leaving");
    window.scrollTo({ top: 0, behavior: "instant" });
    root.classList.remove("lily-intro-active");

    const opacity = [{ opacity: 1 }, { opacity: 0 }];
    const flowerFade = { duration: flowerFadeDuration, easing: "ease-out", fill: "both" };
    const pageFade = intro.animate(opacity, {
      duration: pageFadeDuration,
      delay: flowerFadeDuration,
      easing: "cubic-bezier(.42, 0, .25, 1)",
      fill: "both",
    });
    fadeAnimations = [introArt.animate(opacity, flowerFade), pageFade];

    pageFade.finished.then(() => {
      if (fadeAnimations.includes(pageFade)) closeIntro();
    }, () => {});
  }

  function step(now) {
    if (lastFrame !== null) {
      const frameTime = Math.min(now - lastFrame, 85);
      elapsed = Math.min(elapsed + frameTime * sceneRate, sceneDuration);
    }
    lastFrame = now;
    paint(elapsed);

    if (elapsed === sceneDuration) {
      holdTimer = setTimeout(revealPage, bloomHoldDuration);
    } else {
      animationFrame = requestAnimationFrame(step);
    }
  }

  async function startBloom(waitForPermission) {
    const run = introRun;
    const allowed = await window.anniversarySoundtrack.start();
    if (intro.hidden || run !== introRun) return;

    if (!allowed && waitForPermission) {
      introStart.hidden = false;
      introStart.focus({ preventScroll: true });
      return;
    }

    animationFrame = requestAnimationFrame(step);
  }

  function play(replay) {
    if (!intro.hidden) return;
    introRun += 1;
    replaying = replay;
    elapsed = 0;
    lastFrame = null;
    message.textContent = "";
    page.inert = true;
    root.classList.add("lily-intro-active", "lily-intro-locked");
    root.classList.remove("lily-intro-pending");

    intro.hidden = false;
    // The first paint may reuse the same canvas dimensions as the previous replay.
    resize();
    paint(0);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (replay) intro.focus({ preventScroll: true });
    startBloom(true);
  }

  bloomButton.hidden = false;
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(introArt);

  intro.addEventListener("click", () => {
    if (introStart.hidden) return;
    if (document.activeElement === introStart) intro.focus({ preventScroll: true });
    introStart.hidden = true;
    startBloom(false);
  });
  bloomButton.addEventListener("click", () => play(true));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !intro.hidden) closeIntro();
  });

  if (!window.location.hash || window.location.hash === "#top") {
    play(false);
  } else {
    root.classList.remove("lily-intro-pending");
  }
})();
