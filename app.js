'use strict';
/* LOWKEY v5 — logika utama: jadwal, quest, timer reward, mood, pengaturan, backup.
   Kunci localStorage dan format backup JSON sama dengan v4 agar data lama tetap terbaca. */

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.forEach(k => n.append(k));
  return n;
};
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MOODS = [['😄', 'Senang'], ['🙂', 'Baik'], ['😐', 'Biasa'], ['😔', 'Sedih'], ['😫', 'Lelah']];
const QUOTES = [
  ['継続は力なり', 'Ketekunan adalah kekuatan.'],
  ['今日も一歩ずつ', 'Hari ini, selangkah demi selangkah.'],
  ['無理しないで', 'Jangan terlalu memaksakan diri.'],
  ['小さな一歩も前進', 'Langkah kecil juga kemajuan.'],
  ['夢に向かって', 'Melangkah menuju impian.'],
  ['自分を信じて', 'Percayalah pada dirimu.'],
  ['休むことも大切', 'Istirahat juga penting.'],
];
const HIJRI_MONTHS = ['Muharam', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'];
const ICONS = { Kuliah: '📘', Tugas: '📝', "Muthola'ah": '📖', Mengajar: '🎓', Toko: '🛒', Bisnis: '📈', Istirahat: '🌙', Fleksibel: '✦' };
const ART_BY_TYPE = { Kuliah: 'kuliah', Tugas: 'tugas', "Muthola'ah": 'muthola', Mengajar: 'mengajar', Toko: 'toko', Bisnis: 'bisnis' };
const KEYS = {
  schedule: 'lu-schedule-v1', done: 'lu-done-v1', light: 'lu-light',
  moods: 'lowkey-moods', avatar: 'lowkey-avatar', sound: 'lowkey-sound', sakura: 'lowkey-sakura',
};

/* ---------- Data default jadwal ---------- */
const base = [
  [['07.30–09.30', "Muthola'ah", "Muthola'ah"], ['10.20–12.00', 'Bahasa Arab', 'Kuliah'], ['13.00–15.00', 'Tugas kuliah', 'Tugas'], ['20.00–21.00', 'Mengajar', 'Mengajar']],
  [['08.40–10.20', 'Teosofi', 'Kuliah'], ['10.20–12.00', 'Teori Belajar dan Psikologi Perkembangan', 'Kuliah'], ['13.00–14.40', 'Penulisan Karya Ilmiah', 'Kuliah'], ['15.00–17.00', "Muthola'ah", "Muthola'ah"], ['20.00–21.00', 'Mengajar', 'Mengajar']],
  [['07.00–08.40', 'Bahasa Indonesia', 'Kuliah'], ['10.20–12.00', 'Filsafat Pendidikan', 'Kuliah'], ['12.30–14.30', "Muthola'ah", "Muthola'ah"], ['14.40–16.20', 'Pancasila', 'Kuliah'], ['20.00–21.00', 'Mengajar', 'Mengajar']],
  [['08.40–10.20', 'Studi Fiqih', 'Kuliah'], ['10.20–12.00', 'Sejarah Peradaban Islam', 'Kuliah'], ['13.00–15.00', 'Tugas kuliah', 'Tugas'], ['16.00–17.00', 'Tugas kuliah', 'Tugas'], ['20.15–21.00', 'Tugas prioritas', 'Tugas']],
  [['08.40–10.20', 'Agama Islam', 'Kuliah'], ['10.30–11.30', 'Tugas kuliah', 'Tugas'], ['13.00–15.00', 'Tugas kuliah', 'Tugas'], ['20.15–21.00', 'Belajar bisnis', 'Bisnis']],
  [['08.00–10.00', 'Tugas kuliah', 'Tugas'], ['13.00–15.00', "Muthola'ah", "Muthola'ah"], ['16.00–17.00', 'Mengajar (asumsi)', 'Mengajar'], ['20.15–21.00', 'Praktik ilmu bisnis', 'Bisnis']],
  [['08.00–10.00', "Muthola'ah", "Muthola'ah"], ['10.00–12.00', 'Tugas kuliah (opsional)', 'Tugas'], ['13.00–14.00', 'Evaluasi (opsional)', 'Tugas'], ['20.00–21.00', 'Mengajar (malam Senin)', 'Mengajar']],
];

function defaultSchedule() {
  return base.map((arr, i) => {
    const rows = [
      ['Subuh', 'Ibadah dan kebutuhan pribadi', 'Fleksibel'],
      ['07.00–20.00', 'Siaga toko online', 'Toko'],
      ...arr,
      ['Fleksibel', 'Bantu orang tua / pekerjaan rumah', 'Fleksibel'],
      [[0, 1, 2, 6].includes(i) ? '21.00–21.15' : '20.00–20.15', 'Rekapan toko', 'Toko'],
    ];
    if (i === 4) rows.push(['21.00–22.00', 'Self reward mingguan (anime / ML)', 'Istirahat']);
    rows.push([[0, 1, 2, 6].includes(i) ? '22.30' : '22.00', 'Persiapan tidur / tidur', 'Istirahat']);
    return rows.map((a, j) => ({ id: i + '-' + j, time: a[0], name: a[1], type: a[2] }));
  });
}

/* ---------- Penyimpanan ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch { toast('Penyimpanan penuh. Unduh backup dulu.'); return false; }
};

let schedule = load(KEYS.schedule, null);
if (!Array.isArray(schedule) || schedule.length !== 7) schedule = defaultSchedule();
let done = load(KEYS.done, {});
let moods = load(KEYS.moods, {});
let avatar = load(KEYS.avatar, '');
let audioEnabled = !!load(KEYS.sound, false);
let selectedMood = '';

/* ---------- Tanggal ---------- */
const startOfWeek = d => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
const todayIndex = () => (new Date().getDay() + 6) % 7;
let weekStart = startOfWeek(new Date());
let day = todayIndex();

const dateFor = i => { const d = new Date(weekStart); d.setDate(d.getDate() + i); return d; };
const keyOf = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
const dayKey = (i = day) => keyOf(dateFor(i));
const todayKey = () => keyOf(new Date());
const fmtLong = d => d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = d => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

function formatHijri(d) {
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' })
        .formatToParts(d).map(x => [x.type, x.value])
    );
    return `${p.day} ${HIJRI_MONTHS[Number(p.month) - 1]} ${p.year} H`;
  } catch { return ''; }
}

