const {setGlobalOptions} = require("firebase-functions/v2");
const {onRequest} = require("firebase-functions/v2/https");
const {pepper} = require("./src/recovery");
const app = require("./src/app");

// Mumbai region, close to customers. Keep firebase.json's rewrite in sync.
setGlobalOptions({region: "asia-south1", maxInstances: 10});

exports.api = onRequest({secrets: [pepper], memory: "256MiB"}, app);
