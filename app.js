(function () {
  'use strict';

  const BANK = window.QUESTIONS_BANK || [];
  const STORAGE_KEY = 'tw_car_vn_roc115_state_v1';
  const APK_RELEASE_URL =
    'https://github.com/thinhliv/on-thi-oto-dailoan/releases/download/v1.15.0/OnThiOtoDaiLoan_ROC115.apk';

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
    q._charLen = (q.question ? q.question.length : 0) + q.options.reduce((acc, o) => acc + (o ? o.length : 0), 0);
  });

  // Compact countdown to Jan 26 exam (never overflows Magic Capsule!)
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
      el.textContent = `Thi 26/01 • Còn ${diffDays} ngày • Đại Từ`;
    }
  })();

  // Install Banner (PWA / iOS / Android Web)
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
      document.getElementById('installText').textContent = 'iPhone: Xuất ra màn hình chính như App thật';
      btnInstallAction.textContent = 'Cách cài';
      btnInstallAction.onclick = () => document.getElementById('iosModal').classList.add('open');
    } else if (/Android/i.test(navigator.userAgent)) {
      installBar.style.display = 'block';
      document.getElementById('installText').textContent = 'Android: Cài file .APK MagicOS 11 chạy Offline';
      btnInstallAction.textContent = 'Tải APK';
      btnInstallAction.onclick = () => {
        window.location.href = APK_RELEASE_URL;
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
    const lbl = document.getElementById('lblSingleMp3');
    const curQ = currentStudyQuestion();
    if (!btn || !curQ) return;
    const active = singlePlayingId === curQ.id && !singleAudio.paused;
    if (lbl) lbl.textContent = active ? 'Dừng' : 'Nghe';
    btn.classList.toggle('playing', active);
  }

  function refreshCounters() {
    const seenCount = Object.keys(state.seen).length;
    const wrongCount = Object.keys(state.wrong).length;
    const starCount = Object.keys(state.star).length;
    const testedCount = Object.keys(state.tested).length;

    const topTxt = document.getElementById('topProgressText');
    if (topTxt) topTxt.textContent = `${seenCount} / ${BANK.length}`;

    document.getElementById('chipWrong').textContent = `Sai (${wrongCount})`;
    document.getElementById('chipStar').textContent = `Lưu (${starCount})`;
    document.getElementById('statWrongCount').textContent = wrongCount;
    document.getElementById('statStarCount').textContent = starCount;

    const pct = BANK.length ? Math.round((seenCount / BANK.length) * 100) : 0;
    document.getElementById('statSeenSummary').textContent =
      `Đã học qua: ${seenCount} / ${BANK.length} câu (${pct}%)`;
    const bar = document.getElementById('statProgressBar');
    if (bar) bar.style.width = `${pct}%`;

    document.getElementById('examCoverageStat').textContent = `${testedCount} / ${BANK.length}`;
  }

  // ================= TAB 1: STUDY =================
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
    const bodyEl = document.getElementById('studyBody');
    const q = currentStudyQuestion();
    refreshCounters();

    document.querySelectorAll('#filterChips .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === state.filter);
    });
    document.getElementById('modeReveal').classList.toggle('active', state.studyMode === 'reveal');
    document.getElementById('modeQuiz').classList.toggle('active', state.studyMode === 'quiz');

    if (bodyEl) bodyEl.scrollTop = 0;

    if (!q) {
      card.classList.remove('is-dense');
      document.getElementById('studyBadgeNum').textContent = '0 / 0';
      document.getElementById('studyBadgeTopic').textContent = '';
      document.getElementById('studyMedia').style.display = 'none';
      document.getElementById('studyStem').textContent =
        state.filter === 'wrong'
          ? 'Anh chưa có câu nào làm sai. Hãy chuyển sang Tự chọn hoặc Thi thử 50 câu để kiểm tra.'
          : state.filter === 'star'
          ? 'Chưa có câu lưu dấu. Chạm nút "Lưu" ở câu bất kỳ để gom vào đây.'
          : 'Không tìm thấy câu hỏi khớp từ khóa.';
      document.getElementById('studyOptions').innerHTML = '';
      document.getElementById('studyNote').style.display = 'none';
      document.getElementById('navPosLabel').textContent = '0 / 0';
      document.getElementById('btnPrevQ').disabled = true;
      document.getElementById('btnNextQ').disabled = true;
      return;
    }

    // Adaptive dense typography for top 5% longest questions so everything fits in 1 screen
    const shouldDense =
      q._charLen > 450 ||
      (q.type === 'video' && q._charLen > 300) ||
      (!!q.image && q._charLen > 300);
    card.classList.toggle('is-dense', shouldDense);

    state.seen[q.id] = 1;
    if (!searchQuery) {
      state.posByFilter[state.filter] = studyIdx;
    }
    saveState();
    refreshCounters();

    const numBadge = document.getElementById('studyBadgeNum');
    if (q.type === 'video') {
      numBadge.className = 'badge badge-video';
      numBadge.textContent = `Video ${q.video_num}/10 • ${q.video_code}`;
    } else {
      numBadge.className = 'badge badge-num';
      numBadge.textContent = `Câu ${q.num} / 1090`;
    }
    document.getElementById('studyBadgeTopic').textContent = q.topic || q.part;

    const starBtn = document.getElementById('btnToggleStar');
    const lblStar = document.getElementById('lblStar');
    const isStar = !!state.star[q.id];
    if (lblStar) lblStar.textContent = isStar ? 'Đã lưu' : 'Lưu';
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
        (state.studyMode === 'reveal' && optNum === q.answer) ||
        (tempQuizAnswer !== null && optNum === q.answer)
          ? '✓'
          : optNum;

      const contentDiv = document.createElement('div');
      contentDiv.className = 'opt-content';
      if (q.option_images && q.option_images[idx]) {
        contentDiv.classList.add('has-choice-img');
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
      noteEl.innerHTML = `Từng làm sai ${state.wrong[q.id]} lần • Đáp án chuẩn: <b>(${q.answer})</b>`;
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

  // Expandable Full-Width Inline Search (Zero Clipped Placeholder)
  const controlNormalRow = document.getElementById('controlNormalRow');
  const controlSearchRow = document.getElementById('controlSearchRow');
  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  const activeSearchBadge = document.getElementById('activeSearchBadge');

  function updateSearchIndicator() {
    if (activeSearchBadge) {
      activeSearchBadge.style.display = searchQuery ? 'block' : 'none';
    }
  }

  document.getElementById('btnToggleSearch').onclick = () => {
    controlNormalRow.style.display = 'none';
    controlSearchRow.style.display = 'flex';
    setTimeout(() => searchInput.focus(), 20);
  };

  document.getElementById('btnCloseSearch').onclick = () => {
    controlSearchRow.style.display = 'none';
    controlNormalRow.style.display = 'flex';
    updateSearchIndicator();
  };

  searchInput.oninput = () => {
    searchQuery = searchInput.value;
    searchClear.style.display = searchQuery ? 'flex' : 'none';
    updateSearchIndicator();
    syncStudyList(true);
  };

  searchClear.onclick = () => {
    searchInput.value = '';
    searchQuery = '';
    searchClear.style.display = 'none';
    updateSearchIndicator();
    syncStudyList(false);
    searchInput.focus();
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
      if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.6) {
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

  // Question Grid Modal (shared by Study & Exam)
  let gridMode = 'study';
  function openQuestionGrid(mode) {
    gridMode = mode;
    const modal = document.getElementById('gridModal');
    const container = document.getElementById('gridContainer');
    const jumpInp = document.getElementById('gridJumpInput');
    container.innerHTML = '';
    if (jumpInp) jumpInp.value = '';

    if (mode === 'study') {
      document.getElementById('gridModalTitle').textContent = `Chọn nhanh (${studyList.length} câu)`;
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
      document.getElementById('gridModalTitle').textContent = 'Bảng 50 câu đề thi';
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
    const curCell = container.querySelector('.grid-cell.current');
    if (curCell) {
      setTimeout(() => curCell.scrollIntoView({ block: 'center' }), 20);
    }
  }

  document.getElementById('gridJumpInput').onchange = (e) => {
    const val = parseInt(e.target.value, 10);
    if (!val) return;
    const modal = document.getElementById('gridModal');
    if (gridMode === 'study' && studyList.length) {
      const found = studyList.findIndex((q) => q.num === val);
      studyIdx = found >= 0 ? found : Math.min(Math.max(0, val - 1), studyList.length - 1);
      tempQuizAnswer = null;
      modal.classList.remove('open');
      renderStudyCard();
    } else if (gridMode === 'exam' && activeExam) {
      activeExam.idx = Math.min(Math.max(0, val - 1), activeExam.items.length - 1);
      modal.classList.remove('open');
      renderExamQuestion();
    }
  };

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
    const playIcon = document.getElementById('audioPlayIconWrap');
    if (playIcon) playIcon.textContent = radioPlaying ? '⏸' : '▶';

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
      q.type === 'video' ? `Video ${q.video_num} (${q.video_code})` : `Câu ${q.num}`;
    document.getElementById('audioTopicLabel').textContent = q.topic || q.part;
    document.getElementById('audioQStem').textContent = q.question;
    document.getElementById('audioAnsBox').textContent = `✓ Đáp án (${q.answer}): ${q.options[q.answer - 1]}`;

    const prevEl = document.getElementById('audioMediaPreview');
    prevEl.innerHTML = '';
    if (q.image) {
      prevEl.style.display = 'block';
      const im = document.createElement('img');
      im.className = 'q-img';
      im.src = `./assets/${q.image}`;
      im.onclick = () => openLightbox(im.src);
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
      }, 500);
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
    box.style.display = 'flex';
    list.innerHTML = '';
    state.examHistory.slice(0, 10).forEach((h) => {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:var(--surface-subtle);border-radius:10px;border:1px solid var(--hairline);font-size:12px;';
      row.innerHTML = `<span style="color:var(--muted)">${h.time}</span><strong style="color:${
        h.score >= 85 ? 'var(--jade)' : 'var(--coral)'
      }">${h.score}/100đ (${h.score >= 85 ? 'ĐẬU' : 'CHƯA ĐẠT'})</strong>`;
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
    document.getElementById('examTimerText').textContent = `${String(m).padStart(2, '0')}:${String(
      s
    ).padStart(2, '0')}`;
  }

  function renderExamQuestion() {
    if (!activeExam) return;
    const q = activeExam.items[activeExam.idx];
    const doneCount = activeExam.answers.filter((a) => a !== null).length;
    const examBody = document.getElementById('examBody');
    if (examBody) examBody.scrollTop = 0;

    const examCard = examBody ? examBody.closest('.q-card') : null;
    if (examCard) {
      examCard.classList.toggle('is-dense', q._charLen > 450 || (q.type === 'video' && q._charLen > 300));
    }

    document.getElementById('examProgressText').textContent = `Câu ${
      activeExam.idx + 1
    }/50 • Đã chọn ${doneCount}/50`;
    document.getElementById('examQNumBadge').textContent =
      q.type === 'video' ? `Video • Câu ${activeExam.idx + 1}/50` : `Câu ${activeExam.idx + 1} / 50`;
    document.getElementById('examBankIdBadge').textContent =
      q.type === 'video' ? `Mã ${q.video_code}` : `Đề gốc #${q.num}`;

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
        contentDiv.classList.add('has-choice-img');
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
    document.getElementById('examResultView').style.display = 'flex';

    const banner = document.getElementById('examResultBanner');
    banner.className = `result-banner ${passed ? 'pass' : 'fail'}`;
    banner.innerHTML = `
      <div style="font-size:18px;font-weight:700;">${passed ? 'ĐẬU RỒI!' : 'CHƯA ĐẠT — CỐ THÊM CHÚT NỮA'} — ${score}/100 điểm</div>
      <div style="font-size:12px;margin-top:2px;">Đúng <b>${correctCount}/50</b> câu • Sai <b>${
      50 - correctCount
    }</b> câu (Chuẩn đậu: ≥ 85đ / sai ≤ 7 câu)</div>
    `;

    const revEl = document.getElementById('examReviewList');
    revEl.innerHTML = '';
    const toShow = wrongItems.length
      ? wrongItems
      : activeExam.items.map((q, idx) => ({ q, picked: activeExam.answers[idx], examNo: idx + 1 }));

    toShow.forEach(({ q, picked, examNo }) => {
      const box = document.createElement('div');
      box.className = 'review-item';
      let mediaHtml = '';
      if (q.image) {
        mediaHtml = `<div style="text-align:center;margin:4px 0;"><img src="./assets/${q.image}" style="max-height:84px;max-width:100%;object-fit:contain;" /></div>`;
      } else if (q.type === 'video') {
        mediaHtml = `<div style="margin:4px 0;"><video src="./assets/${q.video}" controls playsinline muted style="width:100%;max-height:130px;border-radius:10px;background:#000;"></video></div>`;
      }
      box.innerHTML = `
        <div style="margin-bottom:4px;"><span class="badge badge-num">Câu ${examNo} (${
        q.type === 'video' ? 'Video ' + q.video_code : '#' + q.num
      })</span></div>
        ${mediaHtml}
        <div style="font-weight:500;margin-bottom:6px;line-height:1.36;">${q.question}</div>
        ${
          picked
            ? `<div style="padding:5px 8px;border-radius:8px;background:var(--coral-bg);color:#8E1B18;margin-bottom:4px;font-size:12px;">✗ Đã chọn (${picked}): ${
                q.options[picked - 1]
              }</div>`
            : `<div style="padding:5px 8px;border-radius:8px;background:var(--coral-bg);color:#8E1B18;margin-bottom:4px;font-size:12px;">✗ Bỏ trống chưa chọn</div>`
        }
        <div style="padding:5px 8px;border-radius:8px;background:var(--jade-bg);border:1px solid var(--jade-border);color:var(--Jade-text);font-weight:500;font-size:12px;">✓ Đáp án (${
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

  // ================= TAB 4: SỔ TAY SEGMENTED SUB-TABS =================
  document.querySelectorAll('.docs-seg-btn').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.subtab;
      document.querySelectorAll('.docs-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.docs-subpanel').forEach((p) =>
        p.classList.toggle('active', p.id === target)
      );
    };
  });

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
        .register('./sw.js?v=2.0.0')
        .then((reg) => {
          try {
            reg.update();
          } catch (e) {}
        })
        .catch(() => {});
    });
  }

  syncStudyList(false);
  syncRadioList(true);
  renderExamHistory();
  refreshCounters();
})();
