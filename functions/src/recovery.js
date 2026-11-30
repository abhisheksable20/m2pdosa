const crypto = require("crypto");
const {defineSecret} = require("firebase-functions/params");
const {db} = require("./db");
const {newSession, setCookie, forgetUser} = require("./session");

const pepper = defineSecret("RECOVERY_PEPPER");
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const hash = (key) =>
  crypto.createHmac("sha256", pepper.value()).update(key).digest("hex");

const format = (key) => key.match(/.{4}/g).join("-");

const normalize = (input) => {
  const key = String(input || "").replace(/[\s-]/g, "").toUpperCase();
  return /^[A-HJ-NP-Z2-9]{24}$/.test(key) ? key : null;
};

/**
 * Makes a new recovery key and the paths that store its hash.
 * @param {string} uid Account id.
 * @param {string=} oldHash Hash of the key it replaces, if any.
 * @return {{key: string, paths: Object}} Display key and paths.
 */
function newKey(uid, oldHash) {
  // 256 is divisible by 32, so `& 31` picks every letter equally often.
  const key = [...crypto.randomBytes(24)].map((b) => ALPHABET[b & 31])
      .join("");
  const h = hash(key);
  const paths = {
    [`users/${uid}/recovery`]: {hash: h, createdAt: Date.now()},
    [`recoveryIndex/${h}`]: uid,
  };
  if (oldHash) paths[`recoveryIndex/${oldHash}`] = null;
  return {key: format(key), paths};
}

// POST /recovery/create (signed in): replaces the account's key.
const create = async (req, res) => {
  const old = await db.ref(`users/${req.uid}/recovery/hash`).get();
  const {key, paths} = newKey(req.uid, old.val());
  await db.ref().update(paths);
  res.json({recoveryKey: key});
};

// POST /recovery/confirm (signed in): the user re-types the key.
const confirm = async (req, res) => {
  const ref = db.ref(`users/${req.uid}/recovery`);
  const key = normalize(req.body.recoveryKey);
  const saved = (await ref.child("hash").get()).val();
  if (!key || !saved || hash(key) !== saved) {
    return res.status(400).json({error: "That key doesn't match."});
  }
  await ref.update({confirmedAt: Date.now()});
  res.json({ok: true});
};

// POST /recover (public): one-time use, signs out every other device.
const recover = async (req, res) => {
  const fail = () => res.status(401).json({error: "Invalid recovery key"});
  const key = normalize(req.body.recoveryKey);
  if (!key) return fail();

  const h = hash(key);
  const indexRef = db.ref(`recoveryIndex/${h}`);
  let uid = null;
  await indexRef.transaction((current) => {
    uid = current;
    return null;
  });
  if (!uid) return fail();

  try {
    const sessions = await db.ref("sessions").orderByChild("userId")
        .equalTo(uid).get();
    const paths = {};
    sessions.forEach((s) => {
      paths[`sessions/${s.key}`] = null;
    });
    const fresh = newKey(uid);
    const sess = newSession(uid);
    await db.ref().update({...paths, ...fresh.paths, ...sess.paths});
    forgetUser(uid);
    setCookie(res, sess.id);
    res.json({recoveryKey: fresh.key});
  } catch (err) {
    await indexRef.set(uid); // Never lock the user out on a server error.
    throw err;
  }
};

module.exports = {pepper, newKey, create, confirm, recover};
