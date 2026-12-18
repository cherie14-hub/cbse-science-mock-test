// =========================================================================
// CUSTOMIZE YOUR BRANDING HERE
// =========================================================================
const SITE_CONFIG = {
  brandName: 'BoardPrep 086',
  tagline: 'CBSE Class 10 Science Studio'
};

const CHAPTERS = APP_DATA.CHAPTERS;
const CASE_STUDIES = APP_DATA.CASE_STUDIES;
const HEREDITY_REVISION = APP_DATA.HEREDITY_REVISION;
const SUBJECTIVE_BANK = APP_DATA.SUBJECTIVE_BANK;

const STORAGE_KEY = 'boardprep086_progress_v2';
const SUBJ_STORAGE_KEY = 'boardprep086_subj_v2';
const THEME_KEY = 'boardprep086_theme_v2';

let progress = loadJson(STORAGE_KEY, {});
let subjStatus = loadJson(SUBJ_STORAGE_KEY, {});

let currentView = 'home';
let unitFilter = 'all';
let searchQuery = '';
let selectedSubjChapter = 4;
let revSecFilter = 'all';
let subjSearch = '';
let subjExpandedAll = false;

let activeQuiz = null;
let timerInterval = null;
let lastResult = null;
let reviewFilter = 'all';
let modalCallback = null;

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    localStorage.setItem(SUBJ_STORAGE_KEY, JSON.stringify(subjStatus));
  } catch (e) {}
}

// =========================================================================
// LIGHT / DARK THEME TOGGLE
// =========================================================================
function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  document.getElementById('sunIcon').classList.toggle('hidden', !isDark);
  document.getElementById('moonIcon').classList.toggle('hidden', isDark);
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
}

