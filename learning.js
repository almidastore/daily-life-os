/* LOWKEY v5 — Learning Arc (Pusat Belajar)
   Kunci storage 'lowkey-learning-v4' tetap sama agar data lama terbaca. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const KEY = 'lowkey-learning-v4';
  const LISTS = ['topics', 'cards', 'notes', 'sessions', 'reviews', 'exams', 'reflections'];
  const fresh = () => ({ topics: [], cards: [], notes: [], sessions: [], reviews: [], exams: [], reflections: [], xp: 0, timer: null });
  const notify = m => (window.lowkeyNotify ? window.lowkeyNotify(m) : alert(m));

  function valid(x) {
    return !!x && LISTS.every(k => Array.isArray(x[k]) && x[k].every(v => v && typeof v === 'object'))
      && Number.isFinite(x.xp) && x.xp >= 0;
  }

  let state = fresh();
  try {
    const x = JSON.parse(localStorage.getItem(KEY));
    if (valid(x)) { state = x; state.timer ??= null; }
  } catch {}

  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { notify('Penyimpanan penuh. Unduh backup sebelum melanjutkan.'); return false; }
  };

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
  const dayStr = t => new Date(t).toLocaleDateString('en-CA');
  const titleOf = id => state.topics.find(t => t.id === id)?.title || 'Umum';
  const dueCards = () => state.cards.filter(c => c.due <= Date.now()).sort((a, b) => a.due - b.due);
  const mastery = n => '●'.repeat(n) + '○'.repeat(5 - n);
  const clean = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

  let current = null;
  let exam = null;

  const el = (tag, txt = '', cls = '') => {
    const n = document.createElement(tag);
    n.textContent = txt;
    if (cls) n.className = cls;
    return n;
  };
  function btn(txt, fn, cls = 'sm') {
    const b = el('button', txt, cls);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function entry(parent, heading, body, actions = []) {
    const n = el('div', '', 'entry');
    n.append(el('strong', heading), el('p', body), ...actions);
    parent.append(n);
  }
  function empty(parent, msg) {
    parent.append(el('p', msg, 'muted lk-empty'));
  }
  function remove(arr, id) {
    if (!confirm('Hapus item ini?')) return;
    state[arr] = state[arr].filter(x => x.id !== id);
    persist();
    render();
  }

  /* ---------- Render ---------- */
  function render() {
    const today = dayStr(Date.now());
    const due = dueCards();

    $('lkDue').textContent = due.length;
    $('lkMinutes').textContent = state.sessions.filter(s => dayStr(s.at) === today).reduce((a, s) => a + s.minutes, 0);
    $('lkXP').textContent = state.xp;

    const score = t => Number(t.priority) * 10
      + (t.deadline ? Math.max(0, 20 - Math.ceil((new Date(t.deadline + 'T23:59:59') - Date.now()) / 86400000)) : 0)
      + (5 - t.mastery) * 2;
    const sorted = [...state.topics].sort((a, b) => score(b) - score(a));

    $('lkNext').textContent = due.length
      ? `Quest berikutnya: review ${due.length} kartu.`
      : sorted.length
        ? `Quest berikutnya: ${sorted[0].title}`
        : 'Mulai dengan menambahkan materi di bawah.';

    // Daftar materi
    const list = $('lkTopics');
    list.replaceChildren();
    if (!sorted.length) empty(list, 'Belum ada materi. Tambahkan satu untuk memulai skill tree.');
    for (const t of sorted) {
      entry(list, t.title,
        `${t.goal}\nPrioritas ${t.priority}/3 • Mastery ${mastery(t.mastery)}${t.deadline ? ' • Deadline ' + t.deadline : ''}`,
        [
          btn('Mastery +', () => { t.mastery = Math.min(5, t.mastery + 1); persist(); render(); }),
          btn('Mastery −', () => { t.mastery = Math.max(1, t.mastery - 1); persist(); render(); }),
          btn('Hapus', () => {
            if (state.cards.some(c => c.topic === t.id) || state.notes.some(n => n.topic === t.id)) {
              notify('Hapus kartu dan catatan terkait terlebih dahulu.');
              return;
            }
            remove('topics', t.id);
          }),
        ]);
    }

    // Isi dropdown materi
    for (const s of document.querySelectorAll('.lkTopicSelect, #lkFocusTopic')) {
      const old = s.value;
      s.replaceChildren();
      if (s.id === 'lkFocusTopic') s.append(new Option('Umum', ''));
      for (const t of state.topics) s.append(new Option(t.title, t.id));
      if ([...s.options].some(o => o.value === old)) s.value = old;
    }

    // Flashcard aktif
    current = due[0] || null;
    $('lkQuestion').textContent = current
      ? current.question
      : (state.cards.length ? 'Tidak ada kartu jatuh tempo. Kerja bagus!' : 'Belum ada flashcard. Tambahkan di bawah.');
    $('lkReveal').disabled = !current;
    $('lkAnswer').hidden = true;
    $('lkRatings').hidden = true;

    // Daftar kartu
    const cards = $('lkCards');
    cards.replaceChildren();
    if (state.cards.length) {
      for (const c of state.cards) {
        entry(cards, titleOf(c.topic) + ' • ' + c.question,
          'Review: ' + new Date(c.due).toLocaleString('id-ID'),
          [btn('Hapus', () => remove('cards', c.id))]);
      }
    }

    // Catatan
    const notes = $('lkNotes');
    notes.replaceChildren();
    if (!state.notes.length) empty(notes, 'Belum ada catatan. Tulis penjelasan dengan bahasa sendiri.');
    for (const n of [...state.notes].reverse()) {
      entry(notes, n.kind + ' • ' + titleOf(n.topic), n.body, [btn('Hapus', () => remove('notes', n.id))]);
    }

    // Statistik 7 hari
    const since = Date.now() - 7 * 86400000;
    const ss = state.sessions.filter(s => s.at >= since);
    const rr = state.reviews.filter(s => s.at >= since);
    const ee = state.exams.filter(e => e.at >= since);
    $('lkStats').textContent = `7 hari terakhir: ${ss.reduce((a, s) => a + s.minutes, 0)} menit fokus • ${rr.length} review • ${ee.length} ujian. Mastery adalah penilaian mandiri.`;

    // Refleksi
    const refs = $('lkReflections');
    refs.replaceChildren();
    if (!state.reflections.length) empty(refs, 'Belum ada refleksi.');
    for (const r of [...state.reflections].reverse()) {
      entry(refs, new Date(r.at).toLocaleDateString('id-ID'), r.body, [btn('Hapus', () => remove('reflections', r.id))]);
    }
  }

  /* ---------- Form ---------- */
  function form(id, fn) {
    $(id).onsubmit = e => {
      e.preventDefault();
      fn(clean(Object.fromEntries(new FormData(e.target))));
      e.target.reset();
      persist();
      render();
    };
  }
  form('lkTopic', x => state.topics.push({ ...x, id: uid(), mastery: 1, priority: Number(x.priority) }));
  form('lkCardForm', x => state.cards.push({ ...x, id: uid(), due: Date.now(), interval: 0 }));
  form('lkNoteForm', x => state.notes.push({ ...x, id: uid(), at: Date.now() }));
  form('lkWeekly', x => state.reflections.push({ ...x, id: uid(), at: Date.now() }));

  /* ---------- Active recall ---------- */
  $('lkReveal').onclick = () => {
    if (!current) return;
    $('lkAnswer').textContent = current.answer;
    $('lkAnswer').hidden = false;
    $('lkRatings').hidden = false;
    $('lkReveal').disabled = true;
  };

  document.querySelectorAll('[data-grade]').forEach(b => b.onclick = () => {
    if (!current || $('lkAnswer').hidden) return;
    const g = Number(b.dataset.grade);
    const i = current.interval || 0;
    current.interval = [10 / 1440, Math.max(1, i * 1.2), Math.max(3, i * 2), Math.max(7, i * 3)][g];
    current.due = Date.now() + current.interval * 86400000;
    state.reviews.push({ at: Date.now(), grade: g, card: current.id });
    state.xp += g === 0 ? 0 : 2;
    persist();
    render();
  });

  /* ---------- Focus timer ---------- */
  function tick() {
    const t = state.timer;
    const seconds = t ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : Number($('lkDuration').value) * 60;

    if (t && seconds === 0) {
      state.sessions.push({ at: t.end, minutes: t.minutes, topic: t.topic });
      state.xp += Math.floor(t.minutes / 5);
      state.timer = null;
      persist();
      $('lkFocusStatus').textContent = 'Sesi selesai. Istirahat dan lakukan recall.';
      notify('Sesi fokus selesai');
      render();
      $('lkClock').textContent = '00:00';
      $('lkStart').disabled = false;
      return;
    }

    $('lkClock').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    $('lkStart').disabled = !!t;
  }

  $('lkStart').onclick = () => {
    if (state.timer) return;
    const minutes = Number($('lkDuration').value);
    state.timer = { minutes, topic: $('lkFocusTopic').value, end: Date.now() + minutes * 60000 };
    persist();
    $('lkFocusStatus').textContent = 'Fokus pada satu target.';
    tick();
  };

  $('lkReset').onclick = () => {
    if (state.timer && !confirm('Batalkan sesi tanpa XP?')) return;
    state.timer = null;
    persist();
    tick();
  };
  $('lkDuration').onchange = tick;
  setInterval(tick, 1000);

  /* ---------- Boss battle (ujian mandiri) ---------- */
  function examRender() {
    const p = $('lkExam');
    p.replaceChildren();
    if (!exam) return;

    if (exam.index >= exam.cards.length) {
      p.append(el('strong', `Hasil: ${exam.correct}/${exam.cards.length}`));
      state.exams.push({ at: Date.now(), correct: exam.correct, total: exam.cards.length });
      persist();
      exam = null;
      render();
      return;
    }

    const c = exam.cards[exam.index];
    p.append(el('p', `${exam.index + 1}/${exam.cards.length} • ${c.question}`));
    const a = el('textarea');
    a.placeholder = 'Tulis jawabanmu';
    p.append(a, btn('Periksa', () => {
      if (!a.value.trim()) return;
      const response = a.value;
      p.replaceChildren(
        el('p', 'Jawabanmu: ' + response),
        el('p', 'Kunci: ' + c.answer),
        btn('Benar', () => { exam.correct++; exam.index++; examRender(); }, 'sm primary'),
        btn('Salah', () => { exam.index++; examRender(); }, 'sm'),
      );
    }, 'sm primary'));
  }

  $('lkExamStart').onclick = () => {
    if (!state.cards.length) { notify('Tambahkan flashcard dahulu.'); return; }
    if (exam && !confirm('Mulai ulang ujian?')) return;
    exam = { cards: state.cards.map(c => ({ ...c })), index: 0, correct: 0 };
    examRender();
  };

  /* ---------- Backup ---------- */
  window.lowkeyLearning = {
    backup: () => JSON.parse(JSON.stringify(state)),
    valid,
    restore: x => {
      if (valid(x)) {
        state = x;
        state.timer ??= null;
        persist();
        render();
        tick();
      }
    },
  };

  render();
  tick();
})();
