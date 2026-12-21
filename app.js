(function () {
  'use strict';

  const BANK = window.QUESTIONS_BANK || [];
  const STORAGE_KEY = 'tw_car_vn_roc115_state_v1';

  // Load persisted study progress
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          seen: p.seen || {},
          wrong: p.wrong || {},
          star: p.star || {},
          tested: p.tested || {},
          filter: p.filter || 'all',
          posByFilter: p.posByFilter || {},
          studyMode: p.studyMode || 'reveal', // 'reveal' | 'quiz'
          audioPlaylist: p.audioPlaylist || 'all',
          audioIdx: p.audioIdx || 0,
          audioRate: p.audioRate || 1,
          examHistory: p.examHistory || [],
          hideInstall: p.hideInstall || false,
        };
      }
    } catch (e) {}
    return {
      seen: {},
      wrong: {},
      star: {},
      tested: {},
      filter: 'all',
      posByFilter: {},
      studyMode: 'reveal',
      audioPlaylist: 'all',
      audioIdx: 0,
      audioRate: 1,
      examHistory: [],
      hideInstall: false,
    };
  }

  const state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // Vietnamese accent-insensitive normalizer for fast search
  function foldVi(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  // Pre-index folded search text
  BANK.forEach((q) => {
    q._search = foldVi(
      `${q.num} ${q.id} ${q.video_code || ''} ${q.question} ${q.options.join(' ')} ${q.topic || ''}`
    );
  });

  // Countdown to Jan 26 exam
  (function updateCountdown() {
    const now = new Date();
    // Next Jan 26 relative to current year/month
    let examYear = now.getMonth() === 0 && now.getDate() <= 26 ? now.getFullYear() : now.getFullYear() + (now.getMonth() > 0 ? 1 : 0);
    const examDate = new Date(examYear, 0, 26, 8, 0, 0);
    const diffDays = Math.ceil((examDate - now) / (1000 * 60 * 60 * 24));
    const el = document.getElementById('countdownSub');
    if (el && diffDays >= 0 && diffDays <= 120) {
      el.textContent = `Còn ${diffDays} ngày tới kỳ thi 26/01 • Đại Từ (三峽)`;
    }
  })();

  // Install Banner (PWA / iOS / Android Web)
  let deferredPrompt = null;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    window.location.protocol === 'file:' ||
    navigator.userAgent.includes('TwCarExamAPK');

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installBar = document.getElementById('installBar');
  const btnInstallAction = document.getElementById('btnInstallAction');

  if (!isStandalone && !state.hideInstall) {
    if (isIOS) {
      installBar.style.display = 'block';
      document.getElementById('installText').innerHTML = '🍎 <b>iPhone:</b> Xuất trang này ra màn hình chính thành App ôn thi!';
      btnInstallAction.textContent = 'Cách cài';
      btnInstallAction.onclick = () => document.getElementById('iosModal').classList.add('open');
    } else if (/Android/i.test(navigator.userAgent)) {
      installBar.style.display = 'block';
      document.getElementById('installText').innerHTML = '🤖 <b>Android:</b> Tải file <b>.APK</b> cài thẳng vào máy chạy Offline!';
      btnInstallAction.textContent = 'Tải .APK';
      btnInstallAction.onclick = () => {
        window.location.href = 'https://github.com/thinhliv/on-thi-oto-dailoan/releases/download/v1.15.0/OnThiOtoDaiLoan_ROC115.apk';
      };
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone && !state.hideInstall && !isIOS) {
      installBar.style.display = 'block';
      btnInstallAction.textContent = 'Cài App';
      btnInstallAction.onclick = async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt = null;
          installBar.style.display = 'none';
        }
      };
    }
  });

  document.getElementById('btnDismissInstall').onclick = () => {
    installBar.style.display = 'none';
    state.hideInstall = true;
    saveState();
  };

  document.getElementById('iosGuideBox').onclick = () => {
    document.getElementById('iosModal').classList.add('open');
  };
  document.getElementById('btnCloseIosModal').onclick = () => {
    document.getElementById('iosModal').classList.remove('open');
  };

  // Hide APK download row when already running inside the installed Android APK
  if (window.location.protocol === 'file:' || navigator.userAgent.includes('TwCarExamAPK')) {
    const apkLink = document.getElementById('apkDownloadLink');
    if (apkLink) apkLink.style.display = 'none';
  }

  // Filter helper
  let searchQuery = '';
  function getListByFilter(filterName, queryStr) {
    let list = BANK;
    if (filterName === 'video') list = BANK.filter((q) => q.type === 'video');
    else if (filterName === 'image') list = BANK.filter((q) => !!q.image);
    else if (filterName === 'p1') list = BANK.filter((q) => q.num >= 1 && q.num <= 424);
    else if (filterName === 'p2') list = BANK.filter((q) => q.num >= 425 && q.num <= 654);
    else if (filterName === 'p3') list = BANK.filter((q) => q.num >= 655 && q.num <= 1090);
    else if (filterName === 'wrong') list = BANK.filter((q) => !!state.wrong[q.id]);
    else if (filterName === 'star') list = BANK.filter((q) => !!state.star[q.id]);

    const qTrim = (queryStr || '').trim();
    if (qTrim) {
      if (/^\d+$/.test(qTrim)) {
        const exactNum = parseInt(qTrim, 10);
        const exactMatches = list.filter((q) => q.num === exactNum || q.video_code === qTrim);
        if (exactMatches.length > 0) return exactMatches;
      }
      const folded = foldVi(qTrim);
      list = list.filter((q) => q._search.includes(folded));
    }
    return list;
  }

  // Global Audio Engine (plays real Neural Vietnamese MP3 + Web Speech fallback)
  const singleAudio = new Audio();
  singleAudio.preload = 'auto';
  let singlePlayingId = null;

  function stopAllAudio() {
    singleAudio.pause();
    singlePlayingId = null;
    if (radioPlaying) stopRadio();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    updateSingleAudioBtn();
  }

  function speakFallback(q, onEnd) {
    if (!window.speechSynthesis) {
      if (onEnd) onEnd();
      return;
    }
    window.speechSynthesis.cancel();
    const ansText = q.options[q.answer - 1];
    const u = new SpeechSynthesisUtterance(`Câu ${q.num}. ${q.question}. Đáp án đúng, số ${q.answer}: ${ansText}`);
    u.lang = 'vi-VN';
    u.rate = state.audioRate || 1;
    u.onend = () => { if (onEnd) onEnd(); };
    u.onerror = () => { if (onEnd) onEnd(); };
    window.speechSynthesis.speak(u);
  }

  function playSingleQuestionMp3(q) {
    if (radioPlaying) stopRadio();
    if (singlePlayingId === q.id && !singleAudio.paused) {
      singleAudio.pause();
      singlePlayingId = null;
      updateSingleAudioBtn();
      return;
    }
    singlePlayingId = q.id;
    singleAudio.src = `./assets/mp3/${q.id}.mp3`;
    singleAudio.playbackRate = state.audioRate || 1;
    updateSingleAudioBtn();
    singleAudio.onended = () => {
      singlePlayingId = null;
      updateSingleAudioBtn();
    };
    singleAudio.onerror = () => {
      speakFallback(q, () => {
        singlePlayingId = null;
        updateSingleAudioBtn();
      });
    };
    singleAudio.play().catch(() => {
      speakFallback(q, () => {
        singlePlayingId = null;
        updateSingleAudioBtn();
      });
    });
  }

  function updateSingleAudioBtn() {
    const btn = document.getElementById('btnPlaySingleMp3');
    const curQ = currentStudyQuestion();
    if (!btn || !curQ) return;
    const active = singlePlayingId === curQ.id && !singleAudio.paused;
    btn.textContent = active ? '⏹ Dừng' : '🔊 Nghe';
    btn.classList.toggle('playing', active);
  }

  // Update global counters
  function refreshCounters() {
    const seenCount = Object.keys(state.seen).length;
    const wrongCount = Object.keys(state.wrong).length;
    const starCount = Object.keys(state.star).length;
    const testedCount = Object.keys(state.tested).length;

    document.getElementById('topProgressPill').textContent = `${seenCount} / ${BANK.length}`;
    document.getElementById('chipWrong').textContent = `❌ Câu sai (${wrongCount})`;
    document.getElementById('chipStar').textContent = `⭐ Đánh dấu (${starCount})`;
    document.getElementById('statWrongCount').textContent = wrongCount;
    document.getElementById('statStarCount').textContent = starCount;
    const pct = BANK.length ? Math.round((seenCount / BANK.length) * 100) : 0;
    document.getElementById('statSeenSummary').textContent = `Đã học qua: ${seenCount} / ${BANK.length} câu (${pct}%)`;
    document.getElementById('examCoverageStat').textContent = `${testedCount} / ${BANK.length}`;
  }

  // ================= TAB 1: STUDY =================
  let studyList = [];
  let studyIdx = 0;
  let tempQuizAnswer = null; // chosen answer in 'quiz' mode for current card

  function currentStudyQuestion() {
    return studyList[studyIdx] || null;
  }

  function syncStudyList(resetIdx) {
    studyList = getListByFilter(state.filter, searchQuery);
    if (resetIdx) {
      studyIdx = 0;
    } else {
      const saved = state.posByFilter[state.filter] || 0;
      studyIdx = Math.min(Math.max(0, saved), Math.max(0, studyList.length - 1));
    }
    tempQuizAnswer = null;
    renderStudyCard();
  }

  function renderMediaInto(container, q, autoPlayVideo) {
    container.innerHTML = '';
    if (q.type === 'video' && q.video) {
      container.style.display = 'block';
      const wrap = document.createElement('div');
      wrap.className = 'q-video-wrap';
      const vid = document.createElement('video');
      vid.className = 'q-video';
      vid.src = `./assets/${q.video}`;
      vid.controls = true;
      vid.playsInline = true;
      vid.muted = true; // official hazard videos have no audio track; muted allows smooth mobile autoplay
      vid.preload = 'metadata';
      if (autoPlayVideo) {
        vid.autoplay = true;
      }
      wrap.appendChild(vid);
      container.appendChild(wrap);
    } else if (q.image) {
      container.style.display = 'block';
      const img = document.createElement('img');
      img.className = 'q-img';
      img.src = `./assets/${q.image}`;
      img.alt = `Hình câu ${q.num}`;
      img.onclick = () => openLightbox(img.src);
      container.appendChild(img);
    } else {
      container.style.display = 'none';
    }
  }

  function renderStudyCard() {
    const card = document.getElementById('studyCard');
    const q = currentStudyQuestion();
    refreshCounters();

    // Update filter chip UI
    document.querySelectorAll('#filterChips .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === state.filter);
    });
    document.getElementById('modeReveal').classList.toggle('active', state.studyMode === 'reveal');
    document.getElementById('modeQuiz').classList.toggle('active', state.studyMode === 'quiz');

    if (!q) {
      card.style.display = 'block';
      document.getElementById('studyBadgeNum').textContent = '0 / 0';
      document.getElementById('studyBadgeTopic').textContent = '';
      document.getElementById('studyMedia').style.display = 'none';
      document.getElementById('studyStem').textContent =
        state.filter === 'wrong'
          ? '🎉 Anh chưa có câu nào làm sai! Hãy sang mục Tự chọn hoặc Thi thử 50 câu.'
          : state.filter === 'star'
          ? 'Chưa có câu đánh dấu sao nào. Bấm "⭐ Lưu" ở câu bất kỳ để gom vào đây.'
          : 'Không tìm thấy câu hỏi khớp từ khóa.';
      document.getElementById('studyOptions').innerHTML = '';
      document.getElementById('studyNote').style.display = 'none';
      document.getElementById('navPosLabel').textContent = '0 / 0';
      document.getElementById('btnPrevQ').disabled = true;
      document.getElementById('btnNextQ').disabled = true;
      return;
    }

    // Mark seen & persist position
    state.seen[q.id] = 1;
    if (!searchQuery) {
      state.posByFilter[state.filter] = studyIdx;
    }
    saveState();
    refreshCounters();

    const numBadge = document.getElementById('studyBadgeNum');
    if (q.type === 'video') {
      numBadge.className = 'badge badge-video';
      numBadge.textContent = `🎬 Video ${q.video_num} (Mã ${q.video_code})`;
    } else {
      numBadge.className = 'badge badge-num';
      numBadge.textContent = `Câu ${q.num} / 1090`;
    }
    document.getElementById('studyBadgeTopic').textContent = q.topic || q.part;

    const starBtn = document.getElementById('btnToggleStar');
    const isStar = !!state.star[q.id];
    starBtn.textContent = isStar ? '⭐ Đã lưu' : '☆ Lưu';
    starBtn.classList.toggle('starred', isStar);
    updateSingleAudioBtn();

    renderMediaInto(document.getElementById('studyMedia'), q, false);
    document.getElementById('studyStem').textContent = q.question;

    const optsEl = document.getElementById('studyOptions');
    optsEl.innerHTML = '';
    q.options.forEach((optText, idx) => {
      const optNum = idx + 1;
      const btn = document.createElement('button');
      btn.className = 'opt-btn';

      if (state.studyMode === 'reveal') {
        if (optNum === q.answer) btn.classList.add('correct');
        else btn.classList.add('muted');
      } else if (tempQuizAnswer !== null) {
        if (optNum === q.answer) btn.classList.add('correct');
        else if (optNum === tempQuizAnswer) btn.classList.add('wrong');
        else btn.classList.add('muted');
      }

      const numCircle = document.createElement('span');
      numCircle.className = 'opt-num';
      numCircle.textContent =
        (state.studyMode === 'reveal' && optNum === q.answer) || (tempQuizAnswer !== null && optNum === q.answer)
          ? '✓'
          : optNum;

      const contentDiv = document.createElement('div');
      contentDiv.className = 'opt-content';
      if (q.option_images && q.option_images[idx]) {
        const oimg = document.createElement('img');
        oimg.className = 'opt-choice-img';
        oimg.src = `./assets/${q.option_images[idx]}`;
        oimg.alt = optText;
        contentDiv.appendChild(oimg);
      }
      const txtSpan = document.createElement('span');
      txtSpan.textContent = optText;
      contentDiv.appendChild(txtSpan);

      btn.appendChild(numCircle);
      btn.appendChild(contentDiv);

      btn.onclick = () => {
        if (state.studyMode === 'reveal') {
          playSingleQuestionMp3(q);
          return;
        }
        tempQuizAnswer = optNum;
        if (optNum !== q.answer) {
          state.wrong[q.id] = (state.wrong[q.id] || 0) + 1;
        } else if (state.filter === 'wrong' && state.wrong[q.id]) {
          // Allow removing from wrong list when answered right in Wrong filter
          delete state.wrong[q.id];
        }
        saveState();
        renderStudyCard();
      };
      optsEl.appendChild(btn);
    });

    const noteEl = document.getElementById('studyNote');
    if (q.note) {
      noteEl.style.display = 'block';
      noteEl.textContent = q.note;
    } else if (state.wrong[q.id]) {
      noteEl.style.display = 'block';
      noteEl.innerHTML = `⚠️ Anh từng làm sai câu này (${state.wrong[q.id]} lần). Đáp án đúng là <b>(${q.answer})</b>.`;
    } else {
      noteEl.style.display = 'none';
    }

    document.getElementById('navPosLabel').textContent = `${studyIdx + 1} / ${studyList.length}`;
    document.getElementById('btnPrevQ').disabled = studyIdx <= 0;
    document.getElementById('btnNextQ').disabled = studyIdx >= studyList.length - 1;
  }

  document.querySelectorAll('#filterChips .chip').forEach((chip) => {
    chip.onclick = () => {
      state.filter = chip.dataset.filter;
      saveState();
      syncStudyList(false);
    };
  });

  document.getElementById('modeReveal').onclick = () => {
    state.studyMode = 'reveal';
    tempQuizAnswer = null;
    saveState();
    renderStudyCard();
  };
  document.getElementById('modeQuiz').onclick = () => {
    state.studyMode = 'quiz';
    tempQuizAnswer = null;
    saveState();
    renderStudyCard();
  };

  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  searchInput.oninput = () => {
    searchQuery = searchInput.value;
    searchClear.style.display = searchQuery ? 'flex' : 'none';
    syncStudyList(true);
  };
  searchClear.onclick = () => {
    searchInput.value = '';
    searchQuery = '';
    searchClear.style.display = 'none';
    syncStudyList(false);
  };

  document.getElementById('btnPrevQ').onclick = () => {
    if (studyIdx > 0) {
      studyIdx--;
      tempQuizAnswer = null;
      renderStudyCard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  document.getElementById('btnNextQ').onclick = () => {
    if (studyIdx < studyList.length - 1) {
      studyIdx++;
      tempQuizAnswer = null;
      renderStudyCard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Swipe Left/Right on Study Card
  let touchStartX = 0;
  let touchStartY = 0;
  const studyCardEl = document.getElementById('studyCard');
  studyCardEl.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  }, { passive: true });
  studyCardEl.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    const dy = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && studyIdx < studyList.length - 1) {
        studyIdx++;
        tempQuizAnswer = null;
        renderStudyCard();
      } else if (dx > 0 && studyIdx > 0) {
        studyIdx--;
        tempQuizAnswer = null;
        renderStudyCard();
      }
    }
  }, { passive: true });

  document.getElementById('btnToggleStar').onclick = () => {
    const q = currentStudyQuestion();
    if (!q) return;
    if (state.star[q.id]) delete state.star[q.id];
    else state.star[q.id] = 1;
    saveState();
    renderStudyCard();
  };

  document.getElementById('btnPlaySingleMp3').onclick = () => {
    const q = currentStudyQuestion();
    if (q) playSingleQuestionMp3(q);
  };

  // Question Grid Modal (shared by Study & Exam)
  let gridMode = 'study';
  function openQuestionGrid(mode) {
    gridMode = mode;
    const modal = document.getElementById('gridModal');
    const container = document.getElementById('gridContainer');
    container.innerHTML = '';

    if (mode === 'study') {
      document.getElementById('gridModalTitle').textContent = `Chọn nhanh câu hỏi (${studyList.length} câu)`;
      studyList.forEach((q, idx) => {
        const cell = document.createElement('button');
        cell.className = 'grid-cell';
        if (idx === studyIdx) cell.classList.add('current');
        else if (state.wrong[q.id]) cell.classList.add('wrong');
        else if (state.seen[q.id]) cell.classList.add('seen');
        cell.textContent = q.type === 'video' ? `V${q.video_num}` : q.num;
        cell.onclick = () => {
          studyIdx = idx;
          tempQuizAnswer = null;
          modal.classList.remove('open');
          renderStudyCard();
        };
        container.appendChild(cell);
      });
    } else if (mode === 'exam' && activeExam) {
      document.getElementById('gridModalTitle').textContent = 'Bảng 50 câu trong đề thi';
      activeExam.items.forEach((q, idx) => {
        const cell = document.createElement('button');
        cell.className = 'grid-cell';
        if (idx === activeExam.idx) cell.classList.add('current');
        else if (activeExam.answers[idx]) cell.classList.add('seen');
        cell.textContent = idx + 1;
        cell.onclick = () => {
          activeExam.idx = idx;
          modal.classList.remove('open');
          renderExamQuestion();
        };
        container.appendChild(cell);
      });
    }
    modal.classList.add('open');
  }

  document.getElementById('btnOpenGrid').onclick = () => openQuestionGrid('study');
  document.getElementById('topProgressPill').onclick = () => {
    switchTab('tab-study');
    openQuestionGrid('study');
  };
  document.getElementById('btnCloseGrid').onclick = () => {
    document.getElementById('gridModal').classList.remove('open');
  };

  // Lightbox
  function openLightbox(src) {
    const lb = document.getElementById('imgLightbox');
    document.getElementById('lightboxImg').src = src;
    lb.classList.add('open');
  }
  document.getElementById('imgLightbox').onclick = () => {
    document.getElementById('imgLightbox').classList.remove('open');
  };

  // ================= TAB 2: HANDS-FREE MP3 RADIO =================
  const radioAudio = new Audio();
  radioAudio.preload = 'auto';
  let radioList = [];
  let radioPlaying = false;
  let radioNextTimer = null;

  const playlistSel = document.getElementById('audioPlaylistSelect');
  playlistSel.value = state.audioPlaylist || 'all';

  function syncRadioList(keepIndex) {
    radioList = getListByFilter(state.audioPlaylist, '');
    if (!keepIndex || state.audioIdx >= radioList.length) {
      state.audioIdx = 0;
    }
    renderRadioCard();
  }

  function renderRadioCard() {
    const q = radioList[state.audioIdx];
    const playBtn = document.getElementById('btnAudioPlayPause');
    playBtn.textContent = radioPlaying ? '⏸' : '▶';

    document.querySelectorAll('.speed-pill').forEach((b) => {
      b.classList.toggle('active', parseFloat(b.dataset.rate) === (state.audioRate || 1));
    });

    if (!q) {
      document.getElementById('audioCounterLabel').textContent = '0 / 0';
      document.getElementById('audioQBadge').textContent = 'Trống';
      document.getElementById('audioTopicLabel').textContent = '';
      document.getElementById('audioQStem').textContent = 'Danh sách này hiện chưa có câu hỏi nào.';
      document.getElementById('audioAnsBox').textContent = '';
      document.getElementById('audioMediaPreview').style.display = 'none';
      return;
    }

    document.getElementById('audioCounterLabel').textContent = `${state.audioIdx + 1} / ${radioList.length}`;
    document.getElementById('audioQBadge').textContent =
      q.type === 'video' ? `🎬 Video ${q.video_num} (${q.video_code})` : `Câu ${q.num}`;
    document.getElementById('audioTopicLabel').textContent = q.topic || q.part;
    document.getElementById('audioQStem').textContent = q.question;
    document.getElementById('audioAnsBox').textContent = `✓ Đáp án (${q.answer}): ${q.options[q.answer - 1]}`;

    const prevEl = document.getElementById('audioMediaPreview');
    prevEl.innerHTML = '';
    if (q.image) {
      prevEl.style.display = 'block';
      const im = document.createElement('img');
      im.src = `./assets/${q.image}`;
      im.style.maxHeight = '110px';
      im.style.maxWidth = '100%';
      im.style.objectFit = 'contain';
      prevEl.appendChild(im);
    } else {
      prevEl.style.display = 'none';
    }
  }

  function playCurrentRadioTrack() {
    clearTimeout(radioNextTimer);
    const q = radioList[state.audioIdx];
    if (!q) {
      stopRadio();
      return;
    }
    singleAudio.pause();
    singlePlayingId = null;
    radioPlaying = true;
    state.seen[q.id] = 1;
    saveState();
    refreshCounters();
    renderRadioCard();

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: q.type === 'video' ? `Câu Video ${q.video_num}` : `Câu ${q.num} / 1090`,
          artist: 'Ôn Thi Ô Tô Đài Loan (ROC 115)',
          album: q.part,
          artwork: [{ src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => stepRadio(-1));
        navigator.mediaSession.setActionHandler('nexttrack', () => stepRadio(1));
        navigator.mediaSession.setActionHandler('pause', () => stopRadio());
        navigator.mediaSession.setActionHandler('play', () => playCurrentRadioTrack());
      } catch (e) {}
    }

    const advanceNext = () => {
      if (!radioPlaying) return;
      radioNextTimer = setTimeout(() => {
        if (!radioPlaying) return;
        state.audioIdx = (state.audioIdx + 1) % radioList.length;
        saveState();
        playCurrentRadioTrack();
      }, 550);
    };

    radioAudio.src = `./assets/mp3/${q.id}.mp3`;
    radioAudio.playbackRate = state.audioRate || 1;
    radioAudio.onended = advanceNext;
    radioAudio.onerror = () => speakFallback(q, advanceNext);
    radioAudio.play().catch(() => speakFallback(q, advanceNext));
  }

  function stopRadio() {
    clearTimeout(radioNextTimer);
    radioPlaying = false;
    radioAudio.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderRadioCard();
  }

  function stepRadio(delta) {
    if (!radioList.length) return;
    state.audioIdx = (state.audioIdx + delta + radioList.length) % radioList.length;
    saveState();
    if (radioPlaying) playCurrentRadioTrack();
    else renderRadioCard();
  }

  playlistSel.onchange = () => {
    state.audioPlaylist = playlistSel.value;
    state.audioIdx = 0;
    saveState();
    const wasPlaying = radioPlaying;
    stopRadio();
    syncRadioList(false);
    if (wasPlaying) playCurrentRadioTrack();
  };

  document.getElementById('btnAudioPlayPause').onclick = () => {
    if (radioPlaying) stopRadio();
    else playCurrentRadioTrack();
  };
  document.getElementById('btnAudioPrev').onclick = () => stepRadio(-1);
  document.getElementById('btnAudioNext').onclick = () => stepRadio(1);

  document.querySelectorAll('.speed-pill').forEach((btn) => {
    btn.onclick = () => {
      state.audioRate = parseFloat(btn.dataset.rate);
      radioAudio.playbackRate = state.audioRate;
      singleAudio.playbackRate = state.audioRate;
      saveState();
      renderRadioCard();
    };
  });

  document.getElementById('audioJumpInput').onchange = (e) => {
    const val = parseInt(e.target.value, 10);
    if (!val || !radioList.length) return;
    const foundIdx = radioList.findIndex((q) => q.num === val);
    state.audioIdx = foundIdx >= 0 ? foundIdx : Math.min(Math.max(0, val - 1), radioList.length - 1);
    saveState();
    if (radioPlaying) playCurrentRadioTrack();
    else renderRadioCard();
  };

  // ================= TAB 3: MOCK EXAM (50 QUESTIONS, 30 MIN, 85 PASS) =================
  let activeExam = null;
  let examTimerInterval = null;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickExamPool(pool, count, preferUnseen) {
    if (!preferUnseen) return shuffle(pool).slice(0, count);
    const unseen = shuffle(pool.filter((q) => !state.tested[q.id]));
    const seen = shuffle(pool.filter((q) => !!state.tested[q.id]));
    return unseen.concat(seen).slice(0, count);
  }

  function renderExamHistory() {
    const box = document.getElementById('examHistoryBox');
    const list = document.getElementById('examHistoryList');
    if (!state.examHistory || !state.examHistory.length) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'block';
    list.innerHTML = '';
    state.examHistory.slice(0, 6).forEach((h) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;padding:8px 12px;background:#F8FAFC;border-radius:10px;border:1px solid #E2E8F0;font-size:13.5px;';
      row.innerHTML = `<span>${h.time}</span><strong style="color:${h.score >= 85 ? '#059669' : '#DC2626'}">${h.score}/100 điểm (${h.score >= 85 ? 'ĐẬU' : 'TRƯỢT'})</strong>`;
      list.appendChild(row);
    });
  }

  function startNewExam() {
    stopAllAudio();
    const preferUnseen = document.getElementById('chkPreferUnseen').checked;
    const videos = BANK.filter((q) => q.type === 'video');
    const written = BANK.filter((q) => q.type === 'written');

    // Official ROC 115 structure: 5 hazard videos + 45 written multiple-choice = 50 questions
    const pickedVideos = pickExamPool(videos, 5, preferUnseen);
    const pickedWritten = pickExamPool(written, 45, preferUnseen);
    const items = pickedVideos.concat(pickedWritten);

    activeExam = {
      items,
      answers: new Array(items.length).fill(null),
      idx: 0,
      remainingSec: 30 * 60,
    };

    document.getElementById('examIntroView').style.display = 'none';
    document.getElementById('examResultView').style.display = 'none';
    document.getElementById('examActiveView').style.display = 'block';

    clearInterval(examTimerInterval);
    examTimerInterval = setInterval(() => {
      if (!activeExam) return;
      activeExam.remainingSec--;
      updateExamTimerUI();
      if (activeExam.remainingSec <= 0) {
        finishExam(true);
      }
    }, 1000);

    updateExamTimerUI();
    renderExamQuestion();
  }

  function updateExamTimerUI() {
    if (!activeExam) return;
    const m = Math.floor(Math.max(0, activeExam.remainingSec) / 60);
    const s = Math.max(0, activeExam.remainingSec) % 60;
    document.getElementById('examTimerText').textContent = `⏱ ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderExamQuestion() {
    if (!activeExam) return;
    const q = activeExam.items[activeExam.idx];
    const doneCount = activeExam.answers.filter((a) => a !== null).length;
    document.getElementById('examProgressText').textContent = `Câu ${activeExam.idx + 1}/50 (Đã làm ${doneCount}/50)`;
    document.getElementById('examQNumBadge').textContent =
      q.type === 'video' ? `🎬 Câu ${activeExam.idx + 1} (Video)` : `Câu ${activeExam.idx + 1} / 50`;
    document.getElementById('examBankIdBadge').textContent =
      q.type === 'video' ? `Mã video ${q.video_code}` : `Đề gốc #${q.num}`;

    renderMediaInto(document.getElementById('examMedia'), q, q.type === 'video');
    document.getElementById('examStem').textContent = q.question;

    const optsEl = document.getElementById('examOptions');
    optsEl.innerHTML = '';
    q.options.forEach((optText, oi) => {
      const choice = oi + 1;
      const btn = document.createElement('button');
      btn.className = 'opt-btn';
      if (activeExam.answers[activeExam.idx] === choice) {
        btn.classList.add('selected-exam');
      }
      const numSpan = document.createElement('span');
      numSpan.className = 'opt-num';
      numSpan.textContent = choice;

      const contentDiv = document.createElement('div');
      contentDiv.className = 'opt-content';
      if (q.option_images && q.option_images[oi]) {
        const oimg = document.createElement('img');
        oimg.className = 'opt-choice-img';
        oimg.src = `./assets/${q.option_images[oi]}`;
        contentDiv.appendChild(oimg);
      }
      const txtSpan = document.createElement('span');
      txtSpan.textContent = optText;
      contentDiv.appendChild(txtSpan);

      btn.appendChild(numSpan);
      btn.appendChild(contentDiv);
      btn.onclick = () => {
        activeExam.answers[activeExam.idx] = choice;
        renderExamQuestion();
        // Auto-advance after short delay if not last question
        if (activeExam.idx < activeExam.items.length - 1) {
          setTimeout(() => {
            if (activeExam && activeExam.answers[activeExam.idx] === choice) {
              activeExam.idx++;
              renderExamQuestion();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }, 240);
        }
      };
      optsEl.appendChild(btn);
    });

    document.getElementById('btnExamPrev').disabled = activeExam.idx <= 0;
    document.getElementById('btnExamNext').disabled = activeExam.idx >= activeExam.items.length - 1;
  }

  function finishExam(autoTimeout) {
    if (!activeExam) return;
    const unanswered = activeExam.answers.filter((a) => a === null).length;
    if (!autoTimeout && unanswered > 0) {
      if (!confirm(`Anh còn ${unanswered} câu chưa chọn đáp án. Vẫn nộp bài ngay chứ?`)) {
        return;
      }
    }
    clearInterval(examTimerInterval);

    let correctCount = 0;
    const wrongItems = [];
    activeExam.items.forEach((q, idx) => {
      state.tested[q.id] = 1;
      state.seen[q.id] = 1;
      const picked = activeExam.answers[idx];
      if (picked === q.answer) {
        correctCount++;
      } else {
        state.wrong[q.id] = (state.wrong[q.id] || 0) + 1;
        wrongItems.push({ q, picked, examNo: idx + 1 });
      }
    });

    const score = correctCount * 2;
    const passed = score >= 85;
    const nowStr = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    state.examHistory.unshift({ time: nowStr, score, correctCount });
    state.examHistory = state.examHistory.slice(0, 15);
    saveState();
    refreshCounters();

    document.getElementById('examActiveView').style.display = 'none';
    document.getElementById('examResultView').style.display = 'block';

    const banner = document.getElementById('examResultBanner');
    banner.className = `result-banner ${passed ? 'pass' : 'fail'}`;
    banner.innerHTML = `
      <div style="font-size:36px;">${passed ? '🎉 ĐẬU RỒI!' : '💪 CỐ THÊM CHÚT NỮA!'}</div>
      <div style="font-size:28px;font-weight:900;margin:4px 0;">${score} / 100 điểm</div>
      <div style="font-size:14.5px;">Đúng <b>${correctCount}/50</b> câu • Sai <b>${50 - correctCount}</b> câu (Chuẩn đậu: ≥ 85 điểm / sai tối đa 7 câu)</div>
      ${wrongItems.length ? `<div style="font-size:13px;margin-top:6px;">Đã tự động lưu ${wrongItems.length} câu chưa đúng vào mục <b>❌ Câu sai</b> để anh ôn lại!</div>` : ''}
    `;

    const revEl = document.getElementById('examReviewList');
    revEl.innerHTML = '';
    const toShow = wrongItems.length ? wrongItems : activeExam.items.map((q, idx) => ({ q, picked: activeExam.answers[idx], examNo: idx + 1 }));

    const title = document.createElement('h3');
    title.style.margin = '4px 0';
    title.textContent = wrongItems.length ? `🔍 Xem lại ${wrongItems.length} câu làm sai / bỏ trống:` : '✅ Tuyệt đỉnh 100/100! Toàn bộ 50 câu đều chính xác:';
    revEl.appendChild(title);

    toShow.forEach(({ q, picked, examNo }) => {
      const box = document.createElement('div');
      box.className = 'q-card';
      let mediaHtml = '';
      if (q.image) {
        mediaHtml = `<div style="text-align:center;margin:6px 0;"><img src="./assets/${q.image}" style="max-height:120px;max-width:100%;object-fit:contain;" /></div>`;
      } else if (q.type === 'video') {
        mediaHtml = `<div style="margin:6px 0;"><video src="./assets/${q.video}" controls playsinline muted style="width:100%;max-height:200px;border-radius:10px;background:#000;"></video></div>`;
      }
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span class="badge badge-num">Câu ${examNo} (${q.type === 'video' ? 'Video ' + q.video_code : 'Đề #' + q.num})</span>
        </div>
        ${mediaHtml}
        <div style="font-weight:700;margin-bottom:8px;">${q.question}</div>
        ${picked ? `<div style="padding:8px 10px;border-radius:9px;background:#FEF2F2;color:#991B1B;margin-bottom:6px;font-size:14.5px;">✗ Anh chọn (${picked}): ${q.options[picked - 1]}</div>` : `<div style="padding:8px 10px;border-radius:9px;background:#FEF2F2;color:#991B1B;margin-bottom:6px;font-size:14.5px;">✗ Chưa chọn đáp án</div>`}
        <div style="padding:8px 10px;border-radius:9px;background:#ECFDF5;border:1px solid #10B981;color:#064E3B;font-weight:700;font-size:14.5px;">✓ Đáp án đúng (${q.answer}): ${q.options[q.answer - 1]}</div>
      `;
      revEl.appendChild(box);
    });

    activeExam = null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.getElementById('btnStartExam').onclick = startNewExam;
  document.getElementById('btnRetryNewExam').onclick = startNewExam;
  document.getElementById('btnBackExamIntro').onclick = () => {
    document.getElementById('examResultView').style.display = 'none';
    document.getElementById('examIntroView').style.display = 'block';
    renderExamHistory();
  };
  document.getElementById('btnExamPrev').onclick = () => {
    if (activeExam && activeExam.idx > 0) {
      activeExam.idx--;
      renderExamQuestion();
    }
  };
  document.getElementById('btnExamNext').onclick = () => {
    if (activeExam && activeExam.idx < activeExam.items.length - 1) {
      activeExam.idx++;
      renderExamQuestion();
    }
  };
  document.getElementById('btnExamGrid').onclick = () => openQuestionGrid('exam');
  document.getElementById('btnExamSubmit').onclick = () => finishExam(false);

  // ================= TAB 4: DOCS & SHORTCUTS =================
  document.getElementById('btnJumpWrong').onclick = () => {
    state.filter = 'wrong';
    saveState();
    switchTab('tab-study');
    syncStudyList(true);
  };
  document.getElementById('btnJumpStar').onclick = () => {
    state.filter = 'star';
    saveState();
    switchTab('tab-study');
    syncStudyList(true);
  };
  document.getElementById('btnClearWrong').onclick = () => {
    if (!Object.keys(state.wrong).length) return;
    if (confirm('Xóa toàn bộ danh sách câu từng làm sai?')) {
      state.wrong = {};
      saveState();
      refreshCounters();
    }
  };

  // ================= BOTTOM TAB NAVIGATION =================
  function switchTab(tabId) {
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === tabId);
    });
    document.querySelectorAll('.bnav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    if (tabId !== 'tab-audio' && singlePlayingId) {
      singleAudio.pause();
      singlePlayingId = null;
      updateSingleAudioBtn();
    }
    if (tabId === 'tab-audio') {
      syncRadioList(true);
    } else if (tabId === 'tab-exam' && !activeExam) {
      renderExamHistory();
    }
    refreshCounters();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  document.querySelectorAll('.bnav-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // Keyboard shortcuts for desktop comfort
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const studyActive = document.getElementById('tab-study').classList.contains('active');
    if (studyActive) {
      if (e.key === 'ArrowRight') document.getElementById('btnNextQ').click();
      else if (e.key === 'ArrowLeft') document.getElementById('btnPrevQ').click();
    }
  });

  // Register Service Worker on HTTPS/localhost for offline PWA support on iOS & Web
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initial boot
  syncStudyList(false);
  syncRadioList(true);
  renderExamHistory();
  refreshCounters();
})();