/* ---------- Notifikasi (toast) ---------- */
let toastTimer;
function toast(msg, action) {
  const t = $('toast');
  t.replaceChildren(el('span', { textContent: msg }));
  if (action) {
    t.append(el('button', {
      type: 'button',
      textContent: action.label,
      onclick: () => { action.run(); t.hidden = true; },
    }));
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 6000 : 2800);
}
window.lowkeyNotify = msg => toast(msg);

/* ---------- Suara ---------- */
const points = t => (t === 'Istirahat' ? 5 : 10);
function chime() {
  if (!audioEnabled) return;
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    [440, 660, 880].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(c.destination);
      const t = c.currentTime + i * .09;
      g.gain.setValueAtTime(.05, t);
      g.gain.exponentialRampToValueAtTime(.001, t + .2);
      o.start(t); o.stop(t + .21);
    });
    setTimeout(() => c.close(), 600);
  } catch {}
}

/* ---------- Render: header & hari ---------- */
function artFor(q) {
  if (q.type === 'Fleksibel') return /ibadah|shalat|dzikir/i.test(q.name) ? 'ibadah' : 'rumah';
  if (q.type === 'Istirahat') return /reward|anime/i.test(q.name) ? 'anime' : /mobile|ml/i.test(q.name) ? 'ml' : 'tidur';
  return ART_BY_TYPE[q.type] || 'rumah';
}

function renderHeader() {
  const d = dateFor(day);
  const [jp, id] = QUOTES[day];
  $('jpquote').textContent = jp;
  $('translation').textContent = id;
  $('date').textContent = fmtLong(d);
  $('hijri').textContent = formatHijri(d);
  $('daytitle').textContent = DAYS[day] + ' • クエスト';
  $('daydate').textContent = fmtLong(d);
  $('weeklabel').textContent = `Pekan ${fmtShort(dateFor(0))} – ${fmtShort(dateFor(6))}`;
}

function renderDayTabs() {
  const wrap = $('days');
  wrap.replaceChildren();
  DAYS.forEach((name, i) => {
    const d = dateFor(i);
    const b = el('button', {
      type: 'button',
      className: 'day-tab' + (i === day ? ' active' : ''),
      title: `${name}, ${fmtLong(d)}`,
      onclick: () => selectDay(i),
    });
    b.setAttribute('aria-pressed', i === day);
    if (dayKey(i) === todayKey()) b.setAttribute('aria-current', 'date');
    b.append(
      el('span', { className: 'dt-name', textContent: DAY_SHORT[i] }),
      el('span', { className: 'dt-num', textContent: String(d.getDate()) }),
    );
    wrap.append(b);
  });
  // Geser hanya container tab secara horizontal; halaman tidak ikut bergulir.
  const active = wrap.querySelector('.active');
  if (active) wrap.scrollLeft = active.offsetLeft - wrap.clientWidth / 2 + active.clientWidth / 2;
}

