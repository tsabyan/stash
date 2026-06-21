// mymind extension popup. Dependency-free: talks to Supabase Auth (REST) for
// tokens and to the app's /api/capture endpoint to save the current page.

const $ = (id) => document.getElementById(id);
const status = (msg, cls = "") => {
  const el = $("status");
  el.textContent = msg;
  el.className = cls;
};

async function getSession() {
  const { session } = await chrome.storage.local.get("session");
  return session ?? null;
}
async function setSession(session) {
  await chrome.storage.local.set({ session });
}
async function clearSession() {
  await chrome.storage.local.remove("session");
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

async function signIn(email, password) {
  const res = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CONFIG.SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error("Invalid email or password");
  return res.json();
}

async function refresh(session) {
  const res = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CONFIG.SUPABASE_ANON_KEY },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!res.ok) return null;
  return res.json();
}

async function capture(session, payload) {
  return fetch(`${CONFIG.APP_URL}/api/capture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(payload),
  });
}

function showLogin() {
  $("login-view").classList.remove("hidden");
  $("capture-view").classList.add("hidden");
}

async function showCapture() {
  $("login-view").classList.add("hidden");
  $("capture-view").classList.remove("hidden");
  const tab = await getActiveTab();
  $("page-title").textContent = tab?.title ?? "";
  $("page-url").textContent = tab?.url ?? "";
}

async function init() {
  const session = await getSession();
  if (session?.access_token) await showCapture();
  else showLogin();
}

$("login-btn").addEventListener("click", async () => {
  status("Signing in…");
  try {
    const session = await signIn($("email").value.trim(), $("password").value);
    await setSession(session);
    status("");
    await showCapture();
  } catch (e) {
    status(e.message, "err");
  }
});

$("logout-btn").addEventListener("click", async () => {
  await clearSession();
  status("");
  showLogin();
});

$("save-btn").addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (!tab?.url) return status("No page to save", "err");

  status("Saving…");
  let session = await getSession();
  const payload = { url: tab.url, title: tab.title ?? undefined };

  let res = await capture(session, payload);

  // Token expired → refresh once and retry.
  if (res.status === 401) {
    const refreshed = await refresh(session);
    if (refreshed?.access_token) {
      await setSession(refreshed);
      res = await capture(refreshed, payload);
    } else {
      await clearSession();
      status("Session expired — sign in again", "err");
      return showLogin();
    }
  }

  if (res.ok) status("Saved ✓", "ok");
  else status("Failed to save", "err");
});

init();
