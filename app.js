/* ==========================================================================
   HireLense — Core Application Logic, Scoring, Highlighting & Persistence
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'shortlistiq_state_v1';
  const THEME_KEY = 'shortlistiq_theme';

  // ==================== State ====================
  let state = loadState();
  let ui = {
    filter: 'all',
    search: '',
    sort: 'score',
    selectedIds: new Set(),
    activeCandidateId: null,
    activeMatchIdx: -1,
    activeKeywordFilter: null,
    highlightMust: true,
    highlightBonus: true,
    snippetsOnly: false,
    driveModalMode: 'new', // 'new' | 'rename'
  };

  let evaluatedCache = []; // Scored & ranked candidates for active drive
  let visibleCache = [];   // Filtered & sorted candidates currently shown

  // ==================== Helpers ====================
  const $ = (id) => document.getElementById(id);

  function createDefaultDrive(name = 'Java Developer Drive', presetKey = 'java') {
    const preset = window.SampleData.ROLE_PRESETS[presetKey] || window.SampleData.ROLE_PRESETS.java;
    return {
      id: `drive_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      presetKey,
      mustHave: [...preset.mustHave],
      bonus: [...preset.bonus],
      targetCount: preset.targetCount,
      minScore: preset.minScore,
      mustWeight: preset.mustWeight,
      strictMode: true,
      useSynonyms: true,
      wholeWord: true,
      resumes: [],
      createdAt: Date.now(),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.drives) && parsed.drives.length > 0) {
          return {
            activeDriveId: parsed.activeDriveId || parsed.drives[0].id,
            drives: parsed.drives,
            synonyms: parsed.synonyms || cloneSynonyms(window.SampleData.DEFAULT_SYNONYMS),
          };
        }
      }
    } catch (e) {
      console.warn('Could not load saved state:', e);
    }

    const firstDrive = createDefaultDrive('Java Developer Drive', 'java');
    return {
      activeDriveId: firstDrive.id,
      drives: [firstDrive],
      synonyms: cloneSynonyms(window.SampleData.DEFAULT_SYNONYMS),
    };
  }

  function cloneSynonyms(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = Array.isArray(v) ? [...v] : [];
    }
    return out;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      if (e && e.name === 'QuotaExceededError') {
        showToast('Browser storage full — export CSV or delete old drives to free space.', 'warning');
      }
    }
  }

  function getActiveDrive() {
    let d = state.drives.find((dr) => dr.id === state.activeDriveId);
    if (!d) {
      d = state.drives[0];
      state.activeDriveId = d.id;
    }
    return d;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function showToast(message, type = 'info') {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3100);
  }

  // ==================== Keyword & Regex Engine ====================
  function getTermsForKeyword(rawKeyword, useSynonyms) {
    // Support inline aliases separated by '|' e.g. "Java | J2EE"
    const parts = rawKeyword
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean);

    const set = new Set();
    for (const part of parts) {
      set.add(part);
      if (useSynonyms) {
        const key = part.toLowerCase();
        if (state.synonyms[key]) {
          for (const syn of state.synonyms[key]) {
            if (syn && syn.trim()) set.add(syn.trim());
          }
        }
      }
    }
    // Sort longest first so multi-word phrases win over shorter substrings
    return Array.from(set).sort((a, b) => b.length - a.length);
  }

  function buildTermRegex(terms, wholeWord) {
    if (!terms.length) return null;
    const patterns = terms.map((term) => {
      // Allow flexible whitespace / line breaks inside multi-word keywords
      const escaped = escapeRegex(term).replace(/\s+/g, '\\s+');
      if (!wholeWord) return escaped;
      const startsWord = /^[A-Za-z0-9]/.test(term);
      const endsWord = /[A-Za-z0-9]$/.test(term);
      const prefix = startsWord ? '(?<![A-Za-z0-9])' : '';
      const suffix = endsWord ? '(?![A-Za-z0-9])' : '';
      return `${prefix}${escaped}${suffix}`;
    });
    return new RegExp(patterns.join('|'), 'gi');
  }

  function getDisplayLabel(rawKeyword) {
    return rawKeyword.split('|')[0].trim();
  }

  function evaluateResume(resume, drive) {
    const text = resume.text || '';
    const mustResults = [];
    const bonusResults = [];
    let totalHits = 0;

    for (const kw of drive.mustHave) {
      const terms = getTermsForKeyword(kw, drive.useSynonyms);
      const rx = buildTermRegex(terms, drive.wholeWord);
      const matches = rx ? (text.match(rx) || []) : [];
      const uniqueForms = Array.from(new Set(matches.map((m) => m.toLowerCase())));
      mustResults.push({
        keyword: kw,
        label: getDisplayLabel(kw),
        count: matches.length,
        matched: matches.length > 0,
        forms: uniqueForms,
      });
      totalHits += matches.length;
    }

    for (const kw of drive.bonus) {
      const terms = getTermsForKeyword(kw, drive.useSynonyms);
      const rx = buildTermRegex(terms, drive.wholeWord);
      const matches = rx ? (text.match(rx) || []) : [];
      const uniqueForms = Array.from(new Set(matches.map((m) => m.toLowerCase())));
      bonusResults.push({
        keyword: kw,
        label: getDisplayLabel(kw),
        count: matches.length,
        matched: matches.length > 0,
        forms: uniqueForms,
      });
      totalHits += matches.length;
    }

    const mustTotal = mustResults.length;
    const mustMatched = mustResults.filter((r) => r.matched).length;
    const bonusTotal = bonusResults.length;
    const bonusMatched = bonusResults.filter((r) => r.matched).length;

    const mustPct = mustTotal > 0 ? (mustMatched / mustTotal) * 100 : 100;
    const bonusPct = bonusTotal > 0 ? (bonusMatched / bonusTotal) * 100 : 100;

    let score = 0;
    if (mustTotal === 0 && bonusTotal === 0) {
      score = 0;
    } else if (bonusTotal === 0) {
      score = Math.round(mustPct);
    } else if (mustTotal === 0) {
      score = Math.round(bonusPct);
    } else {
      const mw = drive.mustWeight / 100;
      const bw = 1 - mw;
      score = Math.round(mustPct * mw + bonusPct * bw);
    }

    const allMustMatched = mustTotal === 0 || mustMatched === mustTotal;
    const meetsScore = score >= drive.minScore;
    const qualified = (drive.strictMode ? allMustMatched : true) && meetsScore;

    return {
      resume,
      score,
      mustResults,
      bonusResults,
      mustMatched,
      mustTotal,
      bonusMatched,
      bonusTotal,
      mustPct: Math.round(mustPct),
      bonusPct: Math.round(bonusPct),
      totalHits,
      allMustMatched,
      qualified,
      rank: 0,
    };
  }

  function sortEvaluated(list, sortBy = 'score') {
    const arr = [...list];
    arr.sort((a, b) => {
      if (sortBy === 'must') {
        if (b.mustMatched !== a.mustMatched) return b.mustMatched - a.mustMatched;
        if (b.score !== a.score) return b.score - a.score;
        return b.totalHits - a.totalHits;
      }
      if (sortBy === 'hits') {
        if (b.totalHits !== a.totalHits) return b.totalHits - a.totalHits;
        return b.score - a.score;
      }
      if (sortBy === 'exp') {
        const ae = a.resume.experience ?? -1;
        const be = b.resume.experience ?? -1;
        if (be !== ae) return be - ae;
        return b.score - a.score;
      }
      if (sortBy === 'name') {
        return (a.resume.name || '').localeCompare(b.resume.name || '');
      }
      // Default: 'score'
      if (b.qualified !== a.qualified) return Number(b.qualified) - Number(a.qualified);
      if (b.score !== a.score) return b.score - a.score;
      if (b.mustMatched !== a.mustMatched) return b.mustMatched - a.mustMatched;
      if (b.totalHits !== a.totalHits) return b.totalHits - a.totalHits;
      return (a.resume.name || '').localeCompare(b.resume.name || '');
    });
    return arr;
  }

  function recomputeAndRender() {
    const drive = getActiveDrive();

    // Always rank by score/qualification for the canonical Rank #1, #2...
    const scored = drive.resumes.map((r) => evaluateResume(r, drive));
    const canonical = sortEvaluated(scored, 'score');
    canonical.forEach((item, idx) => { item.rank = idx + 1; });
    evaluatedCache = canonical;

    // Update counts & KPIs
    renderKPIs(drive);
    renderFilterCounts();
    renderAutoShortlistLabel(drive);

    // Apply filter + search + sort
    const q = ui.search.trim().toLowerCase();
    let filtered = evaluatedCache.filter((ev) => {
      const st = ev.resume.status || 'pending';
      if (ui.filter === 'shortlisted' && st !== 'shortlisted') return false;
      if (ui.filter === 'qualified' && !ev.qualified) return false;
      if (ui.filter === 'hold' && st !== 'hold') return false;
      if (ui.filter === 'rejected' && st !== 'rejected') return false;
      if (ui.filter === 'partial' && (ev.qualified || st === 'shortlisted' || st === 'rejected')) return false;

      if (q) {
        const hay = [
          ev.resume.name,
          ev.resume.email,
          ev.resume.phone,
          ev.resume.fileName,
          ev.resume.text,
          ev.resume.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    visibleCache = ui.sort === 'score' ? filtered : sortEvaluated(filtered, ui.sort);
    renderTable();
    renderBulkBar();

    // Keep open drawer in sync if criteria changed
    if (ui.activeCandidateId) {
      const exists = evaluatedCache.find((ev) => ev.resume.id === ui.activeCandidateId);
      if (exists) {
        renderDrawer(exists);
      } else {
        closeDrawer();
      }
    }

    // Update print header
    $('printTitle').textContent = `HireLense — ${drive.name}`;
    $('printMeta').textContent =
      `Must-Have: ${drive.mustHave.join(', ') || 'None'} | Bonus: ${drive.bonus.join(', ') || 'None'} | ` +
      `Target: Top ${drive.targetCount} | Generated: ${new Date().toLocaleString()}`;
  }

  // ==================== Rendering ====================
  function renderDriveSelect() {
    const sel = $('driveSelect');
    sel.innerHTML = state.drives
      .map(
        (d) =>
          `<option value="${escapeHtml(d.id)}" ${d.id === state.activeDriveId ? 'selected' : ''}>${escapeHtml(d.name)} (${d.resumes.length})</option>`
      )
      .join('');
  }

  function renderRequirementsForm() {
    const drive = getActiveDrive();
    renderChipList('mustHaveChips', drive.mustHave, 'must');
    renderChipList('bonusChips', drive.bonus, 'bonus');

    $('targetCountInput').value = drive.targetCount;
    $('minScoreInput').value = drive.minScore;
    $('minScoreValue').textContent = `${drive.minScore}%`;
    $('mustWeightInput').value = drive.mustWeight;
    $('mustWeightValue').textContent = `${drive.mustWeight}%`;

    $('strictModeCheck').checked = Boolean(drive.strictMode);
    $('synonymsCheck').checked = Boolean(drive.useSynonyms);
    $('wholeWordCheck').checked = Boolean(drive.wholeWord);

    document.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === drive.presetKey);
    });
  }

  function renderChipList(containerId, items, type) {
    const el = $(containerId);
    const cls = type === 'must' ? 'kw-chip-must' : 'kw-chip-bonus';
    el.innerHTML = items
      .map(
        (kw, idx) =>
          `<span class="kw-chip ${cls}" title="${escapeHtml(kw)}">${escapeHtml(getDisplayLabel(kw))}<button type="button" data-type="${type}" data-idx="${idx}" aria-label="Remove ${escapeHtml(kw)}">×</button></span>`
      )
      .join('');
  }

  function renderKPIs(drive) {
    const total = evaluatedCache.length;
    const qualified = evaluatedCache.filter((e) => e.qualified).length;
    const shortlisted = evaluatedCache.filter((e) => e.resume.status === 'shortlisted').length;
    const avgScore = total ? Math.round(evaluatedCache.reduce((s, e) => s + e.score, 0) / total) : 0;
    const topScore = total ? Math.max(...evaluatedCache.map((e) => e.score)) : 0;

    $('kpiTotal').textContent = total;
    $('kpiTotalMeta').textContent = total === 1 ? 'Resume uploaded' : 'Resumes uploaded';

    $('kpiQualified').textContent = qualified;
    $('kpiQualifiedMeta').textContent = total
      ? `${Math.round((qualified / total) * 100)}% of pool`
      : 'Meet all criteria';

    $('kpiShortlisted').textContent = `${shortlisted} / ${drive.targetCount}`;
    const quotaPct = drive.targetCount > 0 ? Math.min(100, Math.round((shortlisted / drive.targetCount) * 100)) : 0;
    $('kpiShortlistedMeta').textContent =
      shortlisted >= drive.targetCount && drive.targetCount > 0 ? 'Target reached ✓' : `${quotaPct}% of target`;
    $('kpiShortlistBar').style.width = `${quotaPct}%`;

    $('kpiAvgScore').textContent = `${avgScore}%`;
    $('kpiTopScore').textContent = total ? `Top: ${topScore}%` : 'Top: —';

    // Coverage bars for Must-Have skills
    const covEl = $('skillCoverageBars');
    if (total === 0 || drive.mustHave.length === 0) {
      covEl.innerHTML = `<span class="muted-small">${
        drive.mustHave.length === 0 ? 'Add must-have keywords above' : 'Add resumes to see skill coverage'
      }</span>`;
    } else {
      covEl.innerHTML = drive.mustHave
        .slice(0, 4)
        .map((kw, idx) => {
          const count = evaluatedCache.filter((e) => e.mustResults[idx] && e.mustResults[idx].matched).length;
          const pct = Math.round((count / total) * 100);
          return `
            <div class="cov-row" title="${count} of ${total} resumes mention ${escapeHtml(kw)}">
              <span class="cov-name">${escapeHtml(getDisplayLabel(kw))}</span>
              <div class="cov-track"><div class="cov-fill" style="width:${pct}%"></div></div>
              <span class="cov-pct">${count}/${total}</span>
            </div>`;
        })
        .join('');
      if (drive.mustHave.length > 4) {
        covEl.innerHTML += `<span class="muted-small">+${drive.mustHave.length - 4} more must-have skills</span>`;
      }
    }
  }

  function renderFilterCounts() {
    const counts = {
      all: evaluatedCache.length,
      shortlisted: 0,
      qualified: 0,
      hold: 0,
      partial: 0,
      rejected: 0,
    };
    for (const ev of evaluatedCache) {
      const st = ev.resume.status || 'pending';
      if (st === 'shortlisted') counts.shortlisted++;
      if (ev.qualified) counts.qualified++;
      if (st === 'hold') counts.hold++;
      if (st === 'rejected') counts.rejected++;
      if (!ev.qualified && st !== 'shortlisted' && st !== 'rejected') counts.partial++;
    }
    $('countAll').textContent = counts.all;
    $('countShortlisted').textContent = counts.shortlisted;
    $('countQualified').textContent = counts.qualified;
    $('countHold').textContent = counts.hold;
    $('countPartial').textContent = counts.partial;
    $('countRejected').textContent = counts.rejected;
  }

  function renderAutoShortlistLabel(drive) {
    $('autoShortlistLabel').textContent = `Auto-Shortlist Top ${drive.targetCount}`;
  }

  function renderTable() {
    const tbody = $('candidateTableBody');
    const tableWrap = $('tableWrap');
    const emptyState = $('emptyState');

    if (evaluatedCache.length === 0) {
      tableWrap.classList.add('hidden');
      emptyState.classList.remove('hidden');
      $('emptyTitle').textContent = 'No resumes uploaded yet';
      $('emptyDesc').innerHTML =
        'Upload a batch of PDF, DOCX, or TXT resumes — or load 25 realistic sample resumes to instantly test shortlisting the top 10 candidates with <strong>Java</strong> &amp; <strong>Logical Reasoning</strong>.';
      $('emptySampleBtn').classList.remove('hidden');
      $('emptyUploadBtn').classList.remove('hidden');
      return;
    }

    if (visibleCache.length === 0) {
      tableWrap.classList.add('hidden');
      emptyState.classList.remove('hidden');
      $('emptyTitle').textContent = 'No candidates match this filter';
      $('emptyDesc').textContent = 'Try switching back to "All" or clearing your search query.';
      $('emptySampleBtn').classList.add('hidden');
      $('emptyUploadBtn').classList.add('hidden');
      return;
    }

    tableWrap.classList.remove('hidden');
    emptyState.classList.add('hidden');

    tbody.innerHTML = visibleCache
      .map((ev) => {
        const r = ev.resume;
        const st = r.status || 'pending';
        const isChecked = ui.selectedIds.has(r.id);
        const rowClass =
          st === 'shortlisted' ? 'row-shortlisted' : st === 'rejected' ? 'row-rejected' : '';
        const rankClass = ev.rank <= 3 ? `rank-${ev.rank}` : '';
        const scoreCls = ev.score >= 70 ? 'score-high' : ev.score >= 45 ? 'score-mid' : 'score-low';
        const barCls = ev.score >= 70 ? 'bar-high' : ev.score >= 45 ? 'bar-mid' : 'bar-low';
        const fileExt = (r.fileType || 'TXT').toLowerCase();
        const fileBadgeCls =
          fileExt === 'pdf' ? 'file-pdf' : fileExt === 'docx' ? 'file-docx' : 'file-txt';

        const expText =
          r.experience === null || r.experience === undefined
            ? ''
            : r.experience === 0
              ? 'Fresher'
              : `${r.experience} yr${r.experience === 1 ? '' : 's'}`;

        const mustChips = ev.mustResults.length
          ? ev.mustResults
              .map((m) =>
                m.matched
                  ? `<span class="m-chip m-chip-hit" title="Matched: ${escapeHtml(m.forms.join(', '))}">✓ ${escapeHtml(m.label)} <span class="m-count">×${m.count}</span></span>`
                  : `<span class="m-chip m-chip-miss" title="Not found in resume">✗ ${escapeHtml(m.label)}</span>`
              )
              .join('')
          : '<span class="muted-small">—</span>';

        const matchedBonus = ev.bonusResults.filter((b) => b.matched);
        const bonusChips = matchedBonus.length
          ? matchedBonus
              .slice(0, 3)
              .map((b) => `<span class="m-chip m-chip-bonus">${escapeHtml(b.label)} <span class="m-count">×${b.count}</span></span>`)
              .join('') +
            (matchedBonus.length > 3 ? `<span class="m-chip m-chip-more">+${matchedBonus.length - 3}</span>` : '')
          : '<span class="muted-small">None</span>';

        return `
          <tr class="${rowClass}" data-id="${escapeHtml(r.id)}">
            <td class="col-check" data-stop="1">
              <input type="checkbox" class="row-check" data-id="${escapeHtml(r.id)}" ${isChecked ? 'checked' : ''} aria-label="Select ${escapeHtml(r.name)}" />
            </td>
            <td class="col-rank">
              <span class="rank-badge ${rankClass}">#${ev.rank}</span>
            </td>
            <td class="col-candidate">
              <div class="cand-name-row">
                <span class="cand-name">${escapeHtml(r.name)}</span>
                <span class="file-badge ${fileBadgeCls}">${escapeHtml(r.fileType || 'TXT')}</span>
                ${expText ? `<span class="exp-pill">${escapeHtml(expText)}</span>` : ''}
              </div>
              <div class="cand-sub">
                ${r.email ? `<span>${escapeHtml(r.email)}</span>` : `<span title="${escapeHtml(r.fileName)}">${escapeHtml(r.fileName)}</span>`}
              </div>
            </td>
            <td class="col-score">
              <div class="score-cell">
                <div class="score-top">
                  <span class="score-num ${scoreCls}">${ev.score}%</span>
                  <span class="qual-tag ${ev.qualified ? 'qual-yes' : 'qual-no'}">${ev.qualified ? 'Qualified' : 'Partial'}</span>
                </div>
                <div class="score-bar"><div class="${barCls}" style="width:${ev.score}%"></div></div>
              </div>
            </td>
            <td class="col-must"><div class="match-chips">${mustChips}</div></td>
            <td class="col-bonus"><div class="match-chips">${bonusChips}</div></td>
            <td class="col-status" data-stop="1">
              <div class="status-actions">
                <button type="button" class="st-btn ${st === 'shortlisted' ? 'active-shortlist' : ''}" data-action="status" data-status="shortlisted" data-id="${escapeHtml(r.id)}" title="Shortlist candidate">✓</button>
                <button type="button" class="st-btn ${st === 'hold' ? 'active-hold' : ''}" data-action="status" data-status="hold" data-id="${escapeHtml(r.id)}" title="Put on hold">⏸</button>
                <button type="button" class="st-btn ${st === 'rejected' ? 'active-reject' : ''}" data-action="status" data-status="rejected" data-id="${escapeHtml(r.id)}" title="Reject candidate">✗</button>
              </div>
            </td>
            <td class="col-action">
              <button type="button" class="view-btn" data-action="open" data-id="${escapeHtml(r.id)}">View →</button>
            </td>
          </tr>`;
      })
      .join('');

    // Sync Select All checkbox
    const visibleIds = visibleCache.map((e) => e.resume.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => ui.selectedIds.has(id));
    $('selectAllCheckbox').checked = allSelected;
  }

  function renderBulkBar() {
    const count = ui.selectedIds.size;
    const bar = $('bulkBar');
    if (count === 0) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    $('bulkSelectedText').textContent = `${count} candidate${count === 1 ? '' : 's'} selected`;
  }

  // ==================== Highlighting & Resume Inspector Drawer ====================
  function openDrawer(candidateId) {
    const ev = evaluatedCache.find((e) => e.resume.id === candidateId);
    if (!ev) return;
    ui.activeCandidateId = candidateId;
    ui.activeMatchIdx = -1;
    ui.activeKeywordFilter = null;

    $('drawerBackdrop').classList.remove('hidden');
    $('inspectorDrawer').classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    renderDrawer(ev);
    // Automatically focus first highlight if any
    setTimeout(() => {
      const marks = $('resumeContent').querySelectorAll('mark.hl');
      if (marks.length > 0) jumpToMatch(0);
    }, 60);
  }

  function closeDrawer() {
    ui.activeCandidateId = null;
    ui.activeMatchIdx = -1;
    ui.activeKeywordFilter = null;
    $('drawerBackdrop').classList.add('hidden');
    $('inspectorDrawer').classList.add('hidden');
    document.body.style.overflow = '';
  }

  function buildHighlightedHtml(text, drive) {
    if (!text) return '<em class="muted-small">No text content available.</em>';

    const ranges = []; // { start, end, type: 'must'|'bonus', label }
    const addMatches = (keywords, type) => {
      for (const kw of keywords) {
        const label = getDisplayLabel(kw);
        if (ui.activeKeywordFilter && ui.activeKeywordFilter !== label) continue;
        const terms = getTermsForKeyword(kw, drive.useSynonyms);
        const rx = buildTermRegex(terms, drive.wholeWord);
        if (!rx) continue;
        let m;
        while ((m = rx.exec(text)) !== null) {
          if (m[0].length === 0) { rx.lastIndex++; continue; }
          ranges.push({
            start: m.index,
            end: m.index + m[0].length,
            type,
            label,
          });
        }
      }
    };

    if (ui.highlightMust || ui.activeKeywordFilter) addMatches(drive.mustHave, 'must');
    if (ui.highlightBonus || ui.activeKeywordFilter) addMatches(drive.bonus, 'bonus');

    if (ranges.length === 0) {
      return ui.snippetsOnly
        ? '<p class="muted-small">No matching keywords found in this resume with the current highlight filter.</p>'
        : escapeHtml(text);
    }

    // Sort: earliest start first; prefer 'must' over 'bonus', longer match over shorter
    ranges.sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      if (a.type !== b.type) return a.type === 'must' ? -1 : 1;
      return b.end - a.end;
    });

    // Merge / skip overlaps cleanly
    const merged = [];
    for (const r of ranges) {
      const prev = merged[merged.length - 1];
      if (!prev || r.start >= prev.end) {
        merged.push(r);
      } else if (r.type === 'must' && prev.type === 'bonus') {
        // Must-have takes precedence over overlapping bonus highlight
        merged[merged.length - 1] = r;
      }
    }

    if (ui.snippetsOnly) {
      return merged
        .map((r, idx) => {
          const ctxStart = Math.max(0, r.start - 90);
          const ctxEnd = Math.min(text.length, r.end + 100);
          const before = (ctxStart > 0 ? '…' : '') + escapeHtml(text.slice(ctxStart, r.start));
          const hit = `<mark class="hl hl-${r.type}" data-hl-idx="${idx}" title="${escapeHtml(r.label)}">${escapeHtml(text.slice(r.start, r.end))}</mark>`;
          const after = escapeHtml(text.slice(r.end, ctxEnd)) + (ctxEnd < text.length ? '…' : '');
          return `
            <div class="snippet-card ${r.type === 'bonus' ? 'snippet-bonus' : ''}">
              <div class="snippet-label">${r.type === 'must' ? 'Must-Have' : 'Bonus'} · ${escapeHtml(r.label)}</div>
              <div>${before}${hit}${after}</div>
            </div>`;
        })
        .join('');
    }

    let out = '';
    let cursor = 0;
    merged.forEach((r, idx) => {
      out += escapeHtml(text.slice(cursor, r.start));
      out += `<mark class="hl hl-${r.type}" data-hl-idx="${idx}" title="${escapeHtml(r.type === 'must' ? 'Must-Have' : 'Bonus')}: ${escapeHtml(r.label)}">${escapeHtml(text.slice(r.start, r.end))}</mark>`;
      cursor = r.end;
    });
    out += escapeHtml(text.slice(cursor));
    return out;
  }

  function renderDrawer(ev) {
    const drive = getActiveDrive();
    const r = ev.resume;
    const st = r.status || 'pending';

    $('drawerRank').textContent = `#${ev.rank}`;
    const scorePill = $('drawerScore');
    scorePill.textContent = `${ev.score}% Match`;
    scorePill.style.background = ev.score >= 70 ? 'var(--emerald-soft)' : ev.score >= 45 ? 'var(--amber-soft)' : 'var(--rose-soft)';
    scorePill.style.color = ev.score >= 70 ? 'var(--emerald-text)' : ev.score >= 45 ? 'var(--amber-text)' : 'var(--rose-text)';
    scorePill.style.borderColor = ev.score >= 70 ? 'var(--emerald-border)' : ev.score >= 45 ? 'var(--amber-border)' : 'var(--rose-border)';

    const fBadge = $('drawerFileBadge');
    fBadge.textContent = r.fileType || 'TXT';
    fBadge.className = `file-badge file-${(r.fileType || 'txt').toLowerCase()}`;

    $('drawerName').textContent = r.name;

    const metaParts = [];
    if (r.email) {
      metaParts.push(
        `<span>${escapeHtml(r.email)} <button type="button" id="copySingleEmailBtn">Copy</button></span>`
      );
    }
    if (r.phone) metaParts.push(`<span>${escapeHtml(r.phone)}</span>`);
    if (r.experience !== null && r.experience !== undefined) {
      metaParts.push(`<span>${r.experience === 0 ? 'Fresher' : `${r.experience} yrs exp`}</span>`);
    }
    metaParts.push(`<span>${escapeHtml(r.fileName)}</span>`);
    metaParts.push(`<span>${r.wordCount || 0} words</span>`);
    $('drawerMeta').innerHTML = metaParts.join('');
    const copyEmailBtn = $('copySingleEmailBtn');
    if (copyEmailBtn) {
      copyEmailBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(r.email);
        showToast(`Copied ${r.email}`, 'success');
      });
    }

    // Decision buttons
    document.querySelectorAll('.dec-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.status === st);
    });

    $('drawerScoreBreakdown').innerHTML =
      `<span>Must-Have: <strong>${ev.mustMatched}/${ev.mustTotal}</strong></span>` +
      `<span>Bonus: <strong>${ev.bonusMatched}/${ev.bonusTotal}</strong></span>`;

    // Keyword jump chips
    const kwChips = [
      ...ev.mustResults.map(
        (m) => `<button type="button" class="jump-chip ${m.matched ? 'jump-must-hit' : 'jump-must-miss'}" ${m.matched ? `data-kw="${escapeHtml(m.label)}"` : 'disabled'}>
          ${m.matched ? '✓' : '✗'} ${escapeHtml(m.label)} ${m.matched ? `<span class="m-count">×${m.count}</span>` : ''}
        </button>`
      ),
      ...ev.bonusResults.map(
        (b) => `<button type="button" class="jump-chip ${b.matched ? 'jump-bonus-hit' : 'jump-bonus-miss'}" ${b.matched ? `data-kw="${escapeHtml(b.label)}"` : 'disabled'}>
          ${b.matched ? '★' : '○'} ${escapeHtml(b.label)} ${b.matched ? `<span class="m-count">×${b.count}</span>` : ''}
        </button>`
      ),
    ];
    if (ui.activeKeywordFilter) {
      kwChips.unshift(
        `<button type="button" class="jump-chip" style="background:var(--primary);color:#fff" data-kw="__reset__">Show All Keywords ×</button>`
      );
    }
    $('drawerKeywordChips').innerHTML = kwChips.join('') || '<span class="muted-small">No keywords defined.</span>';
    $('drawerTotalHits').textContent = `${ev.totalHits} total highlight${ev.totalHits === 1 ? '' : 's'}`;

    // Highlight checkboxes
    $('highlightMustCheck').checked = ui.highlightMust;
    $('highlightBonusCheck').checked = ui.highlightBonus;
    $('snippetsOnlyCheck').checked = ui.snippetsOnly;

    // Render highlighted resume body
    $('resumeContent').innerHTML = buildHighlightedHtml(r.text, drive);
    updateMatchCounter();

    // Notes
    $('hrNotesInput').value = r.notes || '';
  }

  function updateMatchCounter() {
    const marks = $('resumeContent').querySelectorAll('mark.hl');
    if (marks.length === 0) {
      $('matchCounter').textContent = '0 / 0 matches';
      ui.activeMatchIdx = -1;
      return;
    }
    const idx = ui.activeMatchIdx >= 0 ? ui.activeMatchIdx + 1 : 0;
    $('matchCounter').textContent = `${idx} / ${marks.length} matches`;
  }

  function jumpToMatch(targetIdx) {
    const marks = $('resumeContent').querySelectorAll('mark.hl');
    if (!marks.length) return;
    marks.forEach((m) => m.classList.remove('hl-active'));
    const idx = ((targetIdx % marks.length) + marks.length) % marks.length;
    ui.activeMatchIdx = idx;
    const el = marks[idx];
    el.classList.add('hl-active');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    updateMatchCounter();
  }

  function navigateCandidate(delta) {
    if (!ui.activeCandidateId || visibleCache.length === 0) return;
    const idx = visibleCache.findIndex((e) => e.resume.id === ui.activeCandidateId);
    if (idx === -1) return;
    const nextIdx = (idx + delta + visibleCache.length) % visibleCache.length;
    openDrawer(visibleCache[nextIdx].resume.id);
  }

  // ==================== Actions ====================
  function addKeywords(type, rawString) {
    const drive = getActiveDrive();
    const list = type === 'must' ? drive.mustHave : drive.bonus;
    const tokens = rawString
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    let added = 0;
    for (const token of tokens) {
      const exists = list.some((k) => k.toLowerCase() === token.toLowerCase());
      if (!exists) {
        list.push(token);
        added++;
      }
    }
    if (added > 0) {
      drive.presetKey = 'custom';
      saveState();
      renderRequirementsForm();
      recomputeAndRender();
    }
  }

  function removeKeyword(type, idx) {
    const drive = getActiveDrive();
    const list = type === 'must' ? drive.mustHave : drive.bonus;
    list.splice(idx, 1);
    drive.presetKey = 'custom';
    saveState();
    renderRequirementsForm();
    recomputeAndRender();
  }

  function setCandidateStatus(id, newStatus) {
    const drive = getActiveDrive();
    const resume = drive.resumes.find((r) => r.id === id);
    if (!resume) return;
    // Clicking active status toggles back to 'pending'
    resume.status = resume.status === newStatus ? 'pending' : newStatus;
    saveState();
    recomputeAndRender();
  }

  function autoShortlistTopN() {
    const drive = getActiveDrive();
    if (drive.resumes.length === 0) {
      showToast('Upload resumes first to auto-shortlist!', 'warning');
      return;
    }

    const qualified = evaluatedCache.filter((e) => e.qualified);
    const pool = qualified.length > 0 ? qualified : evaluatedCache;
    const pickedIds = new Set(pool.slice(0, drive.targetCount).map((e) => e.resume.id));

    for (const ev of evaluatedCache) {
      if (pickedIds.has(ev.resume.id)) {
        ev.resume.status = 'shortlisted';
      } else if (ev.resume.status === 'shortlisted') {
        ev.resume.status = 'pending';
      }
    }

    saveState();
    ui.filter = 'shortlisted';
    updateActiveFilterTab();
    recomputeAndRender();

    const actualPicked = pickedIds.size;
    if (qualified.length === 0) {
      showToast(`0 met strict criteria — shortlisted top ${actualPicked} closest matches instead.`, 'warning');
    } else if (actualPicked < drive.targetCount) {
      showToast(`Shortlisted ${actualPicked} of ${drive.resumes.length} resumes (only ${actualPicked} met all must-have criteria).`, 'info');
    } else {
      showToast(`Shortlisted top ${actualPicked} / ${drive.resumes.length} qualified resumes!`, 'success');
    }
  }

  function updateActiveFilterTab() {
    document.querySelectorAll('.filter-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.filter === ui.filter);
    });
  }

  async function handleFilesUpload(fileList) {
    const files = Array.from(fileList || []).filter((f) => window.ResumeParser.isSupportedFile(f));
    if (files.length === 0) {
      showToast('No supported resume files found (use PDF, DOCX, TXT, MD, or RTF).', 'warning');
      return;
    }

    const drive = getActiveDrive();
    const progressEl = $('uploadProgress');
    const fillEl = $('progressFill');
    const countEl = $('progressCount');
    const labelEl = $('progressLabel');

    progressEl.classList.remove('hidden');
    let parsedCount = 0;
    let errorCount = 0;
    const firstErrors = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      labelEl.textContent = `Parsing ${file.name}...`;
      countEl.textContent = `${i + 1} / ${files.length}`;
      fillEl.style.width = `${Math.round(((i + 1) / files.length) * 100)}%`;

      try {
        const parsed = await window.ResumeParser.parseResumeFile(file);
        drive.resumes.push({
          id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          fileType: parsed.fileType,
          name: parsed.name,
          email: parsed.email,
          phone: parsed.phone,
          experience: parsed.experience,
          wordCount: parsed.wordCount,
          text: parsed.text,
          status: 'pending',
          notes: '',
          addedAt: Date.now(),
        });
        parsedCount++;
      } catch (err) {
        errorCount++;
        if (firstErrors.length < 2) firstErrors.push(`${file.name}: ${err.message}`);
      }
      // Yield briefly so UI progress stays smooth on 100+ files
      if (i % 4 === 0) await new Promise((res) => setTimeout(res, 0));
    }

    setTimeout(() => progressEl.classList.add('hidden'), 600);
    saveState();
    renderDriveSelect();
    recomputeAndRender();

    if (parsedCount > 0) {
      showToast(`Uploaded & screened ${parsedCount} resume${parsedCount === 1 ? '' : 's'}!`, 'success');
    }
    if (errorCount > 0) {
      showToast(`${errorCount} file(s) skipped — ${firstErrors[0] || 'unreadable format'}`, 'warning');
    }
  }

  function loadSampleResumes() {
    const drive = getActiveDrive();
    const samples = window.SampleData.generateSampleResumes();

    // Avoid duplicating exact sample filenames if user clicks twice
    const existingNames = new Set(drive.resumes.map((r) => r.fileName));
    const toAdd = samples.filter((s) => !existingNames.has(s.fileName));

    if (toAdd.length === 0) {
      showToast('Sample resumes are already loaded in this drive!', 'info');
      return;
    }

    drive.resumes.push(...toAdd);
    saveState();
    renderDriveSelect();
    ui.filter = 'all';
    updateActiveFilterTab();
    recomputeAndRender();
    showToast(`Loaded ${toAdd.length} sample resumes! Click "Auto-Shortlist Top ${drive.targetCount}" to rank them.`, 'success');
  }

  // ==================== Exports ====================
  function csvCell(val) {
    const s = String(val ?? '').replace(/\r?\n/g, ' ');
    if (/[",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function exportToCsv(onlyShortlisted) {
    const rows = onlyShortlisted
      ? evaluatedCache.filter((e) => e.resume.status === 'shortlisted')
      : evaluatedCache;

    if (rows.length === 0) {
      showToast(onlyShortlisted ? 'No shortlisted candidates to export yet!' : 'No resumes to export.', 'warning');
      return;
    }

    const header = [
      'Rank',
      'Name',
      'Email',
      'Phone',
      'Experience (yrs)',
      'Match Score (%)',
      'Qualified',
      'Status',
      'Must-Have Matched',
      'Must-Have Missing',
      'Bonus Matched',
      'Total Keyword Hits',
      'File Name',
      'HR Notes',
    ];

    const lines = [header.map(csvCell).join(',')];
    for (const ev of rows) {
      const r = ev.resume;
      lines.push(
        [
          ev.rank,
          r.name,
          r.email,
          r.phone,
          r.experience ?? '',
          ev.score,
          ev.qualified ? 'Yes' : 'No',
          (r.status || 'pending').toUpperCase(),
          ev.mustResults.filter((m) => m.matched).map((m) => `${m.label} (${m.count})`).join('; '),
          ev.mustResults.filter((m) => !m.matched).map((m) => m.label).join('; '),
          ev.bonusResults.filter((b) => b.matched).map((b) => `${b.label} (${b.count})`).join('; '),
          ev.totalHits,
          r.fileName,
          r.notes || '',
        ]
          .map(csvCell)
          .join(',')
      );
    }

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = getActiveDrive().name.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
    a.href = url;
    a.download = `${safeName}_${onlyShortlisted ? 'shortlisted' : 'all_candidates'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} candidate${rows.length === 1 ? '' : 's'} to CSV!`, 'success');
  }

  function copyShortlistedEmails() {
    const emails = evaluatedCache
      .filter((e) => e.resume.status === 'shortlisted' && e.resume.email)
      .map((e) => e.resume.email);

    if (emails.length === 0) {
      showToast('No shortlisted candidate emails available to copy.', 'warning');
      return;
    }

    const joined = emails.join(', ');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(joined).then(
        () => showToast(`Copied ${emails.length} shortlisted email${emails.length === 1 ? '' : 's'} to clipboard!`, 'success'),
        () => prompt('Copy shortlisted emails:', joined)
      );
    } else {
      prompt('Copy shortlisted emails:', joined);
    }
  }

  // ==================== Theme ====================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem(THEME_KEY, 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem(THEME_KEY, 'dark');
    }
  }

  // ==================== Event Binding ====================
  function bindEvents() {
    // Theme toggle
    $('themeToggleBtn').addEventListener('click', toggleTheme);

    // Export dropdown
    const exportDropdown = $('exportDropdown');
    $('exportMenuBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      exportDropdown.classList.toggle('open');
    });
    document.addEventListener('click', () => exportDropdown.classList.remove('open'));
    $('exportShortlistedCsv').addEventListener('click', () => exportToCsv(true));
    $('exportAllCsv').addEventListener('click', () => exportToCsv(false));
    $('copyEmailsBtn').addEventListener('click', copyShortlistedEmails);
    $('printReportBtn').addEventListener('click', () => window.print());

    // Drive switching & management
    $('driveSelect').addEventListener('change', (e) => {
      state.activeDriveId = e.target.value;
      ui.selectedIds.clear();
      saveState();
      renderRequirementsForm();
      recomputeAndRender();
    });

    $('newDriveBtn').addEventListener('click', () => {
      ui.driveModalMode = 'new';
      $('driveModalTitle').textContent = 'New Hiring Drive';
      $('driveNameInput').value = '';
      $('deleteDriveBtn').classList.add('hidden');
      $('driveModal').classList.remove('hidden');
      setTimeout(() => $('driveNameInput').focus(), 40);
    });

    $('manageDriveBtn').addEventListener('click', () => {
      const drive = getActiveDrive();
      ui.driveModalMode = 'rename';
      $('driveModalTitle').textContent = 'Manage Hiring Drive';
      $('driveNameInput').value = drive.name;
      $('deleteDriveBtn').classList.toggle('hidden', state.drives.length <= 1);
      $('driveModal').classList.remove('hidden');
      setTimeout(() => $('driveNameInput').focus(), 40);
    });

    $('saveDriveBtn').addEventListener('click', () => {
      const name = $('driveNameInput').value.trim();
      if (!name) {
        showToast('Please enter a hiring drive name.', 'warning');
        return;
      }
      if (ui.driveModalMode === 'new') {
        const d = createDefaultDrive(name, 'java');
        state.drives.push(d);
        state.activeDriveId = d.id;
        ui.selectedIds.clear();
        showToast(`Created "${name}" drive!`, 'success');
      } else {
        getActiveDrive().name = name;
        showToast('Drive renamed.', 'success');
      }
      saveState();
      renderDriveSelect();
      renderRequirementsForm();
      recomputeAndRender();
      $('driveModal').classList.add('hidden');
    });

    $('deleteDriveBtn').addEventListener('click', () => {
      if (state.drives.length <= 1) return;
      const drive = getActiveDrive();
      if (!confirm(`Delete hiring drive "${drive.name}" and its ${drive.resumes.length} resumes?`)) return;
      state.drives = state.drives.filter((d) => d.id !== drive.id);
      state.activeDriveId = state.drives[0].id;
      ui.selectedIds.clear();
      saveState();
      renderDriveSelect();
      renderRequirementsForm();
      recomputeAndRender();
      $('driveModal').classList.add('hidden');
      showToast('Drive deleted.', 'info');
    });

    // Role presets
    document.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const preset = window.SampleData.ROLE_PRESETS[key];
        if (!preset) return;
        const drive = getActiveDrive();
        drive.presetKey = key;
        drive.mustHave = [...preset.mustHave];
        drive.bonus = [...preset.bonus];
        drive.targetCount = preset.targetCount;
        drive.minScore = preset.minScore;
        drive.mustWeight = preset.mustWeight;
        saveState();
        renderRequirementsForm();
        recomputeAndRender();
        showToast(`Applied "${preset.label}" requirements!`, 'info');
      });
    });

    // Chip inputs
    const setupChipInput = (boxId, inputId, listId, type) => {
      $(boxId).addEventListener('click', () => $(inputId).focus());
      $(inputId).addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
          const val = e.target.value.trim();
          if (val) {
            e.preventDefault();
            addKeywords(type, val);
            e.target.value = '';
          }
        } else if (e.key === 'Backspace' && e.target.value === '') {
          const drive = getActiveDrive();
          const arr = type === 'must' ? drive.mustHave : drive.bonus;
          if (arr.length > 0) removeKeyword(type, arr.length - 1);
        }
      });
      $(inputId).addEventListener('blur', (e) => {
        const val = e.target.value.trim();
        if (val) {
          addKeywords(type, val);
          e.target.value = '';
        }
      });
      $(listId).addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-idx]');
        if (!btn) return;
        e.stopPropagation();
        removeKeyword(btn.dataset.type, parseInt(btn.dataset.idx, 10));
      });
    };
    setupChipInput('mustHaveBox', 'mustHaveInput', 'mustHaveChips', 'must');
    setupChipInput('bonusBox', 'bonusInput', 'bonusChips', 'bonus');

    // Target count stepper
    $('targetCountInput').addEventListener('input', (e) => {
      const val = Math.max(1, Math.min(500, parseInt(e.target.value, 10) || 1));
      getActiveDrive().targetCount = val;
      saveState();
      recomputeAndRender();
    });
    $('targetDecBtn').addEventListener('click', () => {
      const d = getActiveDrive();
      d.targetCount = Math.max(1, d.targetCount - 1);
      $('targetCountInput').value = d.targetCount;
      saveState();
      recomputeAndRender();
    });
    $('targetIncBtn').addEventListener('click', () => {
      const d = getActiveDrive();
      d.targetCount = Math.min(500, d.targetCount + 1);
      $('targetCountInput').value = d.targetCount;
      saveState();
      recomputeAndRender();
    });

    // Sliders
    $('minScoreInput').addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      getActiveDrive().minScore = val;
      $('minScoreValue').textContent = `${val}%`;
      saveState();
      recomputeAndRender();
    });
    $('mustWeightInput').addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      getActiveDrive().mustWeight = val;
      $('mustWeightValue').textContent = `${val}%`;
      saveState();
      recomputeAndRender();
    });

    // Option toggles
    $('strictModeCheck').addEventListener('change', (e) => {
      getActiveDrive().strictMode = e.target.checked;
      saveState();
      recomputeAndRender();
    });
    $('synonymsCheck').addEventListener('change', (e) => {
      getActiveDrive().useSynonyms = e.target.checked;
      saveState();
      recomputeAndRender();
    });
    $('wholeWordCheck').addEventListener('change', (e) => {
      getActiveDrive().wholeWord = e.target.checked;
      saveState();
      recomputeAndRender();
    });

    // Upload zone
    const dropzone = $('dropzone');
    const fileInput = $('fileInput');
    const folderInput = $('folderInput');

    $('uploadFilesBtn').addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
    $('uploadFolderBtn').addEventListener('click', (e) => { e.stopPropagation(); folderInput.click(); });
    $('pasteTextBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      $('pasteNameInput').value = '';
      $('pasteResumeInput').value = '';
      $('pasteModal').classList.remove('hidden');
      setTimeout(() => $('pasteResumeInput').focus(), 40);
    });
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach((evName) => {
      dropzone.addEventListener(evName, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evName) => {
      dropzone.addEventListener(evName, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files) {
        handleFilesUpload(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener('change', (e) => {
      handleFilesUpload(e.target.files);
      fileInput.value = '';
    });
    folderInput.addEventListener('change', (e) => {
      handleFilesUpload(e.target.files);
      folderInput.value = '';
    });

    // Paste modal save
    $('savePastedBtn').addEventListener('click', () => {
      const text = window.ResumeParser.cleanExtractedText($('pasteResumeInput').value);
      if (text.length < 15) {
        showToast('Please paste valid resume text (at least a few words).', 'warning');
        return;
      }
      const customName = $('pasteNameInput').value.trim();
      const meta = window.ResumeParser.extractMetadata(text, customName || 'Pasted_Resume.txt');
      getActiveDrive().resumes.push({
        id: `paste_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: `${(customName || meta.name).replace(/\s+/g, '_')}.txt`,
        fileType: 'TXT',
        name: customName || meta.name,
        email: meta.email,
        phone: meta.phone,
        experience: meta.experience,
        wordCount: meta.wordCount,
        text,
        status: 'pending',
        notes: '',
        addedAt: Date.now(),
      });
      saveState();
      renderDriveSelect();
      recomputeAndRender();
      $('pasteModal').classList.add('hidden');
      showToast(`Added & screened ${customName || meta.name}!`, 'success');
    });

    // Sample buttons & empty upload button
    $('loadSampleBtn').addEventListener('click', loadSampleResumes);
    $('emptySampleBtn').addEventListener('click', loadSampleResumes);
    $('emptyUploadBtn').addEventListener('click', () => fileInput.click());

    // Filter tabs
    document.querySelectorAll('.filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        ui.filter = tab.dataset.filter;
        updateActiveFilterTab();
        recomputeAndRender();
      });
    });

    // Search & sort
    $('searchInput').addEventListener('input', (e) => {
      ui.search = e.target.value;
      $('clearSearchBtn').classList.toggle('hidden', !ui.search);
      recomputeAndRender();
    });
    $('clearSearchBtn').addEventListener('click', () => {
      ui.search = '';
      $('searchInput').value = '';
      $('clearSearchBtn').classList.add('hidden');
      recomputeAndRender();
    });
    $('sortSelect').addEventListener('change', (e) => {
      ui.sort = e.target.value;
      recomputeAndRender();
    });

    // Auto-Shortlist & Clear All
    $('autoShortlistBtn').addEventListener('click', autoShortlistTopN);
    $('clearAllBtn').addEventListener('click', () => {
      const drive = getActiveDrive();
      if (drive.resumes.length === 0) return;
      if (!confirm(`Remove all ${drive.resumes.length} resumes from "${drive.name}"?`)) return;
      drive.resumes = [];
      ui.selectedIds.clear();
      ui.filter = 'all';
      updateActiveFilterTab();
      saveState();
      renderDriveSelect();
      recomputeAndRender();
      showToast('Cleared all resumes from this drive.', 'info');
    });

    // Bulk selection
    $('selectAllCheckbox').addEventListener('change', (e) => {
      if (e.target.checked) {
        visibleCache.forEach((ev) => ui.selectedIds.add(ev.resume.id));
      } else {
        visibleCache.forEach((ev) => ui.selectedIds.delete(ev.resume.id));
      }
      renderTable();
      renderBulkBar();
    });

    $('bulkCancelBtn').addEventListener('click', () => {
      ui.selectedIds.clear();
      renderTable();
      renderBulkBar();
    });

    document.querySelectorAll('[data-bulk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.bulk;
        const drive = getActiveDrive();
        const count = ui.selectedIds.size;
        if (!count) return;

        if (action === 'delete') {
          if (!confirm(`Delete ${count} selected resume${count === 1 ? '' : 's'}?`)) return;
          drive.resumes = drive.resumes.filter((r) => !ui.selectedIds.has(r.id));
          showToast(`Deleted ${count} resume(s).`, 'info');
        } else {
          for (const r of drive.resumes) {
            if (ui.selectedIds.has(r.id)) r.status = action;
          }
          showToast(`Updated ${count} candidate(s) to ${action}.`, 'success');
        }
        ui.selectedIds.clear();
        saveState();
        renderDriveSelect();
        recomputeAndRender();
      });
    });

    // Table interactions (delegated)
    $('candidateTableBody').addEventListener('click', (e) => {
      const check = e.target.closest('.row-check');
      if (check) {
        if (check.checked) ui.selectedIds.add(check.dataset.id);
        else ui.selectedIds.delete(check.dataset.id);
        renderBulkBar();
        const visibleIds = visibleCache.map((ev) => ev.resume.id);
        $('selectAllCheckbox').checked = visibleIds.length > 0 && visibleIds.every((id) => ui.selectedIds.has(id));
        return;
      }

      const stBtn = e.target.closest('button[data-action="status"]');
      if (stBtn) {
        e.stopPropagation();
        setCandidateStatus(stBtn.dataset.id, stBtn.dataset.status);
        return;
      }

      if (e.target.closest('[data-stop]')) return;

      const row = e.target.closest('tr[data-id]');
      if (row) openDrawer(row.dataset.id);
    });

    // Drawer controls
    $('drawerBackdrop').addEventListener('click', closeDrawer);
    $('closeDrawerBtn').addEventListener('click', closeDrawer);
    $('prevCandidateBtn').addEventListener('click', () => navigateCandidate(-1));
    $('nextCandidateBtn').addEventListener('click', () => navigateCandidate(1));

    document.querySelectorAll('.dec-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!ui.activeCandidateId) return;
        setCandidateStatus(ui.activeCandidateId, btn.dataset.status);
      });
    });

    $('drawerKeywordChips').addEventListener('click', (e) => {
      const chip = e.target.closest('.jump-chip[data-kw]');
      if (!chip) return;
      const kw = chip.dataset.kw;
      ui.activeKeywordFilter = kw === '__reset__' ? null : (ui.activeKeywordFilter === kw ? null : kw);
      ui.activeMatchIdx = -1;
      const ev = evaluatedCache.find((x) => x.resume.id === ui.activeCandidateId);
      if (ev) {
        renderDrawer(ev);
        setTimeout(() => {
          const marks = $('resumeContent').querySelectorAll('mark.hl');
          if (marks.length) jumpToMatch(0);
        }, 30);
      }
    });

    $('prevMatchBtn').addEventListener('click', () => jumpToMatch(ui.activeMatchIdx - 1));
    $('nextMatchBtn').addEventListener('click', () => jumpToMatch(ui.activeMatchIdx + 1));

    ['highlightMustCheck', 'highlightBonusCheck', 'snippetsOnlyCheck'].forEach((id) => {
      $(id).addEventListener('change', () => {
        ui.highlightMust = $('highlightMustCheck').checked;
        ui.highlightBonus = $('highlightBonusCheck').checked;
        ui.snippetsOnly = $('snippetsOnlyCheck').checked;
        ui.activeMatchIdx = -1;
        const ev = evaluatedCache.find((x) => x.resume.id === ui.activeCandidateId);
        if (ev) {
          $('resumeContent').innerHTML = buildHighlightedHtml(ev.resume.text, getActiveDrive());
          updateMatchCounter();
        }
      });
    });

    // HR Notes auto-save
    let noteTimer = null;
    $('hrNotesInput').addEventListener('input', (e) => {
      if (!ui.activeCandidateId) return;
      const r = getActiveDrive().resumes.find((x) => x.id === ui.activeCandidateId);
      if (!r) return;
      r.notes = e.target.value;
      $('notesSavedLabel').textContent = 'Saving...';
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        saveState();
        $('notesSavedLabel').textContent = 'Saved ✓';
      }, 280);
    });

    // Synonyms modal
    $('synonymsBtn').addEventListener('click', () => {
      const lines = Object.entries(state.synonyms)
        .map(([k, arr]) => `${k}: ${arr.join(', ')}`)
        .join('\n');
      $('synonymsEditor').value = lines;
      $('synonymsModal').classList.remove('hidden');
    });

    $('resetSynonymsBtn').addEventListener('click', () => {
      state.synonyms = cloneSynonyms(window.SampleData.DEFAULT_SYNONYMS);
      const lines = Object.entries(state.synonyms)
        .map(([k, arr]) => `${k}: ${arr.join(', ')}`)
        .join('\n');
      $('synonymsEditor').value = lines;
      showToast('Synonyms reset to defaults.', 'info');
    });

    $('saveSynonymsBtn').addEventListener('click', () => {
      const lines = $('synonymsEditor').value.split('\n');
      const next = {};
      for (const line of lines) {
        const idx = line.indexOf(':');
        if (idx === -1) continue;
        const key = line.slice(0, idx).trim().toLowerCase();
        const vals = line
          .slice(idx + 1)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (key && vals.length) next[key] = vals;
      }
      state.synonyms = next;
      saveState();
      recomputeAndRender();
      $('synonymsModal').classList.add('hidden');
      showToast('Smart synonyms saved & resumes re-scored!', 'success');
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (!$('pasteModal').classList.contains('hidden')) $('pasteModal').classList.add('hidden');
        else if (!$('driveModal').classList.contains('hidden')) $('driveModal').classList.add('hidden');
        else if (!$('synonymsModal').classList.contains('hidden')) $('synonymsModal').classList.add('hidden');
        else if (ui.activeCandidateId) closeDrawer();
        return;
      }

      if (!typing && ui.activeCandidateId) {
        if (e.key === 'ArrowRight') navigateCandidate(1);
        else if (e.key === 'ArrowLeft') navigateCandidate(-1);
        else if (e.key === 'Enter') jumpToMatch(ui.activeMatchIdx + 1);
      }
    });
  }

  // ==================== Init ====================
  function init() {
    initTheme();
    renderDriveSelect();
    renderRequirementsForm();
    recomputeAndRender();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
