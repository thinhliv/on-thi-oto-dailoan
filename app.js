(function () {
  'use strict';

  const BANK = window.QUESTIONS_BANK || [];
  const STORAGE_KEY = 'tw_car_vn_roc115_state_v1';

  // Questions that need eyes (sign image / option images / hazard video) — excluded from MP3 radio
  function isVisualQ(q) {
    return !!(q && (q.type === 'video' || q.image || (q.option_images && q.option_images.length)));
  }

  // Load persisted study progress (compatible with v1 so 57/1100 progress is preserved)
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
          studyMode: p.studyMode || 'reveal',
          audioPlaylist: p.audioPlaylist || 'all',
          audioIdx: p.audioIdx || 0,
          audioRate: p.audioRate || 1,
          audioLoopMode: p.audioLoopMode || 'all',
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
      audioLoopMode: 'all',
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

  function foldVi(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  BANK.forEach((q) => {
    q._search = foldVi(
      `${q.num} ${q.id} ${q.video_code || ''} ${q.question} ${q.options.join(' ')} ${q.topic || ''}`
    );
  });

  // Compact countdown to Jan 26 exam
  (function updateCountdown() {
    const now = new Date();
    const examYear =
      now.getMonth() === 0 && now.getDate() <= 26
        ? now.getFullYear()
        : now.getFullYear() + (now.getMonth() > 0 ? 1 : 0);
    const examDate = new Date(examYear, 0, 26, 8, 0, 0);
    const diffDays = Math.ceil((examDate - now) / (1000 * 60 * 60 * 24));
    const el = document.getElementById('countdownSub');
    if (el && diffDays >= 0 && diffDays <= 120) {
      el.textContent = `Còn ${diffDays} ngày • Thi 26/01 • Đại Từ`;
    }
  })();

  // Install Strip (PWA / iOS / Android Web)
  let deferredPrompt = null;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    window.location.protocol === 'file:' ||
    navigator.userAgent.includes('TwCarExamAPK');

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installBar = document.getElementById('installBar');
  const btnInstallAction = document.getElementById('btnInstallAction');

  if (!isStandalone && !state.hideInstall) {
    if (isIOS) {
      installBar.style.display = 'block';
      document.getElementById('installText').innerHTML = '<b>iPhone:</b> Xuất ra màn hình chính như App gốc';
      btnInstallAction.textContent = 'Cách cài';
      btnInstallAction.onclick = () => document.getElementById('iosModal').classList.add('open');
    } else if (/Android/i.test(navigator.userAgent)) {
      installBar.style.display = 'block';
      document.getElementById('installText').innerHTML = '<b>Android:</b> Tải bản <b>.APK</b> chạy Offline trọn bộ';
      btnInstallAction.textContent = 'Tải APK';
      btnInstallAction.onclick = () => {
        window.location.href =
          'https://github.com/thinhliv/on-thi-oto-dailoan/releases/download/v1.15.0/OnThiOtoDaiLoan_MagicOS11_v2.2.0.apk';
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

  if (window.location.protocol === 'file:' || navigator.userAgent.includes('TwCarExamAPK')) {
    const apkLink = document.getElementById('apkDownloadLink');
    if (apkLink) apkLink.style.display = 'none';
  }

  // Filter & Search
  let searchQuery = '';
  function getListByFilter(filterName, queryStr) {
    let list = BANK;
    if (filterName === 'video') list = BANK.filter((q) => q.type === 'video');
    else if (filterName === 'visual') list = BANK.filter(isVisualQ);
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

  // Collapsible Search Drawer controls
  const searchDrawer = document.getElementById('searchDrawer');
  const btnToggleSearch = document.getElementById('btnToggleSearch');
  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  const searchActiveDot = document.getElementById('searchActiveDot');

  function updateSearchBadge() {
    const hasQ = !!searchQuery.trim();
    searchActiveDot.style.display = hasQ ? 'block' : 'none';
    btnToggleSearch.classList.toggle('active', searchDrawer.classList.contains('open') || hasQ);
  }

  btnToggleSearch.onclick = () => {
    const willOpen = !searchDrawer.classList.contains('open');
    searchDrawer.classList.toggle('open', willOpen);
    updateSearchBadge();
    if (willOpen) {
      switchTab('tab-study');
      setTimeout(() => searchInput.focus(), 40);
    }
  };

  searchInput.oninput = () => {
    searchQuery = searchInput.value;
    updateSearchBadge();
    syncStudyList(true);
  };

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      searchInput.blur();
      if (!searchQuery.trim()) {
        searchDrawer.classList.remove('open');
        updateSearchBadge();
      }
    }
  });

  searchClear.onclick = () => {
    if (searchQuery) {
      searchInput.value = '';
      searchQuery = '';
      syncStudyList(false);
    }
    searchDrawer.classList.remove('open');
    updateSearchBadge();
  };

  // Global Audio Engine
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
    const u = new SpeechSynthesisUtterance(
      `Câu ${q.num}. ${q.question}. Đáp án đúng, số ${q.answer}: ${ansText}`
    );
    u.lang = 'vi-VN';
    u.rate = state.audioRate || 1;
    u.onend = () => {
      if (onEnd) onEnd();
    };
    u.onerror = () => {
      if (onEnd) onEnd();
    };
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
    const lbl = document.getElementById('singleMp3Label');
    const curQ = currentStudyQuestion();
    if (!btn || !lbl || !curQ) return;
    const active = singlePlayingId === curQ.id && !singleAudio.paused;
    lbl.textContent = active ? 'Dừng' : 'Nghe';
    btn.classList.toggle('playing', active);
  }

  function refreshCounters() {
    const seenCount = Object.keys(state.seen).length;
    const wrongCount = Object.keys(state.wrong).length;
    const starCount = Object.keys(state.star).length;
    const testedCount = Object.keys(state.tested).length;

    document.getElementById('topProgressText').textContent = `${seenCount} / ${BANK.length}`;
    document.getElementById('chipWrong').textContent = `Sai ${wrongCount}`;
    document.getElementById('chipStar').textContent = `Lưu ${starCount}`;
    document.getElementById('statWrongCount').textContent = wrongCount;
    document.getElementById('statStarCount').textContent = starCount;
    const pct = BANK.length ? Math.round((seenCount / BANK.length) * 100) : 0;
    document.getElementById('statSeenSummary').textContent = `Đã học qua: ${seenCount} / ${BANK.length} câu (${pct}%)`;
    document.getElementById('examCoverageStat').textContent = `${testedCount} / ${BANK.length}`;
  }

  // ================= TAB 1: STUDY (1-SCREEN) =================
  let studyList = [];
  let studyIdx = 0;
  let tempQuizAnswer = null;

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
      vid.muted = true;
      vid.preload = 'metadata';
      if (autoPlayVideo) vid.autoplay = true;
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

  const CHECK_SVG =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  function renderStudyCard() {
    const q = currentStudyQuestion();
    const cardBody = document.getElementById('studyCardBody');
    if (cardBody) cardBody.scrollTop = 0;

    refreshCounters();

    document.querySelectorAll('#filterChips .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === state.filter);
    });
    document.getElementById('modeReveal').classList.toggle('active', state.studyMode === 'reveal');
    document.getElementById('modeQuiz').classList.toggle('active', state.studyMode === 'quiz');

    if (!q) {
      document.getElementById('studyBadgeNum').textContent = '0 / 0';
      document.getElementById('studyBadgeTopic').textContent = '';
      document.getElementById('studyMedia').style.display = 'none';
      document.getElementById('studyStem').textContent =
        state.filter === 'wrong'
          ? 'Chưa có câu làm sai nào. Hãy thử chế độ Tự chọn hoặc Thi thử 50 câu.'
          : state.filter === 'star'
          ? 'Chưa có câu đánh dấu nào. Chạm biểu tượng ngôi sao ở góc phải câu hỏi để lưu.'
          : 'Không tìm thấy câu hỏi khớp từ khóa.';
      document.getElementById('studyOptions').innerHTML = '';
      document.getElementById('studyNote').style.display = 'none';
      document.getElementById('navPosLabel').textContent = '0 / 0';
      document.getElementById('btnPrevQ').disabled = true;
      document.getElementById('btnNextQ').disabled = true;
      return;
    }

    state.seen[q.id] = 1;
    if (!searchQuery) {
      state.posByFilter[state.filter] = studyIdx;
    }
    saveState();
    refreshCounters();

    const numBadge = document.getElementById('studyBadgeNum');
    if (q.type === 'video') {
      numBadge.className = 'badge badge-video';
      numBadge.textContent = `Video ${q.video_num} • ${q.video_code}`;
    } else {
      numBadge.className = 'badge badge-num';
      numBadge.textContent = `Câu ${q.num}/1090`;
    }
    document.getElementById('studyBadgeTopic').textContent = q.topic || q.part;

    const starBtn = document.getElementById('btnToggleStar');
    const isStar = !!state.star[q.id];
    starBtn.classList.toggle('starred', isStar);
    updateSingleAudioBtn();

    renderMediaInto(document.getElementById('studyMedia'), q, false);
    document.getElementById('studyStem').textContent = q.question;

    const optsEl = document.getElementById('studyOptions');
    optsEl.innerHTML = '';
    q.options.forEach((optText, idx) => {
      const optNum = idx + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn';

      const showCorrect =
        (state.studyMode === 'reveal' && optNum === q.answer) ||
        (tempQuizAnswer !== null && optNum === q.answer);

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
      if (showCorrect) {
        numCircle.innerHTML = CHECK_SVG;
      } else {
        numCircle.textContent = optNum;
      }

      const contentDiv = document.createElement('div');
      contentDiv.className = 'opt-content';
      if (q.option_images && q.option_images[idx]) {
        const oimg = document.createElement('img');
        oimg.className = 'opt-choice-img';
        oimg.src = `./assets/${q.option_images[idx]}`;
        oimg.alt = optText;
        oimg.onclick = (ev) => {
          ev.stopPropagation();
          openLightbox(oimg.src);
        };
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
      noteEl.innerHTML = `Từng chọn sai (${state.wrong[q.id]} lần) • Đáp án chuẩn: <b>(${q.answer})</b>`;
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

  document.getElementById('btnPrevQ').onclick = () => {
    if (studyIdx > 0) {
      studyIdx--;
      tempQuizAnswer = null;
      renderStudyCard();
    }
  };
  document.getElementById('btnNextQ').onclick = () => {
    if (studyIdx < studyList.length - 1) {
      studyIdx++;
      tempQuizAnswer = null;
      renderStudyCard();
    }
  };

  // Swipe Left/Right on Study Card
  let touchStartX = 0;
  let touchStartY = 0;
  const studyCardEl = document.getElementById('studyCard');
  studyCardEl.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    },
    { passive: true }
  );
  studyCardEl.addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      const dy = e.changedTouches[0].screenY - touchStartY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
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
    },
    { passive: true }
  );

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

  // Question Grid Modal
  function openQuestionGrid(mode) {
    const modal = document.getElementById('gridModal');
    const container = document.getElementById('gridContainer');
    container.innerHTML = '';

    if (mode === 'study') {
      document.getElementById('gridModalTitle').textContent = `Chọn nhanh câu hỏi (${studyList.length} câu)`;
      studyList.forEach((q, idx) => {
        const cell = document.createElement('button');
        cell.type = 'button';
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
        cell.type = 'button';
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
  document.getElementById('gridModal').onclick = (e) => {
    if (e.target.id === 'gridModal') e.currentTarget.classList.remove('open');
  };

  function openLightbox(src) {
    const lb = document.getElementById('imgLightbox');
    document.getElementById('lightboxImg').src = src;
    lb.classList.add('open');
  }
  document.getElementById('imgLightbox').onclick = () => {
    document.getElementById('imgLightbox').classList.remove('open');
  };

  // ================= TAB 2: INFINITE HANDS-FREE MP3 RADIO (24/7 BACKGROUND) =================
  const radioAudio = new Audio();
  radioAudio.preload = 'auto';
  radioAudio.playsInline = true;

  const preloadAudio = new Audio();
  preloadAudio.preload = 'auto';

  // Tiny in-memory 0.5s 8kHz mono silent PCM WAV loop keeps iOS/Android OS AudioSession alive across track switches
  function createSilentWavUrl() {
    const sampleRate = 8000;
    const numSamples = 4000;
    const buf = new ArrayBuffer(44 + numSamples);
    const view = new DataView(buf);
    function writeStr(off, s) {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    }
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples, true);
    const bytes = new Uint8Array(buf, 44);
    bytes.fill(128);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

  const keepAliveAudio = new Audio();
  keepAliveAudio.src = createSilentWavUrl();
  keepAliveAudio.loop = true;
  keepAliveAudio.volume = 0.01;
  keepAliveAudio.playsInline = true;

  let radioList = [];
  let radioPlaying = false;
  let stallWatchdog = null;
  let sleepTotalMin = 0; // 0 = infinite forever (no limit!)
  let sleepDeadlineMs = 0;
  let sleepTicker = null;

  const PLAY_SVG_PATH = '<path d="M8 5v14l11-7z"></path>';
  const PAUSE_SVG_PATH = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path>';

  const playlistSel = document.getElementById('audioPlaylistSelect');
  playlistSel.value = state.audioPlaylist || 'all';

  function notifyNativeBgAudio(playing, q) {
    try {
      if (window.AndroidBgAudio && typeof window.AndroidBgAudio.setPlaying === 'function') {
        if (playing && q) {
          const title =
            q.type === 'video' ? `Đài MP3 • Video ${q.video_num}` : `Đài MP3 • Câu ${q.num} / 1090`;
          const sub = `Đáp án (${q.answer}) • Đang phát nền liên tục`;
          window.AndroidBgAudio.setPlaying(true, title, sub);
        } else {
          window.AndroidBgAudio.setPlaying(false, '', '');
        }
      }
    } catch (e) {}
  }

  function startKeepAliveLoop() {
    try {
      if (keepAliveAudio.paused) {
        keepAliveAudio.play().catch(() => {});
      }
    } catch (e) {}
  }

  function stopKeepAliveLoop() {
    try {
      keepAliveAudio.pause();
    } catch (e) {}
  }

  function updateLoopAndSleepUI() {
    const loopBtn = document.getElementById('btnAudioLoopMode');
    const sleepBtn = document.getElementById('btnAudioSleepTimer');
    const statusText = document.getElementById('audioBgStatusText');
    const mode = state.audioLoopMode || 'all';

    if (loopBtn) {
      if (mode === 'one') loopBtn.textContent = '1↺ Lặp 1 câu';
      else if (mode === 'shuffle') loopBtn.textContent = '⇄ Ngẫu nhiên';
      else loopBtn.textContent = '∞ Lặp toàn bộ';
      loopBtn.classList.add('active');
    }

    if (sleepBtn) {
      if (sleepTotalMin <= 0) {
        sleepBtn.textContent = 'Hẹn tắt: Không';
        sleepBtn.classList.remove('active');
      } else {
        const remMin = sleepDeadlineMs
          ? Math.max(1, Math.ceil((sleepDeadlineMs - Date.now()) / 60000))
          : sleepTotalMin;
        sleepBtn.textContent = `Tắt sau ${remMin}p`;
        sleepBtn.classList.add('active');
      }
    }

    if (statusText) {
      const modeDesc =
        mode === 'one'
          ? 'Lặp liên tục 1 câu'
          : mode === 'shuffle'
          ? 'Trộn ngẫu nhiên vô tận'
          : 'Lặp vô tận • Nghe nền tắt màn hình';
      statusText.textContent = radioPlaying ? `Đang phát nền • ${modeDesc}` : modeDesc;
    }
  }

  function computeNextRadioIndex(currentIdx) {
    if (!radioList.length) return 0;
    const mode = state.audioLoopMode || 'all';
    if (mode === 'one') return currentIdx;
    if (mode === 'shuffle' && radioList.length > 1) {
      let next = currentIdx;
      for (let tries = 0; tries < 5 && next === currentIdx; tries++) {
        next = Math.floor(Math.random() * radioList.length);
      }
      return next;
    }
    return (currentIdx + 1) % radioList.length;
  }

  function preloadNextTrack() {
    if (!radioList.length) return;
    const nextIdx = computeNextRadioIndex(state.audioIdx);
    const nextQ = radioList[nextIdx];
    if (nextQ) {
      preloadAudio.src = `./assets/mp3/${nextQ.id}.mp3`;
      try {
        preloadAudio.load();
      } catch (e) {}
    }
  }

  function updatePlaylistLabels() {
    const cnt = (f) => getListByFilter(f, '').filter((q) => !isVisualQ(q)).length;
    const labels = {
      all: `${cnt('all')} câu nghe được (đã bỏ câu hình & video)`,
      p1: `Phần 1: Quan niệm, Cồn & Mức phạt (${cnt('p1')})`,
      p2: `Phần 2: Nhường người đi bộ & Rẽ (${cnt('p2')})`,
      p3: `Phần 3: Cao tốc, Đèn & Kiểm tra xe (${cnt('p3')})`,
      wrong: `Nghe lại câu từng làm sai (${cnt('wrong')})`,
      star: `Nghe lại câu đã đánh dấu (${cnt('star')})`,
    };
    Array.from(playlistSel.options).forEach((o) => {
      if (labels[o.value]) o.textContent = labels[o.value];
    });
  }

  function syncRadioList(keepIndex) {
    if (state.audioPlaylist === 'video' || state.audioPlaylist === 'image' || state.audioPlaylist === 'visual') {
      state.audioPlaylist = 'all';
      playlistSel.value = 'all';
      keepIndex = false;
    }
    radioList = getListByFilter(state.audioPlaylist, '').filter((q) => !isVisualQ(q));
    if (!keepIndex || state.audioIdx >= radioList.length) {
      state.audioIdx = 0;
    }
    updatePlaylistLabels();
    renderRadioCard();
  }

  function renderRadioCard() {
    const q = radioList[state.audioIdx];
    const playSvg = document.getElementById('audioPlaySvg');
    const waveDot = document.getElementById('audioWaveDot');
    if (playSvg) playSvg.innerHTML = radioPlaying ? PAUSE_SVG_PATH : PLAY_SVG_PATH;
    if (waveDot) waveDot.classList.toggle('playing', radioPlaying);

    updateLoopAndSleepUI();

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
      q.type === 'video' ? `Video ${q.video_num} • ${q.video_code}` : `Câu ${q.num}`;
    document.getElementById('audioTopicLabel').textContent = q.topic || q.part;
    document.getElementById('audioQStem').textContent = q.question;
    document.getElementById('audioAnsBox').textContent = `Đáp án (${q.answer}): ${q.options[q.answer - 1]}`;

    const prevEl = document.getElementById('audioMediaPreview');
    prevEl.innerHTML = '';
    if (q.image) {
      prevEl.style.display = 'block';
      const im = document.createElement('img');
      im.src = `./assets/${q.image}`;
      im.style.maxHeight = '84px';
      im.style.maxWidth = '100%';
      im.style.objectFit = 'contain';
      prevEl.appendChild(im);
    } else {
      prevEl.style.display = 'none';
    }
  }

  function advanceNextImmediately() {
    if (!radioPlaying || !radioList.length) return;
    if (sleepTotalMin > 0 && sleepDeadlineMs > 0 && Date.now() >= sleepDeadlineMs) {
      sleepTotalMin = 0;
      sleepDeadlineMs = 0;
      stopRadio();
      return;
    }
    state.audioIdx = computeNextRadioIndex(state.audioIdx);
    saveState();
    // Synchronous transition inside 'ended' preserves OS background audio privileges infinitely!
    playCurrentRadioTrack();
  }

  function armStallWatchdog(q) {
    clearTimeout(stallWatchdog);
    stallWatchdog = setTimeout(() => {
      if (!radioPlaying) return;
      // If network ever stalls for >25s while nothing is playing, recover automatically
      if (radioAudio.paused || radioAudio.ended || radioAudio.readyState < 2) {
        radioAudio.play().catch(() => {
          speakFallback(q, advanceNextImmediately);
        });
      }
    }, 25000);
  }

  function playCurrentRadioTrack() {
    clearTimeout(stallWatchdog);
    const q = radioList[state.audioIdx];
    if (!q) {
      stopRadio();
      return;
    }
    singleAudio.pause();
    singlePlayingId = null;
    radioPlaying = true;
    startKeepAliveLoop();
    notifyNativeBgAudio(true, q);

    state.seen[q.id] = 1;
    saveState();
    refreshCounters();
    renderRadioCard();
    preloadNextTrack();

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: q.type === 'video' ? `Câu Video ${q.video_num}` : `Câu ${q.num} / 1090`,
          artist: 'Đài MP3 Ôn Thi Ô Tô TW (Lặp vô tận)',
          album: q.part,
          artwork: [{ src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
        });
        navigator.mediaSession.playbackState = 'playing';
        navigator.mediaSession.setActionHandler('previoustrack', () => stepRadio(-1));
        navigator.mediaSession.setActionHandler('nexttrack', () => stepRadio(1));
        navigator.mediaSession.setActionHandler('pause', () => stopRadio());
        navigator.mediaSession.setActionHandler('play', () => playCurrentRadioTrack());
      } catch (e) {}
    }

    radioAudio.src = `./assets/mp3/${q.id}.mp3`;
    radioAudio.playbackRate = state.audioRate || 1;
    radioAudio.onended = advanceNextImmediately;
    radioAudio.onerror = () => speakFallback(q, advanceNextImmediately);
    armStallWatchdog(q);
    radioAudio.play().catch(() => speakFallback(q, advanceNextImmediately));
  }

  function stopRadio() {
    clearTimeout(stallWatchdog);
    radioPlaying = false;
    radioAudio.pause();
    stopKeepAliveLoop();
    notifyNativeBgAudio(false, null);
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'paused';
      } catch (e) {}
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderRadioCard();
  }

  function stepRadio(delta) {
    if (!radioList.length) return;
    if ((state.audioLoopMode === 'shuffle') && delta > 0 && radioList.length > 1) {
      state.audioIdx = computeNextRadioIndex(state.audioIdx);
    } else {
      state.audioIdx = (state.audioIdx + delta + radioList.length) % radioList.length;
    }
    saveState();
    if (radioPlaying) playCurrentRadioTrack();
    else renderRadioCard();
  }

  document.getElementById('btnAudioLoopMode').onclick = () => {
    const order = ['all', 'shuffle', 'one'];
    const cur = state.audioLoopMode || 'all';
    state.audioLoopMode = order[(order.indexOf(cur) + 1) % order.length];
    saveState();
    preloadNextTrack();
    updateLoopAndSleepUI();
  };

  document.getElementById('btnAudioSleepTimer').onclick = () => {
    const steps = [0, 30, 60, 90];
    const idx = steps.indexOf(sleepTotalMin);
    sleepTotalMin = steps[(idx + 1) % steps.length];
    clearInterval(sleepTicker);
    if (sleepTotalMin > 0) {
      sleepDeadlineMs = Date.now() + sleepTotalMin * 60000;
      sleepTicker = setInterval(() => {
        if (sleepTotalMin > 0 && sleepDeadlineMs > 0 && Date.now() >= sleepDeadlineMs) {
          sleepTotalMin = 0;
          sleepDeadlineMs = 0;
          clearInterval(sleepTicker);
          if (radioPlaying) stopRadio();
          else updateLoopAndSleepUI();
        } else {
          updateLoopAndSleepUI();
        }
      }, 15000);
    } else {
      sleepDeadlineMs = 0;
    }
    updateLoopAndSleepUI();
  };

  // Auto-resume safeguard if OS momentarily interrupts audio (e.g. incoming notification chime)
  document.addEventListener('visibilitychange', () => {
    if (radioPlaying && radioAudio.paused && !radioAudio.ended) {
      startKeepAliveLoop();
      radioAudio.play().catch(() => {});
    }
  });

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

  // ================= TAB 3: MOCK EXAM (50 QUESTIONS) =================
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
    state.examHistory.slice(0, 5).forEach((h) => {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;padding:6px 10px;background:rgba(241,245,251,0.9);border-radius:10px;border:1px solid rgba(15,23,42,0.06);font-size:12px;';
      row.innerHTML = `<span style="color:#6B7280;">${h.time}</span><strong style="color:${
        h.score >= 85 ? '#00A870' : '#E53935'
      }">${h.score}/100 (${h.score >= 85 ? 'ĐẬU' : 'TRƯỢT'})</strong>`;
      list.appendChild(row);
    });
  }

  function startNewExam() {
    stopAllAudio();
    const preferUnseen = document.getElementById('chkPreferUnseen').checked;
    const videos = BANK.filter((q) => q.type === 'video');
    const written = BANK.filter((q) => q.type === 'written');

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
    document.getElementById('examActiveView').style.display = 'flex';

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
    document.getElementById('examTimerText').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(
      2,
      '0'
    )}`;
  }

  function renderExamQuestion() {
    if (!activeExam) return;
    const q = activeExam.items[activeExam.idx];
    const doneCount = activeExam.answers.filter((a) => a !== null).length;
    document.getElementById('examProgressText').textContent = `Câu ${activeExam.idx + 1}/50 • Đã chọn ${doneCount}/50`;
    document.getElementById('examQNumBadge').textContent =
      q.type === 'video' ? `Câu ${activeExam.idx + 1} • Video` : `Câu ${activeExam.idx + 1}/50`;
    document.getElementById('examBankIdBadge').textContent =
      q.type === 'video' ? `Mã video ${q.video_code}` : `Đề gốc #${q.num}`;

    renderMediaInto(document.getElementById('examMedia'), q, q.type === 'video');
    document.getElementById('examStem').textContent = q.question;

    const optsEl = document.getElementById('examOptions');
    optsEl.innerHTML = '';
    q.options.forEach((optText, oi) => {
      const choice = oi + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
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
        if (activeExam.idx < activeExam.items.length - 1) {
          setTimeout(() => {
            if (activeExam && activeExam.answers[activeExam.idx] === choice) {
              activeExam.idx++;
              renderExamQuestion();
            }
          }, 220);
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
    const nowStr = new Date().toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    state.examHistory.unshift({ time: nowStr, score, correctCount });
    state.examHistory = state.examHistory.slice(0, 15);
    saveState();
    refreshCounters();

    document.getElementById('examActiveView').style.display = 'none';
    const resView = document.getElementById('examResultView');
    resView.style.display = 'flex';
    resView.scrollTop = 0;

    const banner = document.getElementById('examResultBanner');
    banner.className = `result-banner ${passed ? 'pass' : 'fail'}`;
    banner.innerHTML = `
      <div style="font-size:15px;font-weight:700;">${passed ? 'ĐẠT CHUẨN ĐẬU KỲ THI' : 'CHƯA ĐẠT 85 ĐIỂM'}</div>
      <div style="font-size:26px;font-weight:750;margin:2px 0;">${score} / 100 điểm</div>
      <div style="font-size:12.5px;">Đúng <b>${correctCount}/50</b> • Sai <b>${
      50 - correctCount
    }</b> (Chuẩn đậu: ≥ 85 điểm / sai tối đa 7 câu)</div>
      ${
        wrongItems.length
          ? `<div style="font-size:11.5px;margin-top:4px;opacity:0.85;">Đã gom ${wrongItems.length} câu chưa đúng vào bộ lọc <b>Sai</b> để ôn lại.</div>`
          : ''
      }
    `;

    const revEl = document.getElementById('examReviewList');
    revEl.innerHTML = '';
    const toShow = wrongItems.length
      ? wrongItems
      : activeExam.items.map((q, idx) => ({ q, picked: activeExam.answers[idx], examNo: idx + 1 }));

    toShow.forEach(({ q, picked, examNo }) => {
      const box = document.createElement('div');
      box.className = 'review-card';
      let mediaHtml = '';
      if (q.image) {
        mediaHtml = `<div style="text-align:center;margin:5px 0;"><img src="./assets/${q.image}" style="max-height:88px;max-width:100%;object-fit:contain;" /></div>`;
      } else if (q.type === 'video') {
        mediaHtml = `<div style="margin:5px 0;"><video src="./assets/${q.video}" controls playsinline muted style="width:100%;max-height:150px;border-radius:10px;background:#000;"></video></div>`;
      }
      box.innerHTML = `
        <div style="margin-bottom:5px;">
          <span class="badge badge-num">Câu ${examNo} (${
        q.type === 'video' ? 'Video ' + q.video_code : 'Đề #' + q.num
      })</span>
        </div>
        ${mediaHtml}
        <div style="font-size:13.5px;font-weight:600;margin-bottom:6px;line-height:1.38;">${q.question}</div>
        ${
          picked
            ? `<div style="padding:6px 9px;border-radius:9px;background:rgba(229,57,53,0.08);color:#991B1B;margin-bottom:5px;font-size:12.5px;">Đã chọn (${picked}): ${
                q.options[picked - 1]
              }</div>`
            : `<div style="padding:6px 9px;border-radius:9px;background:rgba(229,57,53,0.08);color:#991B1B;margin-bottom:5px;font-size:12.5px;">Chưa chọn đáp án</div>`
        }
        <div style="padding:6px 9px;border-radius:9px;background:rgba(0,181,120,0.1);border:1px solid rgba(0,168,112,0.3);color:#064E3B;font-weight:560;font-size:12.5px;">Đáp án đúng (${
          q.answer
        }): ${q.options[q.answer - 1]}</div>
      `;
      revEl.appendChild(box);
    });

    activeExam = null;
  }

  document.getElementById('btnStartExam').onclick = startNewExam;
  document.getElementById('btnRetryNewExam').onclick = startNewExam;
  document.getElementById('btnBackExamIntro').onclick = () => {
    document.getElementById('examResultView').style.display = 'none';
    document.getElementById('examIntroView').style.display = 'flex';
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

  // ================= BOTTOM DOCK NAVIGATION =================
  function switchTab(tabId) {
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === tabId);
    });
    document.querySelectorAll('.bnav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    if (tabId !== 'tab-study' && searchDrawer.classList.contains('open') && !searchQuery.trim()) {
      searchDrawer.classList.remove('open');
      updateSearchBadge();
    }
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
  }

  document.querySelectorAll('.bnav-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const studyActive = document.getElementById('tab-study').classList.contains('active');
    if (studyActive) {
      if (e.key === 'ArrowRight') document.getElementById('btnNextQ').click();
      else if (e.key === 'ArrowLeft') document.getElementById('btnPrevQ').click();
    }
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js?v=2.4')
        .then((reg) => {
          if (reg && reg.update) reg.update();
        })
        .catch(() => {});
    });
  }

  // ================= STANDBY SLIDESHOW ("MÀN HÌNH CHỜ BIỂN BÁO" — ALL PLATFORMS) & NATIVE WIDGETS =================
  const SIGN_DECK = BANK.filter((q) => q.type !== 'video' && !!q.image);
  let sbOpen = false;
  let sbIdx = 0;
  let sbAuto = true;
  let sbDelayGuess = true; // true = 3s guess then 4s answer; false = always show answer 5s
  let sbPhase = 'guess'; // 'guess' | 'answer'
  let sbPhaseStart = 0;
  let sbTimer = null;
  let sbWakeLock = null;

  function updateStandbyClock() {
    const el = document.getElementById('standbyClock');
    if (!el) return;
    const d = new Date();
    el.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  async function acquireStandbyWakeLock(enable) {
    try {
      if (enable && 'wakeLock' in navigator && !sbWakeLock) {
        sbWakeLock = await navigator.wakeLock.request('screen');
        sbWakeLock.addEventListener('release', () => {
          sbWakeLock = null;
        });
      } else if (!enable && sbWakeLock) {
        await sbWakeLock.release();
        sbWakeLock = null;
      }
    } catch (e) {}
  }

  function renderStandbySlide() {
    if (!SIGN_DECK.length) return;
    updateStandbyClock();
    const q = SIGN_DECK[sbIdx];
    state.seen[q.id] = 1;
    saveState();
    refreshCounters();

    document.getElementById('standbyPosBadge').textContent = `Biển ${sbIdx + 1} / ${SIGN_DECK.length} • Câu ${q.num}`;
    const showAns = !sbDelayGuess || sbPhase === 'answer';
    const imgPath =
      showAns && q.option_images && q.option_images[q.answer - 1]
        ? q.option_images[q.answer - 1]
        : q.image;
    document.getElementById('standbyImg').src = `./assets/${imgPath}`;
    document.getElementById('standbyQuestion').textContent = q.question;

    const ansEl = document.getElementById('standbyAnswer');
    if (showAns) {
      ansEl.classList.remove('guessing');
      ansEl.textContent = `✓ Đáp án (${q.answer}): ${q.options[q.answer - 1]}`;
    } else {
      ansEl.classList.add('guessing');
      ansEl.textContent = 'Nhìn biển báo đoán thử... (chạm để xem ngay)';
    }

    const playBtn = document.getElementById('btnSbPlayPause');
    playBtn.textContent = sbAuto ? '|| Tự lật' : '▶ Tự lật';
    playBtn.classList.toggle('active', sbAuto);

    document.getElementById('btnSbDelayMode').textContent = sbDelayGuess ? 'Đoán 3s' : 'Hiện luôn';
  }

  function startStandbyPhase(phase) {
    sbPhase = phase;
    sbPhaseStart = Date.now();
    renderStandbySlide();
  }

  function tickStandby() {
    if (!sbOpen) return;
    updateStandbyClock();
    const bar = document.getElementById('standbyBarFill');
    if (!sbAuto) {
      if (bar) bar.style.width = '0%';
      return;
    }
    const dur = sbDelayGuess ? (sbPhase === 'guess' ? 3000 : 4200) : 5000;
    const elapsed = Date.now() - sbPhaseStart;
    const pct = Math.min(100, (elapsed / dur) * 100);
    if (bar) bar.style.width = `${pct}%`;

    if (elapsed >= dur) {
      if (sbDelayGuess && sbPhase === 'guess') {
        startStandbyPhase('answer');
      } else {
        sbIdx = (sbIdx + 1) % SIGN_DECK.length;
        startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
      }
    }
  }

  function openStandby() {
    if (!SIGN_DECK.length) return;
    sbOpen = true;
    document.getElementById('standbyOverlay').classList.add('open');
    acquireStandbyWakeLock(true);
    startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
    clearInterval(sbTimer);
    sbTimer = setInterval(tickStandby, 100);
  }

  function closeStandby() {
    sbOpen = false;
    clearInterval(sbTimer);
    document.getElementById('standbyOverlay').classList.remove('open');
    acquireStandbyWakeLock(false);
  }

  document.getElementById('btnOpenStandby').onclick = openStandby;
  document.getElementById('btnCloseStandby').onclick = closeStandby;
  document.getElementById('standbyAnswer').onclick = () => {
    if (sbDelayGuess && sbPhase === 'guess') {
      startStandbyPhase('answer');
    } else {
      sbIdx = (sbIdx + 1) % SIGN_DECK.length;
      startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
    }
  };
  document.getElementById('btnSbPrev').onclick = () => {
    sbIdx = (sbIdx - 1 + SIGN_DECK.length) % SIGN_DECK.length;
    startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
  };
  document.getElementById('btnSbNext').onclick = () => {
    sbIdx = (sbIdx + 1) % SIGN_DECK.length;
    startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
  };
  document.getElementById('btnSbPlayPause').onclick = () => {
    sbAuto = !sbAuto;
    sbPhaseStart = Date.now();
    renderStandbySlide();
  };
  document.getElementById('btnSbDelayMode').onclick = () => {
    sbDelayGuess = !sbDelayGuess;
    startStandbyPhase(sbDelayGuess ? 'guess' : 'answer');
  };

  // Global helper invoked when user taps a sign on the Android Home Widget or Lock-Screen Card
  window.jumpToQuestionNum = function (qNum) {
    const num = parseInt(qNum, 10);
    if (!num) return;
    if (sbOpen) closeStandby();
    state.filter = 'all';
    searchQuery = '';
    searchInput.value = '';
    searchDrawer.classList.remove('open');
    updateSearchBadge();
    switchTab('tab-study');
    studyList = getListByFilter('all', '');
    const found = studyList.findIndex((q) => q.num === num);
    if (found >= 0) {
      studyIdx = found;
      tempQuizAnswer = null;
      renderStudyCard();
    }
  };

  (function setupNativeStudyCards() {
    const SC = window.AndroidStudyCard;
    if (!SC) return;
    document.querySelectorAll('.apk-only-row').forEach((el) => {
      el.style.display = 'flex';
    });
    const stateEl = document.getElementById('lockCardState');
    function renderLock() {
      let on = false;
      try {
        on = !!SC.isLockCard();
      } catch (e) {}
      stateEl.textContent = on ? 'Đang bật' : 'Đang tắt';
      stateEl.className = on ? 'btn-xs primary' : 'btn-xs ghost';
    }
    renderLock();
    document.getElementById('btnPinWidget').onclick = () => {
      let ok = false;
      try {
        ok = !!SC.pinWidget();
      } catch (e) {}
      if (!ok) {
        alert(
          'Cách thêm Widget ra màn hình chính:\n\nChụm 2 ngón tay (hoặc nhấn giữ chỗ trống) trên màn hình chính HONOR → chọn Tiện ích (Widgets) → chọn "Ôn Thi Ô Tô TW" → kéo ra màn hình.'
        );
      }
    };
    document.getElementById('btnLockCard').onclick = () => {
      let on = false;
      try {
        on = !!SC.isLockCard();
        SC.setLockCard(!on);
      } catch (e) {}
      setTimeout(renderLock, 180);
    };
    document.getElementById('btnScreensaver').onclick = () => {
      let ok = false;
      try {
        ok = !!SC.openScreensaverSettings();
      } catch (e) {}
      if (!ok) {
        openStandby();
      }
    };
  })();

  syncStudyList(false);
  syncRadioList(true);
  renderExamHistory();
  refreshCounters();
})();
