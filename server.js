// CricketRise backend: Express + SQLite + JWT auth + video uploads
const express = require('express'), Database = require('better-sqlite3'), bcrypt = require('bcryptjs'),
  jwt = require('jsonwebtoken'), multer = require('multer'), path = require('path'), fs = require('fs'), crypto = require('crypto');

const BASE = process.env.DATA_DIR || __dirname; // set DATA_DIR to a persistent disk path when hosting
const UP = path.join(BASE, 'uploads'), DT = path.join(BASE, 'data');
fs.mkdirSync(UP, { recursive: true }); fs.mkdirSync(DT, { recursive: true });
const SF = path.join(DT, '.secret');
const SECRET = process.env.JWT_SECRET || (fs.existsSync(SF) ? fs.readFileSync(SF, 'utf8') :
  (() => { const s = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SF, s); return s; })());

const db = new Database(path.join(DT, 'cricketrise.db'));
db.pragma('journal_mode = WAL');
db.exec(`
create table if not exists users(id text primary key, role text, name text, email text unique, pass text, district text, state text, verified int default 0, data text default '{}');
create table if not exists tours(id text primary key, name text, level text, district text, state text, minAge int, maxAge int, deadline text, venue text, contact text);
create table if not exists reqs(id text primary key, pid text, cid text, mode text, status text);
create table if not exists regs(id text primary key, pid text, tid text, unique(pid, tid));
create table if not exists short(sid text, pid text, primary key(sid, pid));
create table if not exists notes(id text primary key, uid text, msg text, t int);
create table if not exists videos(id text primary key, uid text, url text, t int);
create index if not exists ix_users_role on users(role, state, district);
`);

const id = () => crypto.randomBytes(5).toString('hex');
const get = (s, ...a) => db.prepare(s).get(...a), all = (s, ...a) => db.prepare(s).all(...a), run = (s, ...a) => db.prepare(s).run(...a);
const note = (u, m) => run('insert into notes values(?,?,?,?)', id(), u, m, Date.now());
const clean = (s, n = 100) => String(s == null ? '' : s).trim().slice(0, n);
const clamp = (v, lo, hi, d) => { const n = Math.round(+v); return isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
const ROLES = ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];
const FIELDS = {
  player: ['age', 'village', 'prole', 'bat', 'bowl', 'exp', 'matches', 'runs', 'wkts', 'ach', 'stage'],
  coach: ['city', 'exp', 'cert', 'mode', 'spec', 'phone', 'fee'], scout: ['org'], admin: []
};
const NUM = { age: [5, 50], exp: [0, 60], matches: [0, 5000], runs: [0, 100000], wkts: [0, 5000], stage: [0, 6] };

function mkUser(role, name, email, pass, district, state, verified, data, hash) {
  const uid = id();
  run('insert into users values(?,?,?,?,?,?,?,?,?)', uid, role, name, email, hash || bcrypt.hashSync(pass, 10), district, state, verified ? 1 : 0, JSON.stringify(data || {}));
  return uid;
}

