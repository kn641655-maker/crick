/* CricketRise frontend API layer: replaces the demo localStorage functions with real server calls */
function setTok(t) { try { t ? localStorage.setItem('crt', t) : localStorage.removeItem('crt'); } catch (e) { } }
function getTok() { try { return localStorage.getItem('crt'); } catch (e) { return null; } }
function api(m, u, b, form) {
  var h = {}, t = getTok(); if (t) h.Authorization = 'Bearer ' + t;
  var o = { method: m, headers: h };
  if (b) { if (form) o.body = b; else { h['Content-Type'] = 'application/json'; o.body = JSON.stringify(b); } }
  return fetch('/api' + u, o).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Request failed'); return j; });
  });
}
function sync() {
  return api('GET', '/state').then(function (s) {
    DB = s; DB.me = s.me; if (!s.me && getTok()) setTok(null);
  }, function (e) {
    DB = DB || { users: [], tours: [], regs: [], reqs: [], notes: [], short: [], me: null, stats: { players: 0, coaches: 0 } };
    toast('Cannot reach server');
  });
}
function act(p, msg) {
  return p.then(function () { return sync(); }).then(function () { if (msg) toast(msg); render(); }).catch(function (e) { toast(e.message); });
}
function go(p, t) { cur = p; tab = t || ''; sync().then(function () { render(); window.scrollTo(0, 0); }); }

function reg(e) { e.preventDefault(); api('POST', '/register', fd(e.target)).then(function (r) { setTok(r.token); toast('Account created'); go('dash', ''); }).catch(function (x) { toast(x.message); }); return false; }
function login(e) { e.preventDefault(); api('POST', '/login', fd(e.target)).then(function (r) { setTok(r.token); go('dash', ''); }).catch(function (x) { toast(x.message); }); return false; }
function logout() { setTok(null); go('home'); }
function demo(em) { api('POST', '/login', { email: em, pass: em === 'admin@cricketrise.in' ? 'admin123' : 'demo123' }).then(function (r) { setTok(r.token); go('dash', ''); }).catch(function (x) { toast(x.message); }); }

function reqCoach(cid) { act(api('POST', '/requests', { cid: cid, mode: $('#m' + cid).value }), 'Request sent'); }
function regTour(tid) { act(api('POST', '/regs', { tid: tid }), 'Registered!'); }
function toggleShort(pid) { act(api('POST', '/shortlist/' + pid), 'Updated'); }
function savePlayer(e) { e.preventDefault(); act(api('PUT', '/me', fd(e.target)), 'Profile saved'); return false; }
function saveCoach(e) { e.preventDefault(); act(api('PUT', '/me', fd(e.target)), 'Listing saved'); return false; }
function addVideo(e) {
  e.preventDefault(); var f = new FormData(e.target), file = f.get('file');
  if (!file || !file.size) f.delete('file');
  act(api('POST', '/video', f, true), 'Video added'); return false;
}
function delVideo(i) { act(api('DELETE', '/video', { url: me().videos[i] }), 'Video removed'); }
function reply(id, s) { act(api('PATCH', '/requests/' + id, { status: s })); }
function verify(id) { act(api('PATCH', '/admin/verify/' + id)); }
function delUser(id) { if (confirm('Delete this user and all their data?')) act(api('DELETE', '/admin/users/' + id), 'User deleted'); }
function addTour(e) { e.preventDefault(); act(api('POST', '/admin/tours', fd(e.target)), 'Tournament added'); return false; }
function delTour(id) { if (confirm('Delete this tournament?')) act(api('DELETE', '/admin/tours/' + id), 'Tournament deleted'); }

sync().then(render);
