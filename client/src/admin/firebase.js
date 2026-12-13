import {initializeApp} from "firebase/app";
import {browserLocalPersistence, initializeAuth} from "firebase/auth";

const projectId = process.env.REACT_APP_FIREBASE_PROJECT_ID || "mumbaipunedosa";

// initializeAuth without popup/redirect support keeps the bundle small.
export const auth = initializeAuth(initializeApp({
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: `${projectId}.firebaseapp.com`,
  projectId,
}), {persistence: browserLocalPersistence});

export async function adminApi(path, method = "GET", body) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api/admin${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && {"Content-Type": "application/json"}),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

// "YYYY-MM-DD" in India time, matching the server's business day.
export const today = () =>
  new Date().toLocaleDateString("en-CA", {timeZone: "Asia/Kolkata"});

export const when = (t) => new Date(t).toLocaleString("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});

export const itemsText = (items) =>
  items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}${i.jain ? " (Jain)" : ""}`).join(", ");