/* ---------- Render: quest ---------- */
function renderQuests() {
  const ul = $('quests');
  const list = schedule[day];
  const k = dayKey();
  const rec = done[k] || {};
  ul.replaceChildren();

  if (!list.length) {
    ul.append(el('li', { className: 'empty', textContent: 'Belum ada quest untuk hari ini. Tambahkan kegiatan di bawah.' }));
    return;
  }

  list.forEach((q, i) => {
    const checked = !!rec[q.id];
    const cb = el('input', { type: 'checkbox', checked });
    cb.onchange = () => {
      const r = (done[k] ??= {});
      if (cb.checked) { r[q.id] = points(q.type); chime(); }
      else delete r[q.id];
      save(KEYS.done, done);
      render();
      $('quests').querySelectorAll('.quest input')[i]?.focus();
    };

    const info = el('span', { className: 'quest-info' },
      el('span', { className: 'quest-time', textContent: q.time }),
      el('span', { className: 'quest-name', textContent: `${ICONS[q.type] || '✦'} ${q.name}` }),
      el('span', { className: 'quest-type', textContent: q.type }),
    );
    const xp = el('span', { className: 'quest-xp', textContent: `+${points(q.type)} XP` });
    const label = el('label', { className: 'quest-main' }, cb, info, xp);

    const edit = el('button', { type: 'button', className: 'icon-btn', textContent: '✎', title: 'Edit quest' });
    edit.setAttribute('aria-label', 'Edit ' + q.name);
    edit.onclick = () => openEdit(q);

    const li = el('li', { className: 'quest' + (checked ? ' done' : '') });
    li.style.setProperty('--art', `url("assets/${artFor(q)}.webp")`);
    li.append(label, edit);
    ul.append(li);
  });
}

/* ---------- Render: progres & statistik ---------- */
function renderProgress() {
  const list = schedule[day];
  const rec = done[dayKey()] || {};
  const c = list.filter(q => rec[q.id]).length;
  const pct = list.length ? Math.round(c / list.length * 100) : 0;
  const total = Object.values(done).reduce((s, r) => s + Object.values(r || {}).reduce((a, b) => a + b, 0), 0);

  $('percent').textContent = pct + '%';
  $('progress').style.width = pct + '%';
  $('progressbar').setAttribute('aria-valuenow', String(pct));
  $('count').textContent = `${c} dari ${list.length} quest selesai`;
  $('level').textContent = String(1 + Math.floor(total / 100));
  $('totalxp').textContent = total + ' XP total';
  $('levelbar').style.width = (total % 100) + '%';
  $('allcount').textContent = list.length;
  $('finished').textContent = c;
  $('leftcount').textContent = list.length - c;
}

function renderHistory() {
  const h = $('history');
  h.replaceChildren();
  DAYS.forEach((_, i) => {
    const list = schedule[i];
    const rec = done[dayKey(i)] || {};
    const c = list.filter(q => rec[q.id]).length;
    const fill = el('div');
    fill.style.width = (list.length ? c / list.length * 100 : 0) + '%';
    const bar = el('div', { className: 'bar' }, fill);
    h.append(el('div', { className: 'hist-row' },
      el('span', { className: 'hist-name', textContent: DAY_SHORT[i] }),
      bar,
      el('small', { textContent: `${c}/${list.length}` }),
    ));
  });
}

function render() {
  renderHeader();
  renderDayTabs();
  renderQuests();
  renderProgress();
  renderHistory();
}

/* ---------- Navigasi hari & minggu ---------- */
function selectDay(i) {
  day = i;
  render();
  loadMoodForm();
}
function shiftWeek(n) {
  weekStart.setDate(weekStart.getDate() + n);
  render();
  loadMoodForm();
}
$('prevweek').onclick = () => shiftWeek(-7);
$('nextweek').onclick = () => shiftWeek(7);
$('today').onclick = () => {
  weekStart = startOfWeek(new Date());
  day = todayIndex();
  render();
  loadMoodForm();
};

