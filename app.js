(() => {
  "use strict";

  const cfg = window.JANA_CONFIG || {};
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches || cfg.visual?.reducedMotion;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const randomItem = (items, previous) => {
    if (items.length < 2) return items[0];
    let item;
    do item = items[Math.floor(Math.random() * items.length)]; while (item === previous);
    return item;
  };
  const burst = (x, y, count = 12) => {
    if (reducedMotion) return;
    window.dispatchEvent(new CustomEvent("jana-burst", { detail: { x, y, count } }));
  };

  const loader = $("#loader");
  const intro = $("#intro");
  const mainExperience = $("#mainExperience");
  const nav = $("#nav");
  const musicPlayer = $("#musicPlayer");
  const musicEmbed = $("#musicEmbed");
  const showMusicPlayerButton = $("#showMusicPlayer");
  let musicPlayerMinimized = false;
  let heartGameVisible = false;
  function updateMusicPlayerVisibility() {
    musicPlayer.classList.toggle("minimized", musicPlayerMinimized);
    musicPlayer.classList.toggle("game-visible", heartGameVisible);
    showMusicPlayerButton.classList.toggle("game-visible", heartGameVisible);
    const inaccessible = musicPlayerMinimized || heartGameVisible;
    if (inaccessible) musicPlayer.setAttribute("inert", "");
    else musicPlayer.removeAttribute("inert");
    showMusicPlayerButton.hidden = musicPlayer.hidden || !musicPlayerMinimized || heartGameVisible;
  }
  function minimizeMusicPlayer() {
    if (musicPlayer.hidden || musicPlayerMinimized) return;
    musicPlayerMinimized = true;
    updateMusicPlayerVisibility();
  }
  window.addEventListener("load", () => setTimeout(() => loader.classList.add("done"), 350));

  function startMusicFromUserGesture() {
    musicPlayer.hidden = false;
    musicPlayerMinimized = false;
    $("#musicTitle").firstChild.textContent = `${cfg.music?.title || "Music"} `;
    $("#musicSourceLink").href = cfg.music?.sourcePage || "https://audio.com";
    updateMusicPlayerVisibility();
    if (!musicEmbed.hasAttribute("src") && cfg.music?.embedUrl) {
      const embedUrl = new URL(cfg.music.embedUrl);
      embedUrl.searchParams.set("autoplay", "true");
      musicEmbed.src = embedUrl.href;
    }
    $("#musicStatus").textContent = "لو الموسيقى ما بدأتش تلقائيًا، اضغطي تشغيل داخل المشغل.";
  }
  $("#hideMusicPlayer").addEventListener("click", minimizeMusicPlayer);
  showMusicPlayerButton.addEventListener("click", () => {
    musicPlayerMinimized = false;
    updateMusicPlayerVisibility();
    musicPlayer.focus({ preventScroll: true });
  });
  window.addEventListener("blur", () => {
    window.setTimeout(() => {
      if (document.activeElement === musicEmbed) minimizeMusicPlayer();
    }, 0);
  });

  function enterExperience() {
    intro.classList.add("opened");
    mainExperience.classList.add("visible");
    mainExperience.setAttribute("aria-hidden", "false");
    nav.classList.add("visible");
    startMusicFromUserGesture();
    setTimeout(() => { intro.hidden = true; window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }); }, 1200);
  }
  $("#openGift").addEventListener("click", () => { burst(innerWidth / 2, innerHeight / 2, 90); enterExperience(); });
  $("#skipIntro").addEventListener("click", enterExperience);
  $("#backToStart").addEventListener("click", () => { window.scrollTo({ top: 0, behavior: "smooth" }); enterExperience(); });

  $(".nav-toggle")?.addEventListener("click", (event) => {
    const links = $("#navLinks");
    const open = links.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", String(open));
  });
  $$("#navLinks a").forEach(link => link.addEventListener("click", () => $("#navLinks").classList.remove("open")));

  // Countdown
  const countdownMessageList = [
    "كل ثانية بتعدّي بتفكرني إن أجمل حاجة في السنة دي كانت وجودك ❤️",
    "كل سنة وإنتِ أجمل سبب يخلي قلبي يفرح.",
    "مستني السنة الجديدة عشان أقولك تاني إنك أغلى إنسانة عندي.",
    "يا رب السنة الجديدة تكون سنة أحلامك اللي بتتحقق.",
    "أجمل أمنية عندي إنك تفضلي مبسوطة وناجحة ومنوّرة الدنيا."
  ];
  let countdownMessageIndex = 0;
  const countdownMessage = $("#countdownMessage");
  countdownMessage.textContent = countdownMessageList[0];
  setInterval(() => {
    countdownMessageIndex = (countdownMessageIndex + 1) % countdownMessageList.length;
    countdownMessage.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 700 });
    countdownMessage.textContent = countdownMessageList[countdownMessageIndex];
  }, 7000);

  function targetNewYear() {
    if (cfg.customCelebrationDate) {
      const custom = new Date(cfg.customCelebrationDate);
      if (!Number.isNaN(custom.getTime())) return custom;
    }
    const now = new Date();
    if (now.getMonth() === 0 && now.getDate() === 1) {
      return new Date(now.getFullYear(), 0, 1, 0, 0, 0);
    }
    return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
  }
  let celebrationShown = false;
  function showCelebration(preview = false) {
    if (!preview && celebrationShown) return;
    celebrationShown = true;
    $("#countdownGrid").style.display = "none";
    $("#celebration").hidden = false;
    burst(innerWidth / 2, innerHeight * .35, 80);
  }
  function updateCountdown() {
    const now = new Date();
    const target = targetNewYear();
    const diff = target - now;
    if (diff <= 0) {
      showCelebration();
      return;
    }
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    $("#days").textContent = String(days).padStart(3, "0");
    $("#hours").textContent = String(hours).padStart(2, "0");
    $("#minutes").textContent = String(minutes).padStart(2, "0");
    $("#seconds").textContent = String(seconds).padStart(2, "0");
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);
  $("#previewCelebration").addEventListener("click", () => showCelebration(true));
  $("#celebrateButton").addEventListener("click", () => burst(innerWidth / 2, innerHeight / 2, 120));

  // Love letter
  const fullLetter = [
    "كل سنة وإنتِ في حياتي، وكل سنة وإنتِ أقرب واحدة لقلبي.",
    "في الكريسماس ومع بداية سنة جديدة، نفسي أقولك إن وجودك بيخلّي أيامي أحلى، وإن ضحكتك من أجمل الحاجات اللي ممكن تحصل في يومي.",
    "يا جنا، إنتِ التفاصيل الحلوة اللي بتفضل في بالي حتى بعد ما اليوم يخلص.",
    "كل مرة بنتكلم فيها بحس إن عندي حكاية جميلة أحب أرجعلها تاني.",
    "بحب طريقتك، وضحكتك، وكلامك، وكل التفاصيل الصغيرة اللي بتخليكي إنتِ.",
    "بحب إن أبسط اللحظات معاكي بتفضل في قلبي، وإن كلمة منك ممكن تغيّر شكل يوم كامل.",
    "السنة اللي فاتت كان فيها لحظات كتير، بس أجملها كانت اللحظات اللي كنتِ فيها معايا.",
    "وفي السنة الجديدة، أتمنى نعيش ذكريات أحلى، ونضحك أكتر، ونفضل سند لبعض في كل يوم.",
    "يا رب السنة الجديدة تفرح قلبك، وتحققلك كل اللي بتتمنيه.",
    "يا رب كل خطوة بتاخديها تقربك من أحلامك، وكل يوم جديد يجيبلك سبب تبتسمي عشانه.",
    "ولو سألتيني إيه أجمل أمنية عندي للسنة الجديدة، هقولك إننا نفضل قريبين ونكتب حكايات حلوة سوا.",
    "كل سنة وإنتِ طيبة يا جنا. كل سنة وإنتِ فرحة أيامي. كل سنة وإنتِ دفا قلبي في عز الشتا.",
    "كل سنة وإنتِ أقرب لقلبي. كل سنة وإنتِ في حياتي.",
    "بحبك يا أجمل هدية جابتهالي الأيام ❤️"
  ];
  $("#loveLetterText").innerHTML = fullLetter.map(line => `<p>${line}</p>`).join("");
  function openLetter(reveal = false) {
    const envelope = $("#envelope");
    const letter = $("#loveLetter");
    envelope.classList.add("open");
    letter.classList.add("open");
    if (reveal) {
      $$("#loveLetterText p").forEach(p => { p.style.opacity = "1"; });
    } else {
      $$("#loveLetterText p").forEach((p, i) => {
        p.style.opacity = "0";
        p.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 500, delay: i * 180, fill: "forwards" });
      });
    }
  }
  function closeLetter() {
    $("#loveLetter").classList.remove("open");
    $("#envelope").classList.remove("open");
  }
  $("#openLetter").addEventListener("click", () => openLetter(false));
  $("#showFullLetter").addEventListener("click", () => openLetter(true));
  $("#replayLetter").addEventListener("click", () => { closeLetter(); setTimeout(() => openLetter(false), 350); });
  $("#envelope").addEventListener("click", event => {
    if (event.target === $("#loveLetter") || $("#loveLetter").contains(event.target)) closeLetter();
    else openLetter(false);
  });
  $("#envelope").addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") openLetter(false);
  });

  // Christmas tree ornaments
  const christmasMessages = [
    "كل كريسماس وإنتِ أجمل هدية في حياتي يا جنا ❤️",
    "وسط أنوار الكريسماس كلها، تفضلي إنتِ أكتر واحدة منوّرة قلبي.",
    "لو ليا أمنية واحدة في الكريسماس، هتمنى أشوف ضحكتك كل يوم.",
    "وجودك في حياتي هو أجمل حاجة بشكر الأيام عليها.",
    "يا جنا، إنتِ الحكاية الحلوة اللي نفسي كل سنة جديدة تكمل صفحاتها.",
    "كل سنة وإنتِ دفا قلبي في عز الشتا.",
    "كل سنة وإنتِ فرحتي، وأمنيتي، وأجمل صدفة في عمري.",
    "لو أقدر أحطلك نجوم السما في هدية، كنت عملتها عشان أشوف لمعة عينيكي.",
    "نفسي كل أيامك الجاية تبقى مليانة ضحك ونجاح وراحة بال.",
    "في آخر السنة دي، حبيت أقولك إن أجمل تفاصيلها كانت معاكي.",
    "كل سنة وإنتِ في حياتي، وكل سنة وأنا فخور بيكي وبكل خطوة بتاخديها.",
    "يا رب نفضل نعدّ السنين سوا، وكل سنة نعمل ذكريات أحلى.",
    "الكريسماس بقى أحلى عشان فيه واحدة اسمها جنا بتخلّي قلبي يفرح.",
    "كل نجمة في السما بتفكرني إن فيكي نور مختلف عن أي حد.",
    "في عز البرد، كلامك بيبقى أدفى حاجة في يومي.",
    "لو هكتب أمنياتي على ورق هدايا، أول أمنية هتبقى إنك تفضلي مبسوطة.",
    "يا أجمل جنا، أتمنى السنة الجديدة تعوضك عن أي يوم صعب.",
    "كل سنة وإنتِ الحكاية اللي بحب أسمعها من أولها كل يوم.",
    "لو الكريسماس له ريحة ورد ونور، كل حاجة حلوة فيه بتفكرني بيكي.",
    "نفسي السنة الجديدة تشوفك بتحققي أحلامك واحدة واحدة.",
    "كل عيد وإنتِ النور اللي بيخلّي حتى الأيام العادية مميزة.",
    "يا جنا، وجودك في حياتي أجمل من أي هدية ممكن تتحط تحت الشجرة.",
    "مع كل نجمة بتلمع الليلة دي، بتمنى ليكي أمنية حلوة.",
    "كل سنة وإنتِ بخير، وبقلب مبسوط، وحلم بيكبر."
  ];
  let openedWishCount = 0;
  const tree = $("#christmasTree");
  const positions = [
    [50,39],
    [43,47],[57,47],
    [35,55],[50,55],[65,55],
    [28,63],[43,63],[57,63],[72,63],
    [22,71],[33,71],[44,71],[56,71],[67,71],[78,71],
    [27,79],[39,79],[50,79],[61,79],[73,79],
    [35,87],[50,87],[65,87]
  ];
  positions.forEach((pos, i) => {
    const ornament = document.createElement("button");
    ornament.className = `ornament ${i % 3 === 0 ? "heart" : i % 3 === 1 ? "star" : ""}`;
    ornament.style.left = `calc(${pos[0]}% - 16px)`;
    ornament.style.top = `${pos[1]}%`;
    ornament.setAttribute("aria-label", "Open a Christmas message");
    ornament.addEventListener("click", () => {
      if (!ornament.classList.contains("opened")) {
        ornament.classList.add("opened");
        openedWishCount++;
      }
      const message = randomItem(christmasMessages);
      $("#ornamentMessage").textContent = message;
      $("#wishCount").textContent = `فتحتي ${toArabicNumber(openedWishCount)} من ٢٤ أمنية ✨`;
      const rect = ornament.getBoundingClientRect();
      burst(rect?.left || innerWidth / 2, rect?.top || innerHeight / 2, 16);
    });
    tree.appendChild(ornament);
  });
  function toArabicNumber(number) {
    return String(number).replace(/\d/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
  }
  let previousWish = "";
  $("#openWish").addEventListener("click", () => {
    previousWish = randomItem(christmasMessages, previousWish);
    $("#ornamentMessage").textContent = previousWish;
  });
  $("#wishStar").addEventListener("click", () => {
    $("#ornamentMessage").textContent = "يا رب السنة الجديدة ترفعك لفوق، وتوصلك لأحلامك، وتخلي كل خطوة في طريقك مليانة نور.";
  });

  // Engineering certificate
  $("#openCertificate").addEventListener("click", () => {
    $("#certificate").classList.add("revealed");
    $("#certificateReveal").innerHTML = "<strong>المهندسة جنا ✨</strong><p>يا رب أشوفك ناجحة ومحققة حلمك، وضحكتك منوّرة وشك، وفخورة بكل اللي وصلتي له. إنتِ تستاهلي أجمل مستقبل.</p>";
    burst(innerWidth / 2, $("#engineering").getBoundingClientRect().top + 500, 45);
  });

  // Flip cards
  const reasonMessages = [
    "بحب ضحكتك اللي بتغيّر شكل يومي.","بحب كلامك وطريقتك اللي ليها طابع خاص.","بحب إن أبسط التفاصيل معاكي بتبقى مميزة.",
    "بحب قلبك وطيبتك.","بحب لما نحكي لبعض عن يومنا.","بحب إحساس الراحة اللي بحسه وإحنا بنتكلم.",
    "بحب إن اسمك بيفكرني بكل حاجة حلوة.","بحب أحلامك وطموحك، ونفسي أشوفك بتحققيها.","بحب الذكريات اللي جمعتنا واللي لسه هنعملها.",
    "بحبك زي ما إنتِ، بكل تفاصيلك.","بحب حماسك لما تتكلمي عن حاجة بتحبيها.","بحب إن ضحكتك بتفضل في بالي بعد ما الكلام يخلص.",
    "بحب إنك جنا، بكل الحاجات اللي بتخليكي مميزة.","بحب قوتك وإصرارك على إنك توصلي لحلمك.","وبحب إن كل يوم بيخليني أكتشف سبب جديد أقدّرك وأحبك عشانه."
  ];
  const reasonCards = $("#reasonCards");
  reasonMessages.forEach((message, i) => {
    const card = document.createElement("article");
    card.className = "reason-card";
    card.innerHTML = `<div class="reason-inner"><div class="reason-face reason-front">♥ ${i + 1}</div><div class="reason-face reason-back">${message}</div></div>`;
    card.addEventListener("click", () => card.classList.toggle("open"));
    reasonCards.appendChild(card);
  });
  let openedReasons = 0;
  $("#openReason").addEventListener("click", () => {
    const cards = $$(".reason-card");
    const closed = cards.filter(card => !card.classList.contains("open"));
    if (closed.length) {
      closed[0].classList.add("open");
      openedReasons++;
    } else {
      $("#openReason").textContent = "ولسه الكلام عنكِ مبيخلصش يا جنا ❤️";
    }
  });

  // Gallery
  let galleryIndex = 0;
  const galleryItems = cfg.gallery || [];
  const gallery = $("#gallery");
  galleryItems.forEach((item, i) => {
    const card = document.createElement("article");
    card.className = "photo-card";
    card.innerHTML = item.src
      ? `<img src="${item.src}" alt="${item.caption}" loading="lazy"><p>${item.caption}${item.date ? ` · ${item.date}` : ""}</p>`
      : `<div class="photo-placeholder" aria-hidden="true">J ♥</div><p>${item.caption}${item.date ? ` · ${item.date}` : ""}</p>`;
    card.addEventListener("click", () => openModal(i));
    gallery.appendChild(card);
  });
  const modal = $("#modal");
  function openModal(index) {
    galleryIndex = (index + galleryItems.length) % galleryItems.length;
    const item = galleryItems[galleryIndex];
    $("#modalContent").innerHTML = item.src
      ? `<div><img src="${item.src}" alt="${item.caption}"><p>${item.caption}${item.date ? ` · ${item.date}` : ""}</p></div>`
      : `<div class="photo-placeholder" style="width:min(700px,75vw);height:min(520px,60svh)">Jana ♥</div><p>${item.caption}</p>`;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }
  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }
  $("#modalClose").addEventListener("click", closeModal);
  $("#modalPrev").addEventListener("click", () => openModal(galleryIndex - 1));
  $("#modalNext").addEventListener("click", () => openModal(galleryIndex + 1));
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => {
    if (!modal.classList.contains("open")) return;
    if (event.key === "Escape") closeModal();
    if (event.key === "ArrowLeft") openModal(galleryIndex - 1);
    if (event.key === "ArrowRight") openModal(galleryIndex + 1);
  });
  let touchStart = 0;
  modal.addEventListener("touchstart", event => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
  modal.addEventListener("touchend", event => {
    const delta = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(delta) > 50) openModal(galleryIndex + (delta < 0 ? 1 : -1));
  }, { passive: true });

  // Random wishes and love note
  let previousRandomWish = "";
  $("#randomWish").addEventListener("click", () => {
    previousRandomWish = randomItem(cfg.wishes || ["كل سنة وإنتِ طيبة يا جنا"], previousRandomWish);
    $("#wishText").textContent = previousRandomWish;
    burst(innerWidth / 2, $("#wishOrbit").getBoundingClientRect().top + 200, 20);
  });
  $("#loveNote").addEventListener("click", () => {
    $("#loveNoteText").textContent = randomItem(cfg.loveNotes || ["إنتِ أجمل صدفة في حياتي"]);
  });

  // Hidden heart and secret surprise
  $("#pulseHeart").addEventListener("click", () => {
    $("#hiddenHeartMessage").textContent = "كل دقة في قلبي بتقولك كل سنة وإنتِ طيبة يا جنا ❤️";
    heartPulse = true;
    burst(innerWidth / 2, innerHeight * .75, 35);
  });

  // Heart Collector Challenge
  const heartGame = cfg.heartGame || {};
  const configuredHeartGameTarget = Number.isFinite(heartGame.targetScore) ? Math.floor(heartGame.targetScore) : 20;
  const heartGameTarget = Math.max(1, configuredHeartGameTarget);
  const heartGameArea = $("#heartGameArea");
  const heartGameScore = $("#heartGameScore");
  const heartGameProgress = $("#heartGameProgress");
  const heartGameProgressFill = $("#heartGameProgressFill");
  const heartGameStatus = $("#heartGameStatus");
  const startHeartGameButton = $("#startHeartGame");
  const replayHeartGameButton = $("#replayHeartGame");
  const heartGameWin = $("#heartGameWin");
  const activeHeartTimers = new Map();
  let heartGamePoints = 0;
  let heartGameRunning = false;
  let heartGameSpawner = null;
  let heartGameSoundEnabled = true;
  let heartGameAudio = null;
  let lastCollectedHeartPosition = null;
  const heartGameVisibilityObserver = new IntersectionObserver(entries => {
    heartGameVisible = entries[0].isIntersecting;
    updateMusicPlayerVisibility();
  }, { threshold: .05 });
  heartGameVisibilityObserver.observe($("#heartGame"));
  $("#heartGameTarget").textContent = String(heartGameTarget);
  heartGameProgress.setAttribute("aria-valuemax", String(heartGameTarget));
  $("#heartGameSecret").textContent = heartGame.secretMessage || "Jana, out of all the hearts in the world, mine chose you. Merry Christmas and Happy New Year ❤️";

  function clearHeartGameHearts() {
    clearInterval(heartGameSpawner);
    heartGameSpawner = null;
    activeHeartTimers.forEach(timer => clearTimeout(timer));
    activeHeartTimers.clear();
    heartGameArea.replaceChildren();
  }

  function playHeartGameSound(points) {
    if (!heartGameSoundEnabled) return;
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) {
      heartGameStatus.textContent = "الصوت غير متاح في المتصفح ده، لكن اللعبة شغالة.";
      return;
    }
    try {
      heartGameAudio = heartGameAudio || new AudioContextConstructor();
      if (heartGameAudio.state === "suspended") {
        heartGameAudio.resume().catch(() => {
          heartGameStatus.textContent = "تعذر تشغيل الصوت؛ تقدري تكملي اللعب عادي.";
        });
      }
      const oscillator = heartGameAudio.createOscillator();
      const gain = heartGameAudio.createGain();
      const now = heartGameAudio.currentTime;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(points === 3 ? 880 : 660, now);
      oscillator.frequency.exponentialRampToValueAtTime(points === 3 ? 1320 : 990, now + .12);
      gain.gain.setValueAtTime(.001, now);
      gain.gain.exponentialRampToValueAtTime(.12, now + .025);
      gain.gain.exponentialRampToValueAtTime(.001, now + .2);
      oscillator.connect(gain);
      gain.connect(heartGameAudio.destination);
      oscillator.start(now);
      oscillator.stop(now + .21);
    } catch (error) {
      heartGameStatus.textContent = "تعذر تشغيل الصوت؛ تقدري تكملي اللعب عادي.";
    }
  }

  function updateHeartGameScore() {
    heartGameScore.textContent = String(heartGamePoints);
    heartGameProgress.setAttribute("aria-valuenow", String(heartGamePoints));
    heartGameProgressFill.style.width = `${Math.min(100, heartGamePoints / heartGameTarget * 100)}%`;
  }

  function chooseHeartGamePosition() {
    const bounds = heartGameArea.getBoundingClientRect();
    const existingPositions = [...heartGameArea.querySelectorAll(".collector-heart:not(.sparkle)")].map(heart => ({
      left: parseFloat(heart.style.left),
      top: parseFloat(heart.style.top)
    }));
    const isFarEnough = (position, other) => Math.hypot(
      (position.left - other.left) * bounds.width / 100,
      (position.top - other.top) * bounds.height / 100
    ) >= 72;
    const isAvailable = position =>
      (!lastCollectedHeartPosition || isFarEnough(position, lastCollectedHeartPosition)) &&
      existingPositions.every(other => isFarEnough(position, other));

    for (let attempt = 0; attempt < 30; attempt++) {
      const position = { left: 8 + Math.random() * 78, top: 9 + Math.random() * 69 };
      if (isAvailable(position)) return position;
    }

    const fallbackPositions = [];
    for (const top of [10, 32, 54, 76]) {
      for (const left of [8, 30, 52, 74]) fallbackPositions.push({ left, top });
    }
    const availablePosition = fallbackPositions.find(isAvailable);
    if (availablePosition) return availablePosition;
    if (lastCollectedHeartPosition) {
      return lastCollectedHeartPosition.left < 50
        ? { left: 74, top: lastCollectedHeartPosition.top < 50 ? 76 : 10 }
        : { left: 8, top: lastCollectedHeartPosition.top < 50 ? 76 : 10 };
    }
    return fallbackPositions[0];
  }

  function showHeartGameWin() {
    heartGameRunning = false;
    clearHeartGameHearts();
    startHeartGameButton.hidden = true;
    replayHeartGameButton.hidden = false;
    heartGameWin.hidden = false;
    heartGameStatus.textContent = "يا سلام يا جنا! فتحتي المفاجأة ❤️";
    const areaBounds = heartGameArea.getBoundingClientRect();
    burst(areaBounds.left + areaBounds.width * .25, areaBounds.top + areaBounds.height * .35, 55);
    burst(areaBounds.left + areaBounds.width * .5, areaBounds.top + areaBounds.height * .2, 75);
    burst(areaBounds.left + areaBounds.width * .75, areaBounds.top + areaBounds.height * .35, 55);
  }

  function collectHeart(heart, points, event) {
    if (!heartGameRunning || !heart.isConnected) return;
    clearTimeout(activeHeartTimers.get(heart));
    activeHeartTimers.delete(heart);
    lastCollectedHeartPosition = {
      left: parseFloat(heart.style.left),
      top: parseFloat(heart.style.top)
    };
    const bounds = heart.getBoundingClientRect();
    const areaBounds = heartGameArea.getBoundingClientRect();
    const sparkle = document.createElement("span");
    sparkle.className = "collector-heart sparkle";
    sparkle.setAttribute("aria-hidden", "true");
    sparkle.textContent = "✨";
    sparkle.style.left = `${bounds.left - areaBounds.left}px`;
    sparkle.style.top = `${bounds.top - areaBounds.top}px`;
    heartGameArea.append(sparkle);
    setTimeout(() => sparkle.remove(), reducedMotion ? 0 : 500);
    const pointsLabel = document.createElement("span");
    pointsLabel.className = "collector-points";
    pointsLabel.setAttribute("aria-hidden", "true");
    pointsLabel.textContent = `+${points}`;
    pointsLabel.style.left = `${bounds.left - areaBounds.left + 12}px`;
    pointsLabel.style.top = `${bounds.top - areaBounds.top}px`;
    heartGameArea.append(pointsLabel);
    setTimeout(() => pointsLabel.remove(), reducedMotion ? 0 : 800);
    heart.remove();
    heartGamePoints = Math.min(heartGameTarget, heartGamePoints + points);
    updateHeartGameScore();
    playHeartGameSound(points);
    if (event && event.detail === 0) heartGameStatus.textContent = `جمعتِ ${points} ${points === 1 ? "نقطة" : "نقاط"}!`;
    if (heartGamePoints >= heartGameTarget) showHeartGameWin();
  }

  function spawnHeartGameHeart() {
    if (!heartGameRunning || heartGameArea.querySelectorAll(".collector-heart:not(.sparkle)").length >= 9) return;
    const golden = Math.random() < .28;
    const points = golden ? 3 : 1;
    const position = chooseHeartGamePosition();
    const heart = document.createElement("button");
    heart.type = "button";
    heart.className = `collector-heart${golden ? " golden" : ""}`;
    heart.textContent = golden ? "💛" : "💖";
    heart.setAttribute("aria-label", `${golden ? "Golden" : "Pink"} heart, ${points} ${points === 1 ? "point" : "points"}`);
    heart.style.left = `${position.left}%`;
    heart.style.top = `${position.top}%`;
    heart.style.animationDelay = `${Math.random() * -.9}s`;
    heart.addEventListener("click", event => collectHeart(heart, points, event));
    heartGameArea.append(heart);
    activeHeartTimers.set(heart, setTimeout(() => {
      activeHeartTimers.delete(heart);
      heart.remove();
    }, 6500));
  }

  function startHeartGame() {
    clearHeartGameHearts();
    heartGamePoints = 0;
    lastCollectedHeartPosition = null;
    updateHeartGameScore();
    heartGameRunning = true;
    startHeartGameButton.hidden = true;
    replayHeartGameButton.hidden = true;
    heartGameWin.hidden = true;
    heartGameStatus.textContent = "يلا يا جنا! اجمعي القلوب الوردية والذهبية ✨";
    spawnHeartGameHeart();
    heartGameSpawner = setInterval(spawnHeartGameHeart, 850);
  }

  startHeartGameButton.addEventListener("click", startHeartGame);
  replayHeartGameButton.addEventListener("click", startHeartGame);
  $("#toggleHeartGameSound").addEventListener("click", event => {
    heartGameSoundEnabled = !heartGameSoundEnabled;
    event.currentTarget.setAttribute("aria-pressed", String(heartGameSoundEnabled));
    event.currentTarget.textContent = heartGameSoundEnabled ? "الصوت: تشغيل 🔊" : "الصوت: إيقاف 🔇";
    heartGameStatus.textContent = heartGameSoundEnabled ? "الصوت شغّال." : "الصوت متوقف.";
  });

  let surprisePrevious = false;
  $("#openSurprise").addEventListener("click", () => {
    $("#surpriseContent").classList.add("open");
    $("#surprise").classList.add("dimmed");
    burst(innerWidth / 2, innerHeight / 2, 90);
    setTimeout(() => $("#surprise").classList.remove("dimmed"), 900);
    surprisePrevious = true;
  });
  $("#replaySurprise").addEventListener("click", () => {
    $("#surpriseContent").classList.remove("open");
    setTimeout(() => $("#openSurprise").click(), 500);
  });

  // Final reveal lines
  const finaleLines = [
    "كل سنة وإنتِ في حياتي.","كل سنة وإنتِ نور أيامي.","كل سنة وإنتِ أجمل تفاصيل قلبي.",
    "كل سنة وإنتِ أقرب للي نفسك فيه.","كل سنة وإنتِ ناجحة ومبسوطة.",
    "كل سنة وإنتِ المهندسة جنا اللي هتحقق حلمها.","وكل سنة وإنتِ جنا اللي بحبها ❤️"
  ];
  let finaleIndex = 0;
  $("#replayFinale").addEventListener("click", () => {
    finaleIndex = 0;
    $("#finaleLine").textContent = finaleLines[0];
  });
  const finaleObserver = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !reducedMotion) {
      clearInterval(window._finaleTimer);
      window._finaleTimer = setInterval(() => {
        finaleIndex = (finaleIndex + 1) % finaleLines.length;
        $("#finaleLine").animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 700 });
        $("#finaleLine").textContent = finaleLines[finaleIndex];
      }, 2600);
    } else if (!entries[0].isIntersecting) {
      clearInterval(window._finaleTimer);
    }
  }, { threshold: .45 });
  finaleObserver.observe($("#finale"));

  // Relationship counter is intentionally omitted until a valid configured date exists.
  if (cfg.firstMeetingDate) {
    const start = new Date(cfg.firstMeetingDate);
    if (!Number.isNaN(start.getTime()) && start <= new Date()) {
      const counterSection = document.createElement("section");
      counterSection.className = "section";
      counterSection.innerHTML = '<p class="eyebrow">من أول يوم عرفتك فيه ❤️</p><h2>كل لحظة معاكي ليها معنى</h2><div id="meetingCounter" class="countdown-grid"></div><p class="subtitle">ومن يومها، بقى في قلبي مكان لذكريات كتير حلوة معاكي.</p>';
      $("#finale").before(counterSection);
      setInterval(() => {
        const diff = Math.max(0, Date.now() - start.getTime());
        const days = Math.floor(diff / 86400000);
        const hours = Math.floor(diff / 3600000) % 24;
        const minutes = Math.floor(diff / 60000) % 60;
        const seconds = Math.floor(diff / 1000) % 60;
        $("#meetingCounter").innerHTML = `<div class="time-card"><strong>${days}</strong><span>أيام</span></div><div class="time-card"><strong>${hours}</strong><span>ساعات</span></div><div class="time-card"><strong>${minutes}</strong><span>دقائق</span></div><div class="time-card"><strong>${seconds}</strong><span>ثواني</span></div>`;
      }, 1000);
    }
  }

  // Canvas particle systems
  const effectsCanvas = $("#effectsCanvas");
  const effectsContext = effectsCanvas.getContext("2d");
  let effectParticles = [];
  let heartEnabled = true;
  let snowEnabled = true;
  let heartPulse = false;
  function resizeCanvas(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: rect.width, height: rect.height };
  }
  function resizeEffects() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    effectsCanvas.width = innerWidth * dpr;
    effectsCanvas.height = innerHeight * dpr;
    effectsContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeEffects();
  addEventListener("resize", resizeEffects);

  function drawEffects() {
    effectsContext.clearRect(0, 0, innerWidth, innerHeight);
    if (!reducedMotion) {
      if (snowEnabled) {
        if (Math.random() < (cfg.visual?.snowIntensity || 55) / 1000) {
          effectParticles.push({ type: "snow", x: Math.random() * innerWidth, y: -10, vx: (Math.random()-.5)*.35, vy: .25+Math.random()*1, size: 1+Math.random()*2.5, life: 400 });
        }
      }
      if (heartEnabled) {
        if (Math.random() < (cfg.visual?.heartIntensity || 20) / 9000) {
          effectParticles.push({ type: "heart", x: Math.random()*innerWidth, y: innerHeight+10, vx:(Math.random()-.5)*.25, vy:-(.35+Math.random()*.65), size:4+Math.random()*5, life:260 });
        }
      }
    }
    effectParticles = effectParticles.filter(p => p.life > 0);
    effectParticles.forEach(p => {
      p.life--; p.x += p.vx; p.y += p.vy;
      effectsContext.globalAlpha = Math.min(1, p.life / 50);
      if (p.type === "heart") {
        effectsContext.fillStyle = "#ff8fb1";
        effectsContext.font = `${p.size * 2}px serif`;
        effectsContext.fillText("♥", p.x, p.y);
      } else if (p.type === "spark") {
        effectsContext.fillStyle = "#ebc98d";
        effectsContext.beginPath(); effectsContext.arc(p.x,p.y,p.size,0,Math.PI*2); effectsContext.fill();
      } else {
        effectsContext.fillStyle = "#fff1dc";
        effectsContext.beginPath(); effectsContext.arc(p.x,p.y,p.size,0,Math.PI*2); effectsContext.fill();
      }
    });
    effectsContext.globalAlpha = 1;
    requestAnimationFrame(drawEffects);
  }
  drawEffects();
  window.addEventListener("jana-burst", event => {
    const { x, y, count } = event.detail;
    for (let i=0;i<count;i++) {
      const angle = Math.random()*Math.PI*2;
      const speed = .5+Math.random()*2.8;
      effectParticles.push({ type:i%4?"heart":"spark",x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-.8,size:2+Math.random()*4,life:80+Math.random()*50 });
    }
  });
  $("#snowToggle").addEventListener("click", event => { snowEnabled=!snowEnabled; event.currentTarget.setAttribute("aria-pressed",String(snowEnabled)); });
  $("#heartsToggle").addEventListener("click", event => { heartEnabled=!heartEnabled; event.currentTarget.setAttribute("aria-pressed",String(heartEnabled)); });

  // Intro canvas snow and shooting stars
  const introCanvas = $("#introCanvas");
  let introStars = [];
  function initIntroCanvas() {
    const size = resizeCanvas(introCanvas);
    introStars = Array.from({length:reducedMotion?20:70}, () => ({ x:Math.random()*size.width,y:Math.random()*size.height,v:.15+Math.random()*1,r:.6+Math.random()*2 }));
  }
  initIntroCanvas();
  addEventListener("resize", initIntroCanvas);
  function drawIntro() {
    const ctx = introCanvas.getContext("2d");
    ctx.clearRect(0,0,introCanvas.width,introCanvas.height);
    const rect = introCanvas.getBoundingClientRect();
    introStars.forEach(p => {
      p.y += p.v; if(p.y>rect.height){p.y=-5;p.x=Math.random()*rect.width}
      ctx.globalAlpha=.45+p.r/5;ctx.fillStyle="#fff1dc";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
    });
    ctx.globalAlpha=1;
    requestAnimationFrame(drawIntro);
  }
  drawIntro();

  // Numerical bouquet
  const bouquetCanvas = $("#bouquetCanvas");
  let bouquetVisible = false, bouquetTimer = null;
  function bouquetPoint(cx, cy, rx, ry, angle) {
    return { x: cx + Math.cos(angle)*rx, y: cy + Math.sin(angle)*ry };
  }
  function drawBouquet(progress = 1) {
    const {ctx,width,height} = resizeCanvas(bouquetCanvas);
    ctx.clearRect(0,0,width,height);
    const flowers = [
      {x:.36,y:.22,r:.105,c:"#ffb0c6"},{x:.59,y:.19,r:.11,c:"#d0b9ef"},
      {x:.70,y:.34,r:.09,c:"#ffd1df"},{x:.25,y:.35,r:.085,c:"#efb0a8"},
      {x:.50,y:.40,r:.12,c:"#ffc3d5"},{x:.39,y:.56,r:.09,c:"#dfc7ef"}
    ];
    ctx.textAlign="center";ctx.textBaseline="middle";
    // stems
    flowers.forEach((f,i) => {
      const baseX=width*(.50+(i%2-.5)*.06), baseY=height*.88;
      ctx.strokeStyle="#9caf91";ctx.lineWidth=Math.max(2,width*.004*progress);ctx.beginPath();ctx.moveTo(baseX,baseY);ctx.quadraticCurveTo(width*f.x,height*f.y+.12*height,width*f.x,height*f.y+.03*height);ctx.stroke();
    });
    // leaves
    flowers.forEach((f,i) => {
      const lx=width*(f.x+(i%2?.08:-.08)), ly=height*(f.y+.22);
      ctx.save();ctx.translate(lx,ly);ctx.rotate((i%2?-1:1)*.55);ctx.fillStyle="#9caf91";ctx.globalAlpha=.7*progress;ctx.beginPath();ctx.ellipse(0,0,width*.055,height*.018,0,0,Math.PI*2);ctx.fill();ctx.restore();
    });
    // petals and numerical glyphs
    flowers.forEach((f,fi) => {
      const cx=f.x*width,cy=f.y*height,r=f.r*Math.min(width,height)*progress;
      for(let layer=0;layer<3;layer++) {
        const count=10+layer*2;
        for(let i=0;i<count;i++) {
          const angle=(i/count)*Math.PI*2+layer*.3;
          const lr=r*(.55+layer*.24);
          const p=bouquetPoint(cx,cy,lr,lr,angle);
          ctx.fillStyle=i%3===0?"#ebc98d":f.c;
          ctx.globalAlpha=.6+layer*.12;
          ctx.font=`${Math.max(6,r*.09)}px monospace`;
          ctx.fillText(String((fi+i+layer)%10),p.x,p.y);
        }
      }
      ctx.globalAlpha=1;ctx.fillStyle="#ebc98d";ctx.font=`bold ${Math.max(10,r*.16)}px monospace`;
      for(let i=0;i<18;i++){const a=i/18*Math.PI*2,p=bouquetPoint(cx,cy,r*.25,r*.25,a);ctx.fillText(i%10,p.x,p.y)}
    });
    // wrapping and ribbon
    ctx.fillStyle="#e6d4b1";ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(width*.28,height*.62);ctx.quadraticCurveTo(width*.5,height*.72,width*.72,height*.62);ctx.lineTo(width*.62,height*.9);ctx.quadraticCurveTo(width*.5,height*.96,width*.38,height*.9);ctx.closePath();ctx.fill();
    ctx.globalAlpha=.5;ctx.strokeStyle="#a9c9a3";ctx.lineWidth=2;for(let i=0;i<60;i++){const t=i/60;ctx.fillStyle=i%2?"#641d3d":"#ebc98d";ctx.font="7px monospace";ctx.fillText(i%10,width*(.36+t*.28),height*(.68+t*.14));}
    ctx.globalAlpha=1;ctx.strokeStyle="#ff8fb1";ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(width*.34,height*.68);ctx.lineTo(width*.66,height*.68);ctx.stroke();
    ctx.fillStyle="#641d3d";ctx.font=`bold ${Math.max(18,width*.035)}px "Noto Naskh Arabic",serif`;ctx.fillText("Jana ❤️",width*.50,height*.76);
  }
  function animateBouquet() {
    clearInterval(bouquetTimer);
    if(reducedMotion){drawBouquet(1);return}
    let step=0;
    bouquetTimer=setInterval(()=>{step+=.025;drawBouquet(Math.min(1,step));if(step>=1)clearInterval(bouquetTimer)},30);
  }
  $("#replayBouquet").addEventListener("click", animateBouquet);
  const bouquetObserver = new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting&&!bouquetVisible){bouquetVisible=true;animateBouquet()}
  },{threshold:.25});
  bouquetObserver.observe(bouquetCanvas);

  // Heart emoji mosaic
  const heartCanvas=$("#heartCanvas");
  function drawHeart() {
    const {ctx,width,height}=resizeCanvas(heartCanvas);
    ctx.clearRect(0,0,width,height);
    const cx=width*.5,cy=height*.43,size=Math.min(width*.36,height*.4);
    const spacing=Math.max(12,size*.06);
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx,cy+size*.9);
    ctx.bezierCurveTo(cx-size*.55,cy+size*.45,cx-size,cy+size*.05,cx-size,cy-size*.35);
    ctx.bezierCurveTo(cx-size,cy-size*.75,cx-size*.55,cy-size*.75,cx,cy-size*.35);
    ctx.bezierCurveTo(cx+size*.55,cy-size*.75,cx+size,cy-size*.75,cx+size,cy-size*.35);
    ctx.bezierCurveTo(cx+size,cy+size*.05,cx+size*.55,cy+size*.45,cx,cy+size*.9);
    ctx.closePath();
    ctx.clip();
    ctx.font=`${spacing*1.15}px "Segoe UI Emoji",serif`;
    for(let y=cy-size;y<=cy+size;y+=spacing){
      for(let x=cx-size;x<=cx+size;x+=spacing){
        ctx.fillText("❤️",x,y);
      }
    }
    ctx.restore();
  }
  const heartObserver=new IntersectionObserver(entries=>{
    const visible=entries[0].isIntersecting;
    heartCanvas.classList.toggle("beating",visible&&!reducedMotion);
    if(visible)drawHeart();
  },{threshold:.25});
  heartObserver.observe(heartCanvas);
  addEventListener("resize",()=>{drawHeart();drawName();drawFinale()});

  // Name canvas
  const nameCanvas=$("#nameCanvas");
  function drawName() {
    const {ctx,width,height}=resizeCanvas(nameCanvas);
    ctx.clearRect(0,0,width,height);
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font=`${Math.max(36,width*.07)}px "Italiana",serif`;
    ctx.fillStyle="#ebc98d";ctx.shadowBlur=25;ctx.shadowColor="#ff8fb1";
    ctx.fillText("J A N A",width*.5,height*.5);
    ctx.shadowBlur=0;
  }
  drawName();

  // Finale canvas
  const finaleCanvas=$("#finaleCanvas");
  let fireworks=[];
  function drawFinale() {
    const {ctx,width,height}=resizeCanvas(finaleCanvas);
    ctx.clearRect(0,0,width,height);
    const cx=width*.5,cy=height*.42,scale=Math.min(width*.018,height*.018);
    ctx.textAlign="center";ctx.textBaseline="middle";
    for(let y=-13;y<=13;y+=.7){
      for(let x=-15;x<=15;x+=.7){
        const xx=x/15,yy=y/15;
        if((xx*xx+yy*yy-1)**3-xx*xx*yy*yy*yy<=0){
          ctx.fillStyle=(Math.round(x+y)%4===0)?"#ebc98d":"#ff8fb1";
          ctx.globalAlpha=.65;ctx.font="8px monospace";
          ctx.fillText(Math.abs(Math.round(x*7+y*9))%10,cx+x*scale,cy-y*scale);
        }
      }
    }
    ctx.globalAlpha=1;
  }
  drawFinale();

  const finaleObserverCanvas=new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting&&!reducedMotion){
      const interval=setInterval(()=>{
        const canvasRect=finaleCanvas.getBoundingClientRect();
        if(canvasRect.top>innerHeight||canvasRect.bottom<0){clearInterval(interval);return}
        burst(innerWidth*(.25+Math.random()*.5),innerHeight*(.25+Math.random()*.35),30);
      },2200);
    }
  },{threshold:.2});
  finaleObserverCanvas.observe(finaleCanvas);

  // Active navigation
  const sections=$$(".section");
  const sectionObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        $$("#navLinks a").forEach(link=>{
          link.classList.toggle("active",link.getAttribute("href")==="#"+entry.target.id);
        });
      }
    });
  },{threshold:.35,rootMargin:"-20% 0px -55%"});
  sections.forEach(section=>sectionObserver.observe(section));

  // Decorative click hearts
  document.addEventListener("pointerdown", event=>{
    if(event.pointerType==="mouse"&&event.target.closest("button,a")) return;
    if(!reducedMotion) burst(event.clientX,event.clientY,5);
  },{passive:true});

  // Pause visual loops while tab is hidden
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) clearInterval(bouquetTimer); else if(bouquetVisible) animateBouquet(); });
})();
