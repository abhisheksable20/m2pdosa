import {useEffect, useState} from "react";

// Runs an async loader when deps change; returns {data} or {error}.
export function useLoad(load, deps = []) {
  const [state, setState] = useState({});
  useEffect(() => {
    let live = true;
    load().then((data) => live && setState({data}),
      (error) => live && setState({error}));
    return () => {
      live = false;
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

// Same-origin requests carry the HTTP-only session cookie automatically.
export async function api(path, body) {
  const res = await fetch(`/api${path}`, body && {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) store.remove("hasAccount");
    throw Object.assign(new Error(data.error || "Something went wrong."),
      {status: res.status});
  }
  return data;
}

let menuRequest;
export const loadMenu = () =>
  (menuRequest ||= api("/menu").catch((err) => {
    menuRequest = null;
    throw err;
  }));

// localStorage can throw in private mode; the site still works without it.
export const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  remove: (k) => { try { localStorage.removeItem(k); } catch {} },
};

export const hasAccount = () => store.get("hasAccount") === "1";

export const money = (n) => `₹${n.toLocaleString("en-IN")}`;
