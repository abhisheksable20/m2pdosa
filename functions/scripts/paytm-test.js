// Finds which Paytm test setup starts a payment. Run from functions/:
//   read -s PAYTM_MERCHANT_KEY && export PAYTM_MERCHANT_KEY
//   node scripts/paytm-test.js
// (paste the Test Merchant Key after the first line; it isn't shown or saved)
// Prints only Paytm's answers, never the key.
const PaytmChecksum = require("paytmchecksum");

const MID = "XNQoHx79681819302555";
const KEY = (process.env.PAYTM_MERCHANT_KEY || "").trim();
const HOSTS = ["https://securestage.paytmpayments.com",
  "https://securegw-stage.paytm.in"];

const tryOne = async (host, upiOnly) => {
  const orderId = `TEST_${Date.now()}_${Math.floor(Math.random() * 1e4)}`;
  const body = {requestType: "Payment", mid: MID, websiteName: "WEBSTAGING",
    orderId, callbackUrl: "https://mumbai2punedosa.com/api/paytm/callback",
    txnAmount: {value: "1.00", currency: "INR"}, userInfo: {custId: "test1"},
    ...(upiOnly && {enablePaymentMode: [{mode: "UPI"}]})};
  const text = JSON.stringify(body);
  const signature = await PaytmChecksum.generateSignature(text, KEY);
  const res = await fetch(`${host}/theia/api/v1/initiateTransaction` +
    `?mid=${MID}&orderId=${orderId}`, {method: "POST",
    headers: {"Content-Type": "application/json"},
    body: `{"body":${text},"head":{"signature":"${signature}"}}`});
  const reply = await res.text();
  let info;
  try {
    const b = JSON.parse(reply).body || {};
    info = {...b.resultInfo, gotToken: !!b.txnToken};
  } catch {
    info = reply.slice(0, 200);
  }
  console.log(host, upiOnly ? "UPI only" : "all modes", res.status, info);
};

(async () => {
  if (KEY.length !== 16) {
    return console.log(`The key should be 16 characters, it is ${KEY.length}.`);
  }
  for (const host of HOSTS) {
    for (const upiOnly of [true, false]) {
      await tryOne(host, upiOnly).catch((e) => console.log(host, e.message));
    }
  }
})();
