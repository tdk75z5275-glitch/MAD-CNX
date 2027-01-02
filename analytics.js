"use strict";
(() => {
    // Set this to the same-origin Vercel script path only after configuring analytics.
    const scriptPath = "";
    window.MadAnalytics = { complete() { } };
    let scriptURL; try { scriptURL = new URL(scriptPath, location.origin); } catch (_) { return; } if (!scriptPath.startsWith("/") || scriptURL.origin !== location.origin || scriptURL.search || scriptURL.hash) return;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va("beforeSend", event => {
        try {
            if (typeof event.url !== "string") return null; const url = new URL(event.url, location.origin); if (url.origin !== location.origin) return null; url.search = ""; url.hash = ""; url.username = ""; url.password = ""; const referrer = event.referrer ? new URL(event.referrer, location.origin).origin : ""; return { ...event, url: url.toString(), ...(event.referrer ? { referrer: referrer === "null" ? "" : referrer } : {}) };
        } catch (_) { return null; }
    });
    const script = document.createElement("script");
    script.src = scriptURL.href;
    script.defer = true;
    script.referrerPolicy = "no-referrer";
    document.head.appendChild(script);
    const emit = (name, data) => { try { window.va("event", { name, data }); } catch (_) { /* Analytics must not interrupt play. */ } };
    try {
        const key = "madAnalyticsLastVisit";
        const today = new Date().toISOString().slice(0, 10);
        const previous = localStorage.getItem(key);
        if (previous && previous < today) emit("Returning player", {});
        if (previous !== today) localStorage.setItem(key, today);
    } catch (_) { /* Storage unavailable: omit return event. */ }
    const modes = new Set(["daily", "infinite", "blind", "category", "survival", "speed", "weekly", "archive", "custom", "match"]);
    window.MadAnalytics = {
        complete(mode, won) {
            emit("Puzzle completed", { mode: modes.has(mode) ? mode : "other", result: won ? "solved" : "ended" });
        }
    };

})();