/* ---------- Edit & hapus quest ---------- */
let editId = null;
function openEdit(q) {
  editId = q?.id ?? null;
  $('ename').value = q?.name ?? '';
  $('etime').value = q?.time ?? '';
  $('etype').value = q?.type ?? 'Fleksibel';
  $('editortitle').textContent = q ? 'Edit quest' : 'Quest baru';
  $('remove').hidden = !q;
  $('editor').showModal();
}
$('add').onclick = () => openEdit(null);
$('cancel').onclick = () => $('editor').close();

$('editform').onsubmit = e => {
  e.preventDefault();
  const name = $('ename').value.trim();
  const time = $('etime').value.trim();
  if (!name || !time) return;
  const q = { id: editId ?? Date.now().toString(), name, time, type: $('etype').value };
  if (editId) schedule[day] = schedule[day].map(x => (x.id === editId ? q : x));
  else schedule[day].push(q);
  save(KEYS.schedule, schedule);
  $('editor').close();
  render();
};

$('remove').onclick = () => {
  const list = schedule[day];
  const pos = list.findIndex(x => x.id === editId);
  $('editor').close();
  if (pos < 0) return;
  const [q] = list.splice(pos, 1);
  const d = day;
  save(KEYS.schedule, schedule);
  render();
  toast(`“${q.name}” dihapus`, {
    label: 'Urungkan',
    run() {
      schedule[d].splice(pos, 0, q);
      save(KEYS.schedule, schedule);
      render();
    },
  });
};

/* ---------- Mood & jurnal ---------- */
function buildMoodButtons() {
  const wrap = $('moods');
  wrap.replaceChildren();
  MOODS.forEach(([emoji, label]) => {
    const icon = el('span', { className: 'mood-emoji', textContent: emoji });
    icon.setAttribute('aria-hidden', 'true');
    const b = el('button', { type: 'button', className: 'mood' }, icon, el('small', { textContent: label }));
    b.dataset.mood = emoji;
    b.setAttribute('aria-label', label);
    b.onclick = () => { selectedMood = emoji; markMood(); };
    wrap.append(b);
  });
}
function markMood() {
  document.querySelectorAll('[data-mood]').forEach(b => {
    const on = b.dataset.mood === selectedMood;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function loadMoodForm() {
  const m = moods[dayKey()] || {};
  selectedMood = m.mood || '';
  $('journal').value = m.text || '';
  markMood();
  $('moodstatus').textContent = '';
}
$('savemood').onclick = () => {
  moods[dayKey()] = { mood: selectedMood, text: $('journal').value };
  if (save(KEYS.moods, moods)) $('moodstatus').textContent = 'Tersimpan.';
};

/* ---------- Timer reward ---------- */
const RW = { duration: 3600, remaining: 3600, end: 0 };
const fmtTime = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

function rwTick() {
  if (RW.end) {
    RW.remaining = Math.max(0, Math.ceil((RW.end - Date.now()) / 1000));
    if (!RW.remaining) {
      RW.end = 0;
      chime();
      $('rewardtext').textContent = 'Waktu reward selesai. Saatnya kembali atau bersiap tidur.';
      toast('Waktu reward selesai');
    }
  }
  $('timer').textContent = fmtTime(RW.remaining);
  $('start').textContent = RW.end ? 'Jeda' : (RW.remaining > 0 && RW.remaining < RW.duration ? 'Lanjut' : 'Mulai');
}

$('start').onclick = () => {
  if (RW.end) {
    rwTick();
    RW.end = 0;
  } else {
    if (!RW.remaining) RW.remaining = RW.duration;
    RW.end = Date.now() + RW.remaining * 1000;
  }
  rwTick();
};
$('reset').onclick = () => { RW.end = 0; RW.remaining = RW.duration; rwTick(); };
$('focusmode').onclick = () => { RW.duration = 1500; $('reset').click(); };
$('restmode').onclick = () => { RW.duration = 3600; $('reset').click(); };

document.querySelectorAll('[data-reward]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-reward]').forEach(x => {
    x.classList.toggle('active', x === b);
    x.setAttribute('aria-pressed', String(x === b));
  });
  $('rewardtext').textContent = 'Pilihan: ' + b.dataset.reward;
});

/* ---------- Pengaturan ---------- */
function applyAvatar() {
  const img = $('portrait');
  img.src = avatar || 'assets/hero.webp';
  img.style.objectFit = avatar ? 'contain' : 'cover';
}
function applyTheme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const b = $('theme');
  b.textContent = light ? '☾' : '☀';
  b.setAttribute('aria-label', light ? 'Pindah ke mode gelap' : 'Pindah ke mode terang');
}
function setSakura(on) {
  $('petals').hidden = !on;
  $('sakura').checked = on;
  save(KEYS.sakura, on);
}

