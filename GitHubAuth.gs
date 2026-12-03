const GITHUB_SESSION_SECONDS_ = 3600;
let githubVerifiedEmail_ = '';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.method === 'salt') return githubJson_(githubSalt_(body.username));
    if (body.method === 'login') return githubJson_(githubLogin_(body));

    const session = typeof body.session === 'string' && /^[a-f0-9-]{72}$/i.test(body.session)
      ? CacheService.getScriptCache().get('github-session:' + body.session) : '';
    if (!session) return githubJson_(null,'SESSION_EXPIRED','Sesi berakhir. Silakan masuk kembali.');
    if (body.method === 'logout') {
      CacheService.getScriptCache().remove('github-session:' + body.session);
      return githubJson_(true);
    }

    const actions = {ambilData,ajukan,ubahStatus,updateStok,koreksiMutasi,tandaiNotifikasi};
    if (!Object.prototype.hasOwnProperty.call(actions,body.method) || !Array.isArray(body.args))
      return githubJson_(null,'INVALID_REQUEST','Permintaan tidak valid.');

    const login = JSON.parse(session);
    const account = githubAccount_(database_(),login.username);
    if (!account || account[7] !== login.passwordHash || account[0] !== login.email) {
      CacheService.getScriptCache().remove('github-session:' + body.session);
      return githubJson_(null,'SESSION_EXPIRED','Sesi berakhir. Silakan masuk kembali.');
    }
    githubVerifiedEmail_ = String(login.email);
    try {
      return githubJson_(actions[body.method](...body.args));
    } finally {
      githubVerifiedEmail_ = '';
    }
  } catch (error) {
    return githubJson_(null,'REQUEST_FAILED',error.message || 'Permintaan gagal.');
  }
}

function githubUsername_(value) {
  const username = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-z0-9._-]{3,64}$/.test(username)) throw new Error('Username atau password salah.');
  return username;
}

function githubAccount_(db, username) {
  const rows = baris_(db,'Akun').filter(row =>
    String(row[5]).trim().toLowerCase() === username && String(row[4]).toLowerCase() === 'true');
  return rows.length === 1 && /^[a-f0-9]{32}$/.test(rows[0][6]) &&
    /^[a-f0-9]{64}$/.test(rows[0][7]) ? rows[0] : null;
}

function githubDigest_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8)
    .map(value => (value & 255).toString(16).padStart(2,'0')).join('');
}

function githubSalt_(value) {
  const username = githubUsername_(value);
  const account = githubAccount_(database_(),username);
  return {salt:account?.[6] || githubDigest_(ScriptApp.getScriptId() + ':' + username).slice(0,32)};
}

function githubLogin_(body) {
  const username = githubUsername_(body.username);
  if (typeof body.proof !== 'string' || !/^[a-f0-9]{64}$/.test(body.proof))
    throw new Error('Username atau password salah.');
  const cache = CacheService.getScriptCache();
  const bucket = Math.floor(Date.now() / 900000);
  const attempt = 'github-attempt:' + bucket + ':' + username;
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const count = Number(cache.get(attempt) || 0);
    if (count >= 8) throw new Error('Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
    cache.put(attempt,String(count + 1),900);
  } finally {
    lock.releaseLock();
  }
  const db = database_();
  const account = githubAccount_(db,username);
  const actual = githubDigest_(body.proof);
  const expected = account?.[7] || '0'.repeat(64);
  let difference = 0;
  for (let index = 0; index < 64; index++) difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  if (!account || difference !== 0 || !String(account[0]).trim()) throw new Error('Username atau password salah.');
  githubVerifiedEmail_ = String(account[0]);
  try {
    identitas_(db);
    const session = Utilities.getUuid() + Utilities.getUuid();
    cache.put('github-session:' + session,JSON.stringify({email:account[0],username,passwordHash:account[7]}),GITHUB_SESSION_SECONDS_);
    return {session};
  } finally {
    githubVerifiedEmail_ = '';
  }
}

function githubJson_(result,code,message) {
  return ContentService.createTextOutput(JSON.stringify(code ? {ok:false,code,message} : {ok:true,result}))
    .setMimeType(ContentService.MimeType.JSON);
}