function seed() {
  if (get('select 1 x from users')) return;
  mkUser('admin', 'CricketRise Admin', (process.env.ADMIN_EMAIL || 'admin@cricketrise.in').toLowerCase(), process.env.ADMIN_PASSWORD || 'admin123', '', '', 1);
  if (process.env.SEED === 'off') return;
  const h = bcrypt.hashSync('demo123', 10);
  const P = (n, em, a, v, d, s, r, b, w, e, m, ru, wk, ver, st, vid, ach) => {
    const u = mkUser('player', n, em, '', d, s, ver, { age: a, village: v, prole: r, bat: b, bowl: w, exp: e, matches: m, runs: ru, wkts: wk, ach: ach || '', stage: st }, h);
    if (vid) run('insert into videos values(?,?,?,?)', id(), u, vid, Date.now());
  };
  const C = (n, em, c, d, s, x, cert, mo, sp, ph, fee) => mkUser('coach', n, em, '', d, s, 1, { city: c, exp: x, cert, mode: mo, spec: sp, phone: ph, fee }, h);
  P('Ravi Kumar', 'player@demo.in', 17, 'Kothapally', 'Nandyal', 'Andhra Pradesh', 'All-rounder', 'Right-hand', 'Right-arm medium', 3, 22, 640, 18, 0, 1, '', 'Man of the Series, village league 2025');
  C('Coach Suresh Reddy', 'coach@demo.in', 'Kurnool', 'Kurnool', 'Andhra Pradesh', 12, 'BCCI Level 2', 'Both', 'Batting', '+91 90000 11111', 'Rs 500 / session');
  mkUser('scout', 'Anil Sharma', 'scout@demo.in', '', '', '', 1, { org: 'Deccan Cricket Academy' }, h);
  C('Coach Imran Khan', 'imran@coach.in', 'Hyderabad', 'Hyderabad', 'Telangana', 9, 'NCA Level 1', 'Both', 'Pace bowling', '+91 90000 22222', 'Rs 800 / session');
  C('Coach Lakshmi Narayan', 'lakshmi@coach.in', 'Vijayawada', 'NTR', 'Andhra Pradesh', 15, 'BCCI Level 3', 'Offline', 'Spin bowling', '+91 90000 33333', 'Rs 600 / session');
  C('Coach Priya Singh', 'priya@coach.in', 'Pune', 'Pune', 'Maharashtra', 7, 'BCCI Level 1', 'Online', 'Women\u2019s cricket, batting', '+91 90000 44444', 'Rs 400 / session');
  C('Coach Gopal Das', 'gopal@coach.in', 'Kolkata', 'Kolkata', 'West Bengal', 20, 'BCCI Level 3', 'Both', 'Wicketkeeping', '+91 90000 55555', 'Rs 700 / session');
  P('Arjun Yadav', 'arjun@demo.in', 16, 'Rampur', 'Anantapur', 'Andhra Pradesh', 'Bowler', 'Left-hand', 'Left-arm spin', 2, 18, 120, 31, 1, 2, 'https://example.com/v1');
  P('Meena Kumari', 'meena@demo.in', 15, 'Salapur', 'Warangal', 'Telangana', 'Batsman', 'Right-hand', 'Off-break', 2, 15, 410, 4, 1, 1);
  P('Sai Teja', 'sai@demo.in', 18, 'Devarapalli', 'Kurnool', 'Andhra Pradesh', 'Wicketkeeper', 'Right-hand', '-', 4, 30, 780, 0, 1, 3, 'https://example.com/v2');
  P('Rohit Naik', 'rohit@demo.in', 17, 'Chikkod', 'Belagavi', 'Karnataka', 'Bowler', 'Right-hand', 'Right-arm fast', 3, 25, 90, 44, 0, 2, 'https://example.com/v3');
  P('Divya Patil', 'divya@demo.in', 16, 'Wadgaon', 'Satara', 'Maharashtra', 'All-rounder', 'Right-hand', 'Leg-break', 3, 20, 350, 22, 0, 1);
  P('Manoj Singh', 'manoj@demo.in', 19, 'Sitapur', 'Sitapur', 'Uttar Pradesh', 'Batsman', 'Left-hand', '-', 5, 40, 1100, 3, 1, 3, 'https://example.com/v4');
  const T = (n, l, d, s, a, b, dl, v, c) => run('insert into tours values(?,?,?,?,?,?,?,?,?,?)', id(), n, l, d, s, a, b, dl, v, c);
  T('Village Premier Cup', 'Local', 'Nandyal', 'Andhra Pradesh', 12, 19, '2027-01-15', 'Nandyal Municipal Ground', '+91 98000 10001');
  T('Kurnool District U-16 Trials', 'District', 'Kurnool', 'Andhra Pradesh', 14, 16, '2027-01-31', 'Kurnool Stadium', '+91 98000 10002');
  T('AP State U-19 Selections', 'State', 'Guntur', 'Andhra Pradesh', 16, 19, '2027-02-20', 'ACA Ground, Guntur', '+91 98000 10003');
  T('Telangana Gramin Cup', 'Local', 'Warangal', 'Telangana', 12, 25, '2027-01-10', 'Warangal Stadium', '+91 98000 10004');
  T('Hyderabad District U-19', 'District', 'Hyderabad', 'Telangana', 16, 19, '2027-02-05', 'Gymkhana Ground', '+91 98000 10005');
  T('Maharashtra Youth Cup', 'State', 'Pune', 'Maharashtra', 15, 19, '2027-03-01', 'MCA Stadium, Pune', '+91 98000 10006');
  T('Women\u2019s Emerging Cup', 'National', 'Mumbai', 'Maharashtra', 15, 23, '2027-03-20', 'Wankhede Nets', '+91 98000 10007');
  T('National U-19 Talent Hunt', 'National', 'Delhi', 'Delhi', 16, 19, '2027-04-10', 'Feroz Shah Kotla', '+91 98000 10008');
  const pl = get("select id from users where email='player@demo.in'").id;
  note(pl, 'Welcome to CricketRise! Complete your profile and add a video.');
}
seed();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // correct client IP behind Render/Railway/Nginx
app.get('/health', (q, r) => r.json({ ok: true }));
app.use(express.json({ limit: '100kb' }));
app.use((q, r, n) => { r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'same-origin'); n(); });

