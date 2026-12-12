const {setGlobalOptions} = require("firebase-functions/v2");
const {onRequest} = require("firebase-functions/v2/https");
const {pepper} = require("./src/recovery");
const {merchantKey} = require("./src/paytm");
const app = require("./src/app");

// Same region as the Realtime Database. Keep firebase.json's rewrite in sync.
setGlobalOptions({region: "us-central1", maxInstances: 10});

exports.api = onRequest(
    {secrets: [pepper, merchantKey], memory: "256MiB"}, app);
