const CACHE_NAME = "idea-memo-v1";
const ASSETS = ["./ai.html", "./no-ai.html", "./style.css", "./app-core.js", "./ai-engine.js", "./default-tags.js", "./firebase-config.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).catch(()=>{}));
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