// --- helpers
const A = f => (q, r, n) => { try { f(q, r, n); } catch (e) { r.status(400).json({ error: e.message }); } };
function auth(q, r, n) {
  const h = q.headers.authorization || '';
  if (h.startsWith('Bearer ')) { try { q.u = get('select * from users where id=?', jwt.verify(h.slice(7), SECRET).id); } catch (e) { } }
  n();
}
const need = (...roles) => (q, r, n) => q.u && (!roles.length || roles.includes(q.u.role)) ? n() : r.status(401).json({ error: 'Please login with the right account' });
const hits = new Map();
const limiter = (q, r, n) => { // 15 login/register attempts per minute per IP
  const k = q.ip, t = Date.now(), e = hits.get(k) || { n: 0, t };
  if (t - e.t > 60000) { e.n = 0; e.t = t; }
  if (++e.n > 15) return r.status(429).json({ error: 'Too many attempts. Wait a minute.' });
  hits.set(k, e); n();
};
const token = uid => jwt.sign({ id: uid }, SECRET, { expiresIn: '7d' });
app.use('/api', auth);

// --- auth
app.post('/api/register', limiter, A((q, r) => {
  const b = q.body || {}, role = ['player', 'coach', 'scout'].includes(b.role) ? b.role : null, email = clean(b.email, 120).toLowerCase(), name = clean(b.name);
  if (!role || !name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Please enter name, a valid email and role');
  if (String(b.pass || '').length < 6) throw new Error('Password must be at least 6 characters');
  if (get('select 1 x from users where email=?', email)) throw new Error('Email already registered');
  const d = role === 'player' ? { age: clamp(b.age, 5, 50, 16), village: clean(b.village), prole: ROLES.includes(b.prole) ? b.prole : 'Batsman', bat: 'Right-hand', bowl: '-', exp: 0, matches: 0, runs: 0, wkts: 0, ach: '', stage: 0 }
    : role === 'coach' ? { city: clean(b.district), exp: 0, cert: 'Not added', mode: 'Both', spec: 'General', phone: '', fee: '' }
      : { org: clean(b.village) || 'Independent' };
  const uid = mkUser(role, name, email, String(b.pass), clean(b.district), clean(b.state), 0, d);
  note(uid, 'Welcome to CricketRise, ' + name + '!');
  all("select id from users where role='admin'").forEach(a => note(a.id, 'New ' + role + ' registered: ' + name));
  r.json({ token: token(uid) });
}));
app.post('/api/login', limiter, A((q, r) => {
  const b = q.body || {}, u = get('select * from users where email=?', clean(b.email, 120).toLowerCase());
  if (!u || !bcrypt.compareSync(String(b.pass || ''), u.pass)) throw new Error('Wrong email or password');
  r.json({ token: token(u.id) });
}));

// --- everything the logged-in user may see (players are often minors: only scouts, admins, the player and requested coaches see them)
app.get('/api/state', (q, r) => {
  const u = q.u, vids = {};
  all('select uid,url from videos order by t').forEach(v => (vids[v.uid] = vids[v.uid] || []).push(v.url));
  const out = x => {
    const o = { ...JSON.parse(x.data || '{}'), id: x.id, role: x.role, name: x.name, district: x.district, state: x.state, verified: !!x.verified };
    if (x.role === 'player') o.videos = vids[x.id] || [];
    if (u && (u.role === 'admin' || u.id === x.id)) o.email = x.email;
    return o;
  };
  const rows = all("select * from users where role='coach'"), ids = new Set(rows.map(x => x.id));
  const add = l => l.forEach(x => { if (x && !ids.has(x.id)) { ids.add(x.id); rows.push(x); } });
  let regs = [], reqs = [], short = [], notes = [];
  if (u) {
    add([u]);
    if (u.role === 'admin') { add(all('select * from users')); regs = all('select * from regs'); reqs = all('select * from reqs'); short = all('select * from short'); }
    if (u.role === 'scout') { add(all("select * from users where role='player'")); short = all('select * from short where sid=?', u.id); }
    if (u.role === 'coach') { reqs = all('select * from reqs where cid=?', u.id); add(reqs.map(x => get('select * from users where id=?', x.pid))); }
    if (u.role === 'player') { regs = all('select * from regs where pid=?', u.id); reqs = all('select * from reqs where pid=?', u.id); }
    notes = all('select id, uid as "to", msg, t from notes where uid=? order by t desc limit 30', u.id);
  }
  r.json({
    me: u ? u.id : null, users: rows.map(out), tours: all('select * from tours order by deadline'), regs, reqs, short, notes,
    stats: { players: get("select count(*) c from users where role='player'").c, coaches: get("select count(*) c from users where role='coach'").c }
  });
});

// --- profile (name/district/state + role specific fields)
app.put('/api/me', need(), A((q, r) => {
  const u = q.u, b = q.body || {}, d = JSON.parse(u.data || '{}');
  for (const k of FIELDS[u.role]) {
    if (b[k] === undefined) continue;
    if (NUM[k]) d[k] = clamp(b[k], NUM[k][0], NUM[k][1], d[k]);
    else if (k === 'prole') d[k] = ROLES.includes(b[k]) ? b[k] : d[k];
    else d[k] = clean(b[k], k === 'ach' ? 500 : 120);
  }
  run('update users set name=?, district=?, state=?, data=? where id=?', clean(b.name) || u.name, clean(b.district != null ? b.district : u.district), clean(b.state != null ? b.state : u.state), JSON.stringify(d), u.id);
  r.json({ ok: 1 });
}));

// --- videos (file upload up to 50 MB, or a link)
const isVid = f => /^video\//.test(f.mimetype);
const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (q, f, cb) => cb(null, id() + id() + path.extname(f.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 6)) }),
  limits: { fileSize: 50 * 1024 * 1024 }, fileFilter: (q, f, cb) => isVid(f) ? cb(null, true) : cb(new Error('Only video files are allowed'))
});
app.post('/api/video', need('player'), (q, r) => upload.single('file')(q, r, e => {
  try {
    if (e) throw new Error(e.code === 'LIMIT_FILE_SIZE' ? 'Video is larger than 50 MB' : e.message);
    const url = q.file ? '/uploads/' + q.file.filename : clean(q.body.url, 500);
    if (!url || (!q.file && !/^https?:\/\//i.test(url))) throw new Error('Choose a video file or paste a link');
    if (get('select count(*) c from videos where uid=?', q.u.id).c >= 10) throw new Error('Maximum 10 videos');
    run('insert into videos values(?,?,?,?)', id(), q.u.id, url, Date.now());
    note(q.u.id, 'Video added. Scouts can now see it.');
    r.json({ ok: 1 });
  } catch (x) { if (q.file) fs.unlink(q.file.path, () => { }); r.status(400).json({ error: x.message }); }
}));
app.delete('/api/video', need('player'), A((q, r) => {
  const url = clean(q.body.url, 500), v = get('select * from videos where uid=? and url=?', q.u.id, url);
  if (!v) throw new Error('Video not found');
  run('delete from videos where id=?', v.id);
  if (url.startsWith('/uploads/')) fs.unlink(path.join(UP, path.basename(url)), () => { });
  r.json({ ok: 1 });
}));

// --- coaching requests
app.post('/api/requests', need('player'), A((q, r) => {
  const c = get("select * from users where id=? and role='coach'", clean(q.body.cid)), mode = q.body.mode === 'Online' ? 'Online' : 'Offline';
  if (!c) throw new Error('Coach not found');
  if (get("select 1 x from reqs where pid=? and cid=? and status='Pending'", q.u.id, c.id)) throw new Error('Request already pending');
  run('insert into reqs values(?,?,?,?,?)', id(), q.u.id, c.id, mode, 'Pending');
  note(c.id, q.u.name + ' requested a coaching session'); r.json({ ok: 1 });
}));
app.patch('/api/requests/:id', need('coach'), A((q, r) => {
  const x = get('select * from reqs where id=? and cid=?', q.params.id, q.u.id), s = q.body.status;
  if (!x || !['Accepted', 'Declined'].includes(s)) throw new Error('Invalid request');
  run('update reqs set status=? where id=?', s, x.id); note(x.pid, q.u.name + ' ' + s.toLowerCase() + ' your coaching request'); r.json({ ok: 1 });
}));

// --- tournaments
app.post('/api/regs', need('player'), A((q, r) => {
  const t = get('select * from tours where id=?', clean(q.body.tid)), d = JSON.parse(q.u.data || '{}');
  if (!t) throw new Error('Tournament not found');
  if (d.age < t.minAge || d.age > t.maxAge) throw new Error('Sorry, your age is outside this category');
  if (get('select 1 x from regs where pid=? and tid=?', q.u.id, t.id)) throw new Error('Already registered');
  run('insert into regs values(?,?,?)', id(), q.u.id, t.id); note(q.u.id, 'Registered for ' + t.name + '. Good luck!'); r.json({ ok: 1 });
}));

// --- scouts
app.post('/api/shortlist/:pid', need('scout'), A((q, r) => {
  const p = get("select * from users where id=? and role='player'", q.params.pid);
  if (!p) throw new Error('Player not found');
  if (get('select 1 x from short where sid=? and pid=?', q.u.id, p.id)) run('delete from short where sid=? and pid=?', q.u.id, p.id);
  else { run('insert into short values(?,?)', q.u.id, p.id); note(p.id, 'A scout (' + q.u.name + ') shortlisted you!'); }
  r.json({ ok: 1 });
}));

// --- admin
app.patch('/api/admin/verify/:id', need('admin'), A((q, r) => {
  const x = get('select * from users where id=?', q.params.id); if (!x) throw new Error('User not found');
  run('update users set verified=? where id=?', x.verified ? 0 : 1, x.id); if (!x.verified) note(x.id, 'Your profile is now verified \u2714'); r.json({ ok: 1 });
}));
app.delete('/api/admin/users/:id', need('admin'), A((q, r) => {
  const x = get('select * from users where id=?', q.params.id); if (!x || x.role === 'admin') throw new Error('Cannot delete this user');
  all('select url from videos where uid=?', x.id).forEach(v => v.url.startsWith('/uploads/') && fs.unlink(path.join(UP, path.basename(v.url)), () => { }));
  ['videos|uid', 'notes|uid', 'reqs|pid', 'reqs|cid', 'regs|pid', 'short|pid', 'short|sid'].forEach(s => { const [t, c] = s.split('|'); run(`delete from ${t} where ${c}=?`, x.id); });
  run('delete from users where id=?', x.id); r.json({ ok: 1 });
}));
app.post('/api/admin/tours', need('admin'), A((q, r) => {
  const b = q.body || {};
  if (!clean(b.name) || !clean(b.district) || !clean(b.state) || !clean(b.venue) || !/^\d{4}-\d{2}-\d{2}$/.test(clean(b.deadline))) throw new Error('Please fill all tournament details');
  run('insert into tours values(?,?,?,?,?,?,?,?,?,?)', id(), clean(b.name), ['Local', 'District', 'State', 'National'].includes(b.level) ? b.level : 'Local', clean(b.district), clean(b.state), clamp(b.minAge, 5, 50, 12), clamp(b.maxAge, 5, 50, 19), clean(b.deadline), clean(b.venue), clean(b.contact));
  all("select id from users where role='player' and (district=? or state=?)", clean(b.district), clean(b.state)).forEach(p => note(p.id, 'New tournament near you: ' + clean(b.name)));
  r.json({ ok: 1 });
}));
app.delete('/api/admin/tours/:id', need('admin'), A((q, r) => {
  run('delete from regs where tid=?', q.params.id); run('delete from tours where id=?', q.params.id); r.json({ ok: 1 });
}));

app.use('/api', (q, r) => r.status(404).json({ error: 'Not found' }));
app.use('/uploads', express.static(UP));
// flat layout: all site files sit next to server.js (no folders needed)
const F = n => path.join(__dirname, n);
app.get('/', (q, r) => r.sendFile(F('index.html')));
app.get('/app.js', (q, r) => r.sendFile(F('app.js')));
app.get('/img/logo.svg', (q, r) => r.sendFile(F('logo.svg')));
app.get('/img/hca-logo.png', (q, r) => fs.existsSync(F('hca-logo.png')) ? r.sendFile(F('hca-logo.png')) : r.status(404).end());

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('\n  CricketRise is running -> http://localhost:' + PORT + '\n'));