(function initTheme() {
  let saved = 'light';
  try { saved = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {}
  applyTheme(saved);
  document.getElementById('brandNameText').textContent = SITE_CONFIG.brandName;
  document.getElementById('brandTaglineText').textContent = SITE_CONFIG.tagline;
  document.getElementById('footerBrandName').textContent = SITE_CONFIG.brandName;
})();

document.getElementById('themeToggleBtn').addEventListener('click', () => {
  const isDark = document.documentElement.classList.contains('dark');
  applyTheme(isDark ? 'light' : 'dark');
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCasesForChapter(chId) {
  const val = CASE_STUDIES[String(chId)] || CASE_STUDIES[chId];
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function getCaseProgKey(chId, idx) {
  return idx > 0 ? `case_${chId}_${idx}` : `case_${chId}`;
}

function getSubjectiveListForChapter(chId) {
  if (chId === 8) return HEREDITY_REVISION.qaList || [];
  return SUBJECTIVE_BANK[String(chId)] || SUBJECTIVE_BANK[chId] || [];
}

function getTotals() {
  const mcq = CHAPTERS.reduce((s, c) => s + c.questions.length, 0);
  const cs = CHAPTERS.reduce((s, c) => s + getCasesForChapter(c.id).reduce((x, k) => x + k.questions.length, 0), 0);
  const subj = CHAPTERS.reduce((s, c) => s + getSubjectiveListForChapter(c.id).length, 0);
  return { mcq, cs, subj, total: mcq + cs + subj };
}

// =========================================================================
// MODALS & DRAWER
// =========================================================================
function openModal(title, body, confirmText, onConfirm) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').textContent = body;
  document.getElementById('modalConfirmBtn').textContent = confirmText;
  modalCallback = onConfirm;
  document.getElementById('modalOverlay').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
  modalCallback = null;
}
document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
document.getElementById('modalConfirmBtn').addEventListener('click', () => {
  const cb = modalCallback;
  closeModal();
  if (cb) cb();
});

const presetModal = document.getElementById('presetModalOverlay');
document.getElementById('openPresetModalBtn').addEventListener('click', () => presetModal.classList.remove('hidden'));
document.getElementById('closePresetModalBtn').addEventListener('click', () => presetModal.classList.add('hidden'));
document.getElementById('drawerPresetBtn').addEventListener('click', () => {
  closeDrawer();
  presetModal.classList.remove('hidden');
});

const drawerEl = document.getElementById('chapterDrawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
function openDrawer() {
  drawerEl.classList.remove('-translate-x-full');
  drawerBackdrop.classList.remove('hidden');
}
function closeDrawer() {
  drawerEl.classList.add('-translate-x-full');
  drawerBackdrop.classList.add('hidden');
}
document.getElementById('openDrawerBtn').addEventListener('click', openDrawer);
document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);

// =========================================================================
// ROUTING & NAVIGATION
// =========================================================================
function hideAllSections() {
  ['homeView', 'hubView', 'subjectiveView', 'syllabusView', 'progressView', 'quizView', 'resultView'].forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
}

function navigateTo(view) {
  const perform = () => {
    stopTimer();
    activeQuiz = null;
    currentView = view;
    closeDrawer();
    renderApp();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if (!document.getElementById('quizView').classList.contains('hidden')) {
    openModal('Leave Active Test?', 'Your current answers will not be saved if you leave now.', 'Leave Test', perform);
  } else {
    perform();
  }
}

function renderNavPills() {
  document.querySelectorAll('.nav-pill').forEach(btn => {
    const active = btn.getAttribute('data-nav') === currentView;
    btn.className = active
      ? 'nav-pill whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 text-white transition'
      : 'nav-pill whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold text-sec hover:opacity-80 transition';
  });
  document.querySelectorAll('.nav-pill-mob').forEach(btn => {
    const active = btn.getAttribute('data-nav') === currentView;
    btn.className = active
      ? 'nav-pill-mob whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 text-white'
      : 'nav-pill-mob whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold subtle-box';
  });
}

function renderDrawer() {
  document.getElementById('drawerChapterList').innerHTML = CHAPTERS.map(ch => {
    const p = progress[String(ch.id)];
    const pct = p ? Math.round((p.bestScore / p.total) * 100) : null;
    const badge = pct !== null
      ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${pct >= 75 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}">${pct}%</span>`
      : `<span class="text-[10px] text-stone-400">${ch.questions.length} Qs</span>`;
    return `
      <button data-drawer-ch="${ch.id}" class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left text-stone-300 hover:bg-stone-800 hover:text-white transition">
        <span class="truncate"><span class="text-amber-400 font-bold mr-1.5">${ch.id}.</span>${escapeHtml(ch.title)}</span>
        ${badge}
      </button>
    `;
  }).join('');
}

function renderApp() {
  const totals = getTotals();
  document.getElementById('navMcqCount').textContent = `(${totals.mcq})`;
  document.getElementById('navCaseCount').textContent = `(${totals.cs})`;
  document.getElementById('navSubjCount').textContent = `(${totals.subj})`;

  renderNavPills();
  renderDrawer();
  hideAllSections();

  if (currentView === 'home') {
    document.getElementById('homeView').classList.remove('hidden');
    renderHomeStats(totals);
  } else if (currentView === 'mcq' || currentView === 'case') {
    document.getElementById('hubView').classList.remove('hidden');
    renderHub();
  } else if (currentView === 'subjective') {
    document.getElementById('subjectiveView').classList.remove('hidden');
    renderSubjective();
  } else if (currentView === 'syllabus') {
    document.getElementById('syllabusView').classList.remove('hidden');
    renderSyllabus();
  } else if (currentView === 'progress') {
    document.getElementById('progressView').classList.remove('hidden');
    renderProgress(totals);
  }
}

function renderHomeStats(totals) {
  document.getElementById('homeStatTotal').textContent = totals.total;
  document.getElementById('homeStatMcq').textContent = totals.mcq;
  document.getElementById('homeStatCase').textContent = totals.cs;
  document.getElementById('homeStatSubj').textContent = totals.subj;

  const keys = Object.keys(progress);
  if (!keys.length) {
    document.getElementById('homeReadinessPct').textContent = '0%';
    document.getElementById('homeReadinessBar').style.width = '0%';
  } else {
    const avg = Math.round(keys.reduce((s, k) => s + (progress[k].bestScore / progress[k].total) * 100, 0) / keys.length);
    document.getElementById('homeReadinessPct').textContent = `${avg}%`;
    document.getElementById('homeReadinessBar').style.width = `${avg}%`;
  }
}

// =========================================================================
// HUB (MCQS & CASE STUDIES)
// =========================================================================
function renderHub() {
  const isCase = currentView === 'case';
  document.getElementById('hubTitle').textContent = isCase ? 'Case-Based Studies (CBSE 4-Mark Passages)' : 'Chapter-Wise MCQ Mock Tests';
  document.getElementById('hubSubtitle').textContent = isCase
    ? '15 CBSE case passages (60 sub-questions) with official diagrams'
    : '181 NCERT & CBSE PYQ MCQs across all 13 chapters';

  document.querySelectorAll('.unit-pill').forEach(btn => {
    const active = btn.getAttribute('data-unit') === unitFilter;
    btn.className = active
      ? 'unit-pill px-3.5 py-1.5 rounded-xl text-xs font-bold bg-teal-700 text-white transition'
      : 'unit-pill px-3.5 py-1.5 rounded-xl text-xs font-semibold subtle-box hover:opacity-85 transition';
  });

  const q = searchQuery.trim().toLowerCase();
  const filtered = CHAPTERS.filter(ch => {
    const uOk = unitFilter === 'all' || ch.unit === unitFilter;
    const sOk = !q || ch.title.toLowerCase().includes(q) || ch.topics.toLowerCase().includes(q) || String(ch.id) === q;
    return uOk && sOk;
  });

  const grid = document.getElementById('hubGrid');
  const empty = document.getElementById('hubEmpty');
  if (!filtered.length) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  if (isCase) {
    grid.innerHTML = filtered.flatMap(ch => {
      const cases = getCasesForChapter(ch.id);
      return cases.map((cs, cIdx) => {
        const pk = getCaseProgKey(ch.id, cIdx);
        const p = progress[pk];
        const pct = p ? Math.round((p.bestScore / p.total) * 100) : null;
        const badge = p
          ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold ${pct >= 75 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">Best: ${p.bestScore}/${p.total}</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs font-medium subtle-box text-mut">Not Attempted</span>`;
        const hasDiag = Boolean(cs.img || cs.svg);
        return `
          <div class="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-teal-600 transition">
            <div class="space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-md text-xs font-bold subtle-box">Ch ${ch.id} • Case${cases.length > 1 ? ' #' + (cIdx + 1) : ''}</span>
                ${badge}
              </div>
              <h3 class="text-base font-bold leading-snug">${escapeHtml(cs.caseTitle)}</h3>
              <p class="text-xs text-sec line-clamp-2">${escapeHtml(cs.passage)}</p>
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2 py-0.5 rounded subtle-box text-[11px] text-mut">${escapeHtml(cs.source)}</span>
                ${hasDiag ? '<span class="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-bold">Diagram Included</span>' : ''}
              </div>
            </div>
            <div class="pt-3 border-t border-ed flex items-center justify-between">
              <span class="text-xs font-semibold text-sec">${cs.questions.length} Sub-Qs • 8 Min</span>
              <button data-start-case="${ch.id}" data-case-idx="${cIdx}" class="start-case-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition">${p ? 'Retake' : 'Start Case'}</button>
            </div>
          </div>
        `;
      });
    }).join('');
  } else {
    grid.innerHTML = filtered.map(ch => {
      const p = progress[String(ch.id)];
      const pct = p ? Math.round((p.bestScore / p.total) * 100) : null;
      const badge = p
        ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold ${pct >= 75 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">Best: ${p.bestScore}/${p.total} (${pct}%)</span>`
        : `<span class="px-2 py-0.5 rounded-full text-xs font-medium subtle-box text-mut">Not Attempted</span>`;
      const mins = Math.max(8, Math.ceil(ch.questions.length * 1.5));
      return `
        <div class="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-teal-600 transition">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-md text-xs font-bold subtle-box">Unit ${ch.unit} • ${ch.unitMarks}M</span>
              ${badge}
            </div>
            <div>
              <div class="text-xs font-bold text-teal-700 dark:text-teal-400 uppercase">Chapter ${ch.id}</div>
              <h3 class="text-base font-extrabold mt-0.5">${escapeHtml(ch.title)}</h3>
            </div>
            <p class="text-xs text-sec leading-relaxed">${escapeHtml(ch.topics)}</p>
          </div>
          <div class="pt-3 border-t border-ed flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-sec">${ch.questions.length} MCQs • ${mins} Min</span>
            <div class="flex gap-1.5">
              <button data-start-case="${ch.id}" data-case-idx="0" class="start-case-btn px-2.5 py-2 rounded-xl subtle-box text-xs font-bold transition">Case</button>
              <button data-start-ch="${ch.id}" class="start-ch-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition">${p ? 'Retake' : 'Start Mock'}</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// =========================================================================
// SUBJECTIVE STUDIO
// =========================================================================
let ch8StaticDone = false;
function renderSubjective() {
  const ch = CHAPTERS.find(c => c.id === selectedSubjChapter) || CHAPTERS[3];
  document.getElementById('subjHeading').textContent = `Chapter ${ch.id}: ${ch.title}`;

  const sel = document.getElementById('subjChapterSelect');
  if (sel.options.length === 0) {
    sel.innerHTML = CHAPTERS.map(c => `<option value="${c.id}">Ch ${c.id}: ${escapeHtml(c.title)} (${getSubjectiveListForChapter(c.id).length} Qs)</option>`).join('');
  }
  sel.value = String(ch.id);

  document.getElementById('subjSideList').innerHTML = CHAPTERS.map(c => {
    const active = c.id === ch.id;
    const cnt = getSubjectiveListForChapter(c.id).length;
    return `
      <button data-subj-ch="${c.id}" class="subj-ch-btn w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition ${active ? 'bg-teal-700 text-white font-bold' : 'text-sec hover:opacity-80 font-medium'}">
        <span class="truncate">${c.id}. ${escapeHtml(c.title)}</span>
        <span class="text-[10px] px-1.5 py-0.5 rounded ${active ? 'bg-white/20 text-white' : 'subtle-box text-mut'}">${cnt}</span>
      </button>
    `;
  }).join('');

  const isCh8 = ch.id === 8;
  document.getElementById('ch8Pills').classList.toggle('hidden', !isCh8);
  document.getElementById('ch8QuickBox').classList.toggle('hidden', !isCh8);
  if (isCh8 && !ch8StaticDone) {
    document.getElementById('ch8FactsBody').innerHTML = HEREDITY_REVISION.quickFacts.map(([k, v]) =>
      `<tr><td class="py-1.5 pr-3 font-semibold">${escapeHtml(k)}</td><td class="py-1.5 text-sec">${escapeHtml(v)}</td></tr>`
    ).join('');
    document.getElementById('ch8TipsList').innerHTML = HEREDITY_REVISION.examTips.map(t => `<li>${escapeHtml(t)}</li>`).join('');
    ch8StaticDone = true;
  }

  const items = getSubjectiveListForChapter(ch.id).map((item, idx) => ({ ...item, key: `${ch.id}_${idx}` }));
  const q = subjSearch.trim().toLowerCase();
  const filtered = items.filter(it => {
    const secOk = !isCh8 || revSecFilter === 'all' || it.sec === revSecFilter;
    const qOk = !q || it.q.toLowerCase().includes(q) || it.a.toLowerCase().includes(q);
    return secOk && qOk;
  });

  const listEl = document.getElementById('subjQaList');
  if (!filtered.length) {
    listEl.innerHTML = `<div class="surface-card rounded-2xl p-8 text-center text-sm text-mut">No subjective questions match your filter.</div>`;
    return;
  }

  const punnettHtml = `<div class="mt-2 overflow-x-auto"><table class="border-collapse border border-stone-300 dark:border-stone-700 text-xs text-center w-44"><tr class="subtle-box font-bold"><td class="border border-stone-300 dark:border-stone-700 p-1.5">×</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">T</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">t</td></tr><tr><td class="border border-stone-300 dark:border-stone-700 p-1.5 subtle-box font-bold">T</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">TT</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">Tt</td></tr><tr><td class="border border-stone-300 dark:border-stone-700 p-1.5 subtle-box font-bold">t</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">Tt</td><td class="border border-stone-300 dark:border-stone-700 p-1.5">tt</td></tr></table></div>`;

  listEl.innerHTML = filtered.map(item => {
    const st = subjStatus[item.key] || '';
    const badge = st === 'mastered'
      ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">Mastered</span>'
      : st === 'weak'
        ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">Needs Revision</span>'
        : '';

    const formattedAns = escapeHtml(item.a)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em class="text-mut text-xs">$1</em>')
      .replace(/\[([^\]]*mark[^\]]*)\]/gi, '<span class="inline-block px-1.5 py-0.5 rounded subtle-box text-teal-700 dark:text-teal-300 text-[11px] font-bold">[$1]</span>')
      .replace(/\n/g, '<br />');

    return `
      <details ${subjExpandedAll ? 'open' : ''} class="group surface-card rounded-2xl open:border-teal-600">
        <summary class="cursor-pointer list-none px-5 py-4 flex items-start justify-between gap-3 text-sm font-semibold">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded subtle-box text-teal-700 dark:text-teal-300 text-[11px] font-bold">${escapeHtml(item.tag)}</span>
              <span class="px-2 py-0.5 rounded subtle-box text-[11px] font-bold">${escapeHtml(item.marks)}</span>
              ${badge}
            </div>
            <div class="leading-snug">${escapeHtml(item.q).replace(/\n/g, '<br />')}</div>
          </div>
          <span class="text-mut group-open:rotate-180 transition-transform shrink-0 pt-1">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
          </span>
        </summary>
        <div class="px-5 pb-4 pt-3 text-xs sm:text-sm text-sec leading-relaxed border-t border-ed space-y-3">
          <div>
            <div class="font-bold text-teal-700 dark:text-teal-400 mb-1">${item.msFormat ? 'CBSE Marking Scheme — Value Points:' : 'Model Answer:'}</div>
            <div class="space-y-1">${formattedAns}</div>
          </div>
          ${item.punnett ? punnettHtml : ''}${item.svg ? `<div class="svg-diagram-frame">${item.svg}</div>` : ''}
          <div class="pt-2 flex flex-wrap items-center gap-2">
            <span class="text-xs text-mut font-medium">Self-check:</span>
            <button data-subj-key="${item.key}" data-subj-val="mastered" class="subj-mark-btn px-3 py-1 rounded-lg text-xs font-bold transition ${st === 'mastered' ? 'bg-emerald-600 text-white' : 'subtle-box hover:opacity-85'}">I Knew This</button>
            <button data-subj-key="${item.key}" data-subj-val="weak" class="subj-mark-btn px-3 py-1 rounded-lg text-xs font-bold transition ${st === 'weak' ? 'bg-rose-600 text-white' : 'subtle-box hover:opacity-85'}">Needs Revision</button>
          </div>
        </div>
      </details>
    `;
  }).join('');
}

// =========================================================================
// SYLLABUS & PROGRESS
// =========================================================================
function renderSyllabus() {
  document.getElementById('syllabusTableBody').innerHTML = CHAPTERS.map(ch => {
    const csCnt = getCasesForChapter(ch.id).reduce((s, c) => s + c.questions.length, 0);
    const subjCnt = getSubjectiveListForChapter(ch.id).length;
    return `
      <tr>
        <td class="py-2.5 pr-3 font-bold text-teal-700 dark:text-teal-400">Ch ${ch.id}</td>
        <td class="py-2.5 pr-3 font-semibold">${escapeHtml(ch.title)}</td>
        <td class="py-2.5 pr-3 text-sec">Unit ${ch.unit} (${ch.unitMarks}M)</td>
        <td class="py-2.5 pr-3 font-semibold">${ch.questions.length}</td>
        <td class="py-2.5 pr-3 font-semibold">${csCnt}</td>
        <td class="py-2.5 pr-3 font-semibold">${subjCnt}</td>
        <td class="py-2.5">
          <div class="flex flex-wrap gap-1.5">
            <button data-start-ch="${ch.id}" class="start-ch-btn px-2.5 py-1 rounded-lg bg-teal-700 text-white text-xs font-bold">MCQs</button>
            <button data-jump-subj="${ch.id}" class="px-2.5 py-1 rounded-lg subtle-box text-xs font-bold">Subjective</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderProgress(totals) {
  const doneKeys = Object.keys(progress);
  const totalTests = CHAPTERS.length + CHAPTERS.reduce((s, c) => s + getCasesForChapter(c.id).length, 0);
  document.getElementById('progTestsDone').textContent = `${doneKeys.length} / ${totalTests}`;

  const avg = doneKeys.length
    ? Math.round(doneKeys.reduce((s, k) => s + (progress[k].bestScore / progress[k].total) * 100, 0) / doneKeys.length)
    : 0;
  document.getElementById('progAvgAcc').textContent = `${avg}%`;

  const mastered = Object.values(subjStatus).filter(v => v === 'mastered').length;
  document.getElementById('progSubjMastered').textContent = `${mastered} / ${totals.subj}`;

  const weakItems = [];
  CHAPTERS.forEach(ch => {
    const p = progress[String(ch.id)];
    if (p && (p.bestScore / p.total) * 100 < 70) {
      weakItems.push({ chId: ch.id, label: `Ch ${ch.id}: ${ch.title} (MCQ)`, pct: Math.round((p.bestScore / p.total) * 100), type: 'mcq' });
    }
    getCasesForChapter(ch.id).forEach((cs, idx) => {
      const cp = progress[getCaseProgKey(ch.id, idx)];
      if (cp && (cp.bestScore / cp.total) * 100 < 70) {
        weakItems.push({ chId: ch.id, cIdx: idx, label: `Ch ${ch.id} Case: ${cs.caseTitle}`, pct: Math.round((cp.bestScore / cp.total) * 100), type: 'case' });
      }
    });
  });
  document.getElementById('progWeakCount').textContent = weakItems.length;

  const weakEl = document.getElementById('weakList');
  weakEl.innerHTML = !weakItems.length
    ? '<div class="p-4 rounded-xl subtle-box text-mut">No weak chapters flagged yet (tests below 70% appear here).</div>'
    : weakItems.map(w => `
      <div class="flex items-center justify-between gap-2 p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30">
        <div>
          <div class="font-bold">${escapeHtml(w.label)}</div>
          <div class="text-xs text-rose-700 dark:text-rose-400 font-semibold">Score: ${w.pct}%</div>
        </div>
        ${w.type === 'mcq'
          ? `<button data-start-ch="${w.chId}" class="start-ch-btn px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Revise</button>`
          : `<button data-start-case="${w.chId}" data-case-idx="${w.cIdx}" class="start-case-btn px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Revise</button>`}
      </div>
    `).join('');

  document.getElementById('unitBars').innerHTML = ['I', 'II', 'III', 'IV', 'V'].map(u => {
    const chs = CHAPTERS.filter(c => c.unit === u);
    const att = chs.filter(c => progress[String(c.id)]);
    const uPct = att.length ? Math.round(att.reduce((s, c) => s + (progress[String(c.id)].bestScore / progress[String(c.id)].total) * 100, 0) / att.length) : 0;
    return `
      <div class="space-y-1">
        <div class="flex justify-between text-xs font-semibold"><span>Unit ${u} (${chs[0].unitName})</span><span>${uPct}%</span></div>
        <div class="w-full h-2 rounded-full subtle-box overflow-hidden"><div class="h-full bg-teal-600 rounded-full" style="width:${uPct}%"></div></div>
      </div>
    `;
  }).join('');

  document.getElementById('progTableBody').innerHTML = CHAPTERS.map(ch => {
    const mp = progress[String(ch.id)];
    const cp = progress[`case_${ch.id}`];
    return `
      <tr>
        <td class="py-2 pr-3 font-semibold">Ch ${ch.id}. ${escapeHtml(ch.title)}</td>
        <td class="py-2 pr-3">${mp ? `${mp.bestScore}/${mp.total} (${Math.round(mp.bestScore/mp.total*100)}%)` : '—'}</td>
        <td class="py-2 pr-3">${cp ? `${cp.bestScore}/${cp.total} (${Math.round(cp.bestScore/cp.total*100)}%)` : '—'}</td>
        <td class="py-2"><button data-start-ch="${ch.id}" class="start-ch-btn text-teal-700 dark:text-teal-400 font-bold hover:underline">Practice</button></td>
      </tr>
    `;
  }).join('');
}

// =========================================================================
// QUIZ & PRESETS ENGINE
// =========================================================================
function startPreset(type) {
  presetModal.classList.add('hidden');
  if (type === 'quick20') {
    const sel = [], pool = [];
    CHAPTERS.forEach(ch => {
      const sh = [...ch.questions].sort(() => Math.random() - 0.5);
      sel.push({ ...sh[0], chapterId: ch.id });
      sh.slice(1).forEach(q => pool.push({ ...q, chapterId: ch.id }));
    });
    pool.sort(() => Math.random() - 0.5);
    while (sel.length < 20 && pool.length) sel.push(pool.pop());
    sel.sort(() => Math.random() - 0.5);
    initQuiz({ title: 'Full Syllabus 20-Q Board Sprint', unitBadge: 'All 13 Chapters', modeBadge: 'Preset: 20-Q Sprint', chapterId: null, questions: sel, minutes: 25 });
  } else if (type === 'paper80') {
    const mcqs = [], pool = [];
    CHAPTERS.forEach(ch => {
      const sh = [...ch.questions].sort(() => Math.random() - 0.5);
      mcqs.push({ ...sh[0], chapterId: ch.id });
      sh.slice(1).forEach(q => pool.push({ ...q, chapterId: ch.id }));
    });
    pool.sort(() => Math.random() - 0.5);
    while (mcqs.length < 20 && pool.length) mcqs.push(pool.pop());
    const caseQs = [];
    [8, 4, 11].forEach(id => {
      getCasesForChapter(id)[0].questions.forEach(q => caseQs.push({ ...q, chapterId: id }));
    });
    initQuiz({ title: 'Board Objective Simulation (Bio + Chem + Phy)', unitBadge: '32 Questions', modeBadge: 'Preset: Board Sim', chapterId: null, questions: [...mcqs, ...caseQs], minutes: 45 });
  } else if (type === 'chem25') {
    const qs = [];
    CHAPTERS.filter(c => c.unit === 'I').forEach(ch => ch.questions.forEach(q => qs.push({ ...q, chapterId: ch.id })));
    qs.sort(() => Math.random() - 0.5);
    initQuiz({ title: 'Unit I Chemistry Mastery (Ch 1–4)', unitBadge: 'Unit I • 25M', modeBadge: 'Preset: Chemistry Drill', chapterId: null, questions: qs.slice(0, 25), minutes: 30 });
  }
}

function startChapterQuiz(chId) {
  const ch = CHAPTERS.find(c => c.id === chId);
  if (!ch) return;
  initQuiz({
    title: `Chapter ${ch.id}: ${ch.title}`,
    unitBadge: `Unit ${ch.unit} • ${ch.unitMarks}M`,
    modeBadge: 'Chapter MCQ Mock',
    chapterId: ch.id,
    questions: ch.questions.map(q => ({ ...q, chapterId: ch.id })),
    minutes: Math.max(8, Math.ceil(ch.questions.length * 1.5))
  });
}

function startCaseStudyQuiz(chId, caseIdx = 0) {
  const ch = CHAPTERS.find(c => c.id === chId);
  const cases = getCasesForChapter(chId);
  const cs = cases[caseIdx] || cases[0];
  if (!ch || !cs) return;
  initQuiz({
    title: `Ch ${ch.id} Case Study${cases.length > 1 ? ' #' + (caseIdx + 1) : ''}: ${cs.caseTitle}`,
    unitBadge: `Unit ${ch.unit} • Case Study`,
    modeBadge: 'Case-Based Test',
    chapterId: ch.id,
    isCaseStudy: true,
    caseIndex: caseIdx,
    caseData: cs,
    questions: cs.questions.map(q => ({ ...q, chapterId: ch.id })),
    minutes: 8
  });
}

function initQuiz({ title, unitBadge, modeBadge, chapterId, questions, minutes, isCaseStudy = false, caseIndex = 0, caseData = null }) {
  stopTimer();
  activeQuiz = {
    title, unitBadge, modeBadge, chapterId, isCaseStudy, caseIndex, caseData, questions,
    answers: new Array(questions.length).fill(null),
    marked: new Array(questions.length).fill(false),
    currentIdx: 0,
    secondsLeft: minutes * 60,
    totalSeconds: minutes * 60,
    paused: false,
    instantMode: document.getElementById('instantModeToggle').checked
  };
  document.getElementById('quizTitle').textContent = title;
  document.getElementById('quizUnitBadge').textContent = unitBadge;
  document.getElementById('quizModeBadge').textContent = modeBadge;
  document.getElementById('pauseTimerBtn').textContent = 'Pause';
  document.getElementById('timerDisplay').textContent = formatTime(activeQuiz.secondsLeft);

  const card = document.getElementById('casePassageCard');
  if (isCaseStudy && caseData) {
    document.getElementById('casePassageTitle').textContent = caseData.caseTitle;
    document.getElementById('casePassageSource').textContent = caseData.source;
    document.getElementById('casePassageText').textContent = caseData.passage;
    const wrap = document.getElementById('casePassageImgWrap');
    const img = document.getElementById('casePassageImg');
    const svgBox = document.getElementById('casePassageSvgBox');
    if (caseData.img) {
      img.src = caseData.img;
      img.classList.remove('hidden');
      svgBox.innerHTML = '';
      wrap.classList.remove('hidden');
    } else if (caseData.svg) {
      img.src = '';
      img.classList.add('hidden');
      svgBox.innerHTML = caseData.svg;
      wrap.classList.remove('hidden');
    } else {
      wrap.classList.add('hidden');
    }
    card.classList.remove('hidden');
  } else {
    card.classList.add('hidden');
  }

  hideAllSections();
  document.getElementById('quizView').classList.remove('hidden');
  renderQuizQuestion();
  startTimer();
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    if (!activeQuiz || activeQuiz.paused) return;
    activeQuiz.secondsLeft--;
    document.getElementById('timerDisplay').textContent = formatTime(Math.max(0, activeQuiz.secondsLeft));
    if (activeQuiz.secondsLeft <= 0) submitQuiz();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function renderQuizQuestion() {
  const qObj = activeQuiz.questions[activeQuiz.currentIdx];
  const total = activeQuiz.questions.length;
  const chosen = activeQuiz.answers[activeQuiz.currentIdx];
  document.getElementById('questionCounter').textContent = `Question ${activeQuiz.currentIdx + 1} of ${total}`;
  document.getElementById('questionChapterTag').textContent = `Ch ${qObj.chapterId || activeQuiz.chapterId}`;
  document.getElementById('pyqYearBadge').textContent = qObj.year || 'CBSE PYQ';
  document.getElementById('questionText').textContent = qObj.q;

  const imgWrap = document.getElementById('questionImageWrap');
  const imgEl = document.getElementById('questionImage');
  if (qObj.img) {
    imgEl.src = qObj.img;
    imgWrap.classList.remove('hidden');
  } else {
    imgEl.src = '';
    imgWrap.classList.add('hidden');
  }

  const letters = ['A', 'B', 'C', 'D'];
  document.getElementById('optionsContainer').innerHTML = qObj.options.map((opt, idx) => {
    const isSel = chosen === idx;
    let borderCls = '';
    if (activeQuiz.instantMode && chosen !== null) {
      if (idx === qObj.ans) borderCls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-semibold';
      else if (isSel) borderCls = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40';
    } else if (isSel) {
      borderCls = 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-semibold';
    }
    return `
      <button data-opt="${idx}" class="opt-btn option-card w-full text-left p-4 rounded-xl flex items-start gap-3 ${borderCls}">
        <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${isSel ? 'bg-teal-700 text-white' : 'subtle-box'}">${letters[idx]}</span>
        <span class="text-sm sm:text-base leading-snug pt-0.5">${escapeHtml(opt)}</span>
      </button>
    `;
  }).join('');

  const expBox = document.getElementById('instantExplanationBox');
  if (activeQuiz.instantMode && chosen !== null) {
    const ok = chosen === qObj.ans;
    expBox.className = `rounded-xl p-4 border text-sm space-y-1 ${ok ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800' : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800'}`;
    expBox.innerHTML = `<div class="font-bold">${ok ? 'Correct' : 'Incorrect'}</div><div>${escapeHtml(qObj.exp)}</div>`;
    expBox.classList.remove('hidden');
  } else {
    expBox.classList.add('hidden');
  }

  document.getElementById('prevQuestionBtn').disabled = activeQuiz.currentIdx === 0;
  document.getElementById('nextQuestionBtn').textContent = activeQuiz.currentIdx === total - 1 ? 'Review / Finish' : 'Save & Next';

  const ansCount = activeQuiz.answers.filter(a => a !== null).length;
  document.getElementById('paletteAnsweredCount').textContent = `${ansCount} / ${total}`;
  document.getElementById('questionPalette').innerHTML = activeQuiz.questions.map((_, idx) => {
    const isCur = idx === activeQuiz.currentIdx;
    const isAns = activeQuiz.answers[idx] !== null;
    const isMrk = activeQuiz.marked[idx];
    let pCls = 'subtle-box';
    if (isCur) pCls = 'bg-teal-700 text-white ring-2 ring-teal-400';
    else if (isMrk) pCls = 'bg-amber-400 text-stone-950';
    else if (isAns) pCls = 'bg-emerald-600 text-white';
    return `<button data-pal="${idx}" class="pal-btn h-9 rounded-lg text-xs font-bold transition ${pCls}">${idx + 1}</button>`;
  }).join('');
}

function submitQuiz() {
  if (!activeQuiz) return;
  stopTimer();
  const total = activeQuiz.questions.length;
  let correct = 0, incorrect = 0, unattempted = 0;
  activeQuiz.questions.forEach((q, i) => {
    if (activeQuiz.answers[i] === null) unattempted++;
    else if (activeQuiz.answers[i] === q.ans) correct++;
    else incorrect++;
  });
  const elapsed = Math.max(1, activeQuiz.totalSeconds - Math.max(0, activeQuiz.secondsLeft));
  const accuracy = Math.round((correct / total) * 100);

  if (activeQuiz.chapterId !== null) {
    const pk = activeQuiz.isCaseStudy ? getCaseProgKey(activeQuiz.chapterId, activeQuiz.caseIndex || 0) : String(activeQuiz.chapterId);
    const prev = progress[pk];
    progress[pk] = { bestScore: prev ? Math.max(prev.bestScore, correct) : correct, lastScore: correct, total };
    saveState();
  }

  lastResult = {
    title: activeQuiz.title,
    chapterId: activeQuiz.chapterId,
    isCaseStudy: !!activeQuiz.isCaseStudy,
    caseIndex: activeQuiz.caseIndex || 0,
    questions: activeQuiz.questions,
    answers: activeQuiz.answers,
    correct, incorrect, unattempted, total, accuracy, elapsed
  };
  activeQuiz = null;
  renderResult();
}

function renderResult() {
  hideAllSections();
  document.getElementById('resultView').classList.remove('hidden');
  document.getElementById('resultTitle').textContent = lastResult.title;
  document.getElementById('resultVerdictBadge').textContent = lastResult.accuracy >= 80 ? 'Board Ready' : lastResult.accuracy >= 60 ? 'Good Effort' : 'Needs Revision';
  document.getElementById('resultSubtext').textContent = `You scored ${lastResult.correct} out of ${lastResult.total} (${lastResult.accuracy}%).`;
  document.getElementById('resScore').textContent = `${lastResult.correct} / ${lastResult.total}`;
  document.getElementById('resAccuracy').textContent = `${lastResult.accuracy}%`;
  document.getElementById('resCW').textContent = `${lastResult.correct} / ${lastResult.incorrect}`;
  document.getElementById('resTime').textContent = formatTime(lastResult.elapsed);
  reviewFilter = 'all';
  renderReviewList();
}

function renderReviewList() {
  document.querySelectorAll('.rev-tab').forEach(b => {
    const active = b.getAttribute('data-filter') === reviewFilter;
    b.className = active
      ? 'rev-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-700 text-white'
      : 'rev-tab px-3 py-1.5 rounded-xl text-xs font-semibold subtle-box';
  });
  const letters = ['A', 'B', 'C', 'D'];
  const items = lastResult.questions.map((q, i) => ({ q, i, ua: lastResult.answers[i] })).filter(({ q, ua }) => {
    if (reviewFilter === 'correct') return ua === q.ans;
    if (reviewFilter === 'incorrect') return ua !== null && ua !== q.ans;
    if (reviewFilter === 'unattempted') return ua === null;
    return true;
  });
  document.getElementById('reviewList').innerHTML = !items.length
    ? '<div class="surface-card rounded-2xl p-8 text-center text-sm text-mut">No questions in this filter.</div>'
    : items.map(({ q, i, ua }) => {
        const ok = ua === q.ans;
        return `
          <div class="surface-card rounded-2xl p-5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-mut">Question ${i + 1} • ${escapeHtml(q.year || 'CBSE')}</span>
              <span class="px-2 py-0.5 rounded-full text-xs font-bold ${ua === null ? 'subtle-box text-mut' : ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                ${ua === null ? 'Unattempted' : ok ? 'Correct' : 'Incorrect'}
              </span>
            </div>
            <div class="text-sm sm:text-base font-semibold">${escapeHtml(q.q)}</div>
            <div class="text-xs space-y-1">
              <div>Your Answer: <strong class="${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}">${ua !== null ? letters[ua] + '. ' + escapeHtml(q.options[ua]) : 'Not answered'}</strong></div>
              <div>Correct Answer: <strong class="text-emerald-700 dark:text-emerald-400">${letters[q.ans]}. ${escapeHtml(q.options[q.ans])}</strong></div>
            </div>
            <div class="p-3 rounded-xl subtle-box text-xs text-sec leading-relaxed">${escapeHtml(q.exp)}</div>
          </div>
        `;
      }).join('');
}

// =========================================================================
// EVENT LISTENERS
// =========================================================================
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) { navigateTo(navBtn.getAttribute('data-nav')); return; }

  const presetBtn = e.target.closest('[data-preset]');
  if (presetBtn) { startPreset(presetBtn.getAttribute('data-preset')); return; }

  const unitJump = e.target.closest('[data-unit-jump]');
  if (unitJump) { unitFilter = unitJump.getAttribute('data-unit-jump'); navigateTo('mcq'); return; }

  const jumpMcq = e.target.closest('[data-jump-mcq]');
  if (jumpMcq) { startChapterQuiz(Number(jumpMcq.getAttribute('data-jump-mcq'))); return; }

  const jumpSubj = e.target.closest('[data-jump-subj]');
  if (jumpSubj) { selectedSubjChapter = Number(jumpSubj.getAttribute('data-jump-subj')); navigateTo('subjective'); return; }

  const drawerCh = e.target.closest('[data-drawer-ch]');
  if (drawerCh) { closeDrawer(); startChapterQuiz(Number(drawerCh.getAttribute('data-drawer-ch'))); return; }

  const startCh = e.target.closest('.start-ch-btn');
  if (startCh) { startChapterQuiz(Number(startCh.getAttribute('data-start-ch'))); return; }

  const startCase = e.target.closest('.start-case-btn');
  if (startCase) { startCaseStudyQuiz(Number(startCase.getAttribute('data-start-case')), Number(startCase.getAttribute('data-case-idx') || 0)); return; }

  const unitPill = e.target.closest('.unit-pill');
  if (unitPill) { unitFilter = unitPill.getAttribute('data-unit'); renderHub(); return; }

  const subjCh = e.target.closest('.subj-ch-btn');
  if (subjCh) { selectedSubjChapter = Number(subjCh.getAttribute('data-subj-ch')); renderSubjective(); return; }

  const revSec = e.target.closest('.rev-sec-pill');
  if (revSec) {
    revSecFilter = revSec.getAttribute('data-rev-sec');
    document.querySelectorAll('.rev-sec-pill').forEach(p => {
      const act = p.getAttribute('data-rev-sec') === revSecFilter;
      p.className = act ? 'rev-sec-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 text-white' : 'rev-sec-pill px-3 py-1.5 rounded-lg text-xs font-semibold subtle-box';
    });
    renderSubjective();
    return;
  }

  const subjMark = e.target.closest('.subj-mark-btn');
  if (subjMark) {
    const k = subjMark.getAttribute('data-subj-key');
    const v = subjMark.getAttribute('data-subj-val');
    subjStatus[k] = subjStatus[k] === v ? '' : v;
    if (!subjStatus[k]) delete subjStatus[k];
    saveState();
    renderSubjective();
    return;
  }

  const optBtn = e.target.closest('.opt-btn');
  if (optBtn && activeQuiz) {
    activeQuiz.answers[activeQuiz.currentIdx] = Number(optBtn.getAttribute('data-opt'));
    renderQuizQuestion();
    return;
  }

  const palBtn = e.target.closest('.pal-btn');
  if (palBtn && activeQuiz) {
    activeQuiz.currentIdx = Number(palBtn.getAttribute('data-pal'));
    renderQuizQuestion();
    return;
  }

  const revTab = e.target.closest('.rev-tab');
  if (revTab && lastResult) {
    reviewFilter = revTab.getAttribute('data-filter');
    renderReviewList();
  }
});

document.getElementById('hubSearchInput').addEventListener('input', (e) => { searchQuery = e.target.value; renderHub(); });
document.getElementById('subjSearchInput').addEventListener('input', (e) => { subjSearch = e.target.value; renderSubjective(); });
document.getElementById('subjChapterSelect').addEventListener('change', (e) => { selectedSubjChapter = Number(e.target.value); renderSubjective(); });
document.getElementById('subjToggleAllBtn').addEventListener('click', () => {
  subjExpandedAll = !subjExpandedAll;
  document.getElementById('subjToggleAllBtn').textContent = subjExpandedAll ? 'Collapse All' : 'Expand All';
  renderSubjective();
});

document.getElementById('heroQuickMockBtn').addEventListener('click', () => startPreset('quick20'));
document.getElementById('resetProgressBtn').addEventListener('click', () => {
  openModal('Reset All Progress?', 'This clears your saved MCQ scores, Case Study scores, and Subjective self-checks.', 'Reset All', () => {
    progress = {};
    subjStatus = {};
    saveState();
    renderApp();
  });
});

document.getElementById('instantModeToggle').addEventListener('change', (e) => { if (activeQuiz) { activeQuiz.instantMode = e.target.checked; renderQuizQuestion(); } });
document.getElementById('pauseTimerBtn').addEventListener('click', () => {
  if (!activeQuiz) return;
  activeQuiz.paused = !activeQuiz.paused;
  document.getElementById('pauseTimerBtn').textContent = activeQuiz.paused ? 'Resume' : 'Pause';
});
document.getElementById('prevQuestionBtn').addEventListener('click', () => { if (activeQuiz && activeQuiz.currentIdx > 0) { activeQuiz.currentIdx--; renderQuizQuestion(); } });
document.getElementById('nextQuestionBtn').addEventListener('click', () => {
  if (!activeQuiz) return;
  if (activeQuiz.currentIdx < activeQuiz.questions.length - 1) { activeQuiz.currentIdx++; renderQuizQuestion(); }
  else openModal('Submit Mock Test?', 'Submit your answers now to view your score and NCERT explanations.', 'Submit Test', submitQuiz);
});
document.getElementById('clearResponseBtn').addEventListener('click', () => { if (activeQuiz) { activeQuiz.answers[activeQuiz.currentIdx] = null; renderQuizQuestion(); } });
document.getElementById('markReviewBtn').addEventListener('click', () => { if (activeQuiz) { activeQuiz.marked[activeQuiz.currentIdx] = !activeQuiz.marked[activeQuiz.currentIdx]; renderQuizQuestion(); } });
document.getElementById('submitQuizBtn').addEventListener('click', () => openModal('Submit Mock Test?', 'Submit your answers now to view your score and review solutions.', 'Submit Test', submitQuiz));

document.getElementById('retakeQuizBtn').addEventListener('click', () => {
  if (!lastResult) return;
  if (lastResult.chapterId === null) startPreset('quick20');
  else if (lastResult.isCaseStudy) startCaseStudyQuiz(lastResult.chapterId, lastResult.caseIndex || 0);
  else startChapterQuiz(lastResult.chapterId);
});
document.getElementById('backHubBtn').addEventListener('click', () => navigateTo(lastResult && lastResult.isCaseStudy ? 'case' : 'mcq'));

renderApp();