$('theme').onclick = () => {
  const light = document.documentElement.dataset.theme !== 'light';
  applyTheme(light);
  save(KEYS.light, light);
};

$('avatar').onchange = () => {
  const f = $('avatar').files[0];
  if (!f) return;
  if (f.size > 8e6) { $('settingsmsg').textContent = 'Pilih gambar di bawah 8 MB.'; return; }
  const reader = new FileReader();
  reader.onload = () => {
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, 900 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * scale);
      c.height = Math.round(im.height * scale);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      avatar = c.toDataURL('image/webp', .85);
      save(KEYS.avatar, avatar);
      applyAvatar();
      toast('Karakter diperbarui');
    };
    im.src = reader.result;
  };
  reader.readAsDataURL(f);
};
$('clearavatar').onclick = () => { avatar = ''; save(KEYS.avatar, ''); applyAvatar(); };

$('sound').checked = audioEnabled;
$('sound').onchange = () => {
  audioEnabled = $('sound').checked;
  save(KEYS.sound, audioEnabled);
  if (audioEnabled) chime();
};
$('sakura').onchange = () => setSakura($('sakura').checked);

/* ---------- Backup & restore ---------- */
$('export').onclick = () => {
  const data = {
    version: 1,
    learning: window.lowkeyLearning?.backup(),
    schedule, done, moods, avatar, audioEnabled,
    sakura: $('sakura').checked,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lowkey-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup diunduh');
};

const isValidSchedule = s => Array.isArray(s) && s.length === 7 && s.every(a =>
  Array.isArray(a) && a.every(q => ['id', 'time', 'name', 'type'].every(k => typeof q[k] === 'string')));

$('import').onclick = () => $('restore').click();
$('restore').onchange = async () => {
  const file = $('restore').files[0];
  $('restore').value = '';
  if (!file) return;
  try {
    const x = JSON.parse(await file.text());
    if (x.version !== 1 || !isValidSchedule(x.schedule) || !x.done || !x.moods) throw new Error('format');
    if (x.learning && !window.lowkeyLearning?.valid(x.learning)) throw new Error('learning');
    if (!confirm('Ganti data saat ini dengan backup?')) return;

    schedule = x.schedule;
    done = x.done;
    moods = x.moods;
    avatar = typeof x.avatar === 'string' && x.avatar.startsWith('data:image/') ? x.avatar : '';
    audioEnabled = !!x.audioEnabled;
    save(KEYS.schedule, schedule);
    save(KEYS.done, done);
    save(KEYS.moods, moods);
    save(KEYS.avatar, avatar);
    save(KEYS.sound, audioEnabled);
    $('sound').checked = audioEnabled;
    setSakura(x.sakura !== false);
    applyAvatar();
    render();
    loadMoodForm();
    if (x.learning) window.lowkeyLearning.restore(x.learning);
    $('settingsmsg').textContent = 'Backup dipulihkan.';
  } catch {
    $('settingsmsg').textContent = 'File backup tidak valid.';
  }
};

/* ---------- Pasang aplikasi (PWA) ---------- */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
$('install').onclick = async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
  } else {
    $('settingsmsg').textContent = 'Buka website melalui HTTPS, lalu pilih menu browser → Tambahkan ke layar utama / Install aplikasi.';
  }
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

/* ---------- Navigasi bawah ---------- */
function jumpTo(id) {
  const behavior = reduceMotion() ? 'auto' : 'smooth';
  if (id === 'top') window.scrollTo({ top: 0, behavior });
  else $(id).scrollIntoView({ behavior, block: 'start' });
}
const navBtns = [...document.querySelectorAll('[data-jump]')];
navBtns.forEach(b => b.onclick = () => jumpTo(b.dataset.jump));

// Tandai tombol navigasi yang sesuai dengan bagian yang sedang terlihat.
const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    navBtns.forEach(b => b.setAttribute('aria-current', String(b.dataset.jump === en.target.id)));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['learning', 'rewardpanel', 'statpanel', 'settings'].forEach(id => io.observe($(id)));

/* ---------- Inisialisasi ---------- */
applyTheme(load(KEYS.light, false));
setSakura(load(KEYS.sakura, true));
buildMoodButtons();
applyAvatar();
render();
loadMoodForm();
setInterval(rwTick, 250);
rwTick();
