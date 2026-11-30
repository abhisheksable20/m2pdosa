const crypto = require("crypto");
const {db} = require("./db");

const COOKIE = "__session";
const TTL = 10 * 365 * 24 * 60 * 60 * 1000;
const CACHE_MS = 30 * 1000;
const CACHE_MAX = 5000;
const cookieBase = {httpOnly: true, secure: true, sameSite: "lax", path: "/"};

// sessionId -> {uid, until}. Saves a database read on most requests.
const cache = new Map();

const readCookie = (req) => {
  const m = /(?:^|;\s*)__session=([a-f0-9]{64})(?:;|$)/
      .exec(req.headers.cookie || "");
  return m && m[1];
};

const getUid = async (id) => {
  const hit = cache.get(id);
  if (hit && hit.until > Date.now()) return hit.uid;
  const s = (await db.ref(`sessions/${id}`).get()).val();
  if (!s || s.expiresAt < Date.now()) return null;
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(id, {uid: s.userId, until: Date.now() + CACHE_MS});
  return s.userId;
};

/**
 * Sets req.uid from the session cookie.
 * @param {boolean} required Reply 401 when there is no valid session.
 * @return {Function} Express middleware.
 */
function session(required) {
  return async (req, res, next) => {
    const id = readCookie(req);
    req.uid = id ? await getUid(id) : null;
    if (id && !req.uid) res.clearCookie(COOKIE, cookieBase);
    if (required && !req.uid) {
      return res.status(401).json({error: "signed_out"});
    }
    next();
  };
}

/**
 * Database paths for a new session, to merge into a multi-path update.
 * @param {string} uid Account id.
 * @return {{id: string, paths: Object}} Session id and paths.
 */
function newSession(uid) {
  const id = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  return {
    id,
    paths: {
      [`sessions/${id}`]: {userId: uid, createdAt: now, expiresAt: now + TTL},
    },
  };
}

const setCookie = (res, id) =>
  res.cookie(COOKIE, id, {...cookieBase, maxAge: TTL});

const forgetUser = (uid) => {
  for (const [id, v] of cache) if (v.uid === uid) cache.delete(id);
};

module.exports = {session, newSession, setCookie, forgetUser};
