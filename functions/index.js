/**
 * Cloud Functions for the Mumbai Pune Dosa app.
 *
 * Test locally:   cd functions && npm run serve
 *   then open:    http://127.0.0.1:5001/mumbaipunedosa/us-central1/helloWorld
 *
 * Deploy:         firebase deploy --only functions
 */

const {setGlobalOptions} = require("firebase-functions/v2");
const {onRequest} = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");

// Caps how many instances can run at once, to keep costs under control.
setGlobalOptions({maxInstances: 10});

/**
 * Simple test endpoint: confirms the function is deployed and reachable.
 * GET  -> {message, time}
 * POST -> echoes back the JSON body you send
 */
exports.helloWorld = onRequest({cors: true}, (req, res) => {
  logger.info("helloWorld called", {method: req.method, query: req.query});

  if (req.method === "GET") {
    const name = req.query.name || "World";
    res.status(200).json({
      message: `Hello ${name}! Your Cloud Function is working.`,
      time: new Date().toISOString(),
    });
    return;
  }

  if (req.method === "POST") {
    res.status(200).json({
      message: "POST received",
      youSent: req.body,
    });
    return;
  }

  res.status(405).json({error: `Method ${req.method} not allowed`});
});
