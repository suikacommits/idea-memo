// ============================================================
// アイデア・メモ整理ソフト コアエンジン v3
// ============================================================
(function() {
  const MODE = window.APP_MODE || "noai";
  const IS_AI_VER = (MODE === "ai");
  const COLLECTION_MEMOS = IS_AI_VER ? "memos_ai" : "memos_noai";
  const COLLECTION_META = IS_AI_VER ? "meta_ai" : "meta_noai";
  const IDB_NAME = IS_AI_VER ? "IdeaMemoDB_AI" : "IdeaMemoDB_NoAI";
  const LS_PREFIX = IS_AI_VER ? "idea_ai_" : "idea_noai_";

  let db = null;
  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;

  let memos = [];
  let tagCategories = [];
  let dictRules = [];
  let recentTags = [];
  let recentLimit = Number(localStorage.getItem(LS_PREFIX + "recentLimit") || 30);
  let tagsUpdatedAt = Number(localStorage.getItem(LS_PREFIX + "tagsUpdatedAt") || 0);
  let activeCatId = "eval";

  let composerSelectedTags = new Set();
  let searchIncludeTags = new Set();
  let searchExcludeTags = new Set();
  let selectedMemoIds = new Set();
  let tempExpandedIds = new Set(); // 一時的に展開しているメモID（折りたたみフラグ自体は維持）
  let editingMemoId = null;
  let visibleLimit = 50;
  let autoSyncEnabled = localStorage.getItem(LS_PREFIX + "autoSync") !== "false";
  let lastSyncTime = Number(localStorage.getItem(LS_PREFIX + "lastSync") || 0);
  let syncTimer = null;

  document.addEventListener("DOMContentLoaded", async () => {
    loadLocalSettings();
    bindUIEvents();
    handleWebShareTarget();
    initFirebase();
  });

  function focusMemoInput() {
    const input = document.getElementById("memoInput");
    if (input) {
      setTimeout(() => {
        try { input.focus(); } catch (e) {}
      }, 120);
    }
  }

  function showAppShell(isLoggedIn) {
    const guest = document.getElementById("guestScreen");
    const shell = document.getElementById("appShell");
    if (guest) guest.style.display = isLoggedIn ? "none" : "flex";
    if (shell) shell.style.display = isLoggedIn ? "block" : "none";
    if (isLoggedIn) focusMemoInput();
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function loadLocalSettings() {
    const savedTags = localStorage.getItem(LS_PREFIX + "tags");
    tagCategories = savedTags ? JSON.parse(savedTags) : JSON.parse(JSON.stringify(window.DEFAULT_TAG_CATEGORIES));

    if (!localStorage.getItem(LS_PREFIX + "v2_tags_migrated")) {
      mergeNewDefaultTags();
      localStorage.setItem(LS_PREFIX + "v2_tags_migrated", "1");
    }

    const savedDict = localStorage.getItem(LS_PREFIX + "dict");
    dictRules = savedDict ? JSON.parse(savedDict) : [
      { keyword: "マインスイーパー", tagName: "🚩マインスイーパー関連" },
      { keyword: "マインRPG", tagName: "💣マインRPG" },
      { keyword: "ラスボス", tagName: "💀ラスボス・大ボス敵キャラ" },
      { keyword: "ドット絵", tagName: "👾ドット絵" }
    ];

    const savedRecent = localStorage.getItem(LS_PREFIX + "recentTags");
    recentTags = savedRecent ? JSON.parse(savedRecent) : [];

    const autoSyncChk = document.getElementById("chkAutoSync");
    if (autoSyncChk) autoSyncChk.checked = autoSyncEnabled;
  }

  function mergeNewDefaultTags() {
    const additions = [
      { catId: "eval", tag: { id: "t_unsorted", name: "📂未整理", color: "#64748b" } },
      { catId: "review", tag: { id: "t_ref_other", name: "📚他作を参考", color: "#0f766e" } },
      { catId: "review", tag: { id: "t_ref_anime", name: "📺アニメ", color: "#2563eb" } },
      { catId: "review", tag: { id: "t_ref_game", name: "🎮ゲーム", color: "#4f46e5" } },
      { catId: "review", tag: { id: "t_ref_novel", name: "📖ノベル", color: "#7c3aed" } }
    ];
    let changed = false;
    additions.forEach(item => {
      const cat = tagCategories.find(c => c.id === item.catId);
      if (cat && !cat.tags.some(t => t.id === item.tag.id || t.name === item.tag.name)) {
        cat.tags.push(item.tag);
        changed = true;
      }
    });
    if (changed) {
      tagsUpdatedAt = Date.now();
      localStorage.setItem(LS_PREFIX + "tags", JSON.stringify(tagCategories));
      localStorage.setItem(LS_PREFIX + "tagsUpdatedAt", String(tagsUpdatedAt));
    }
  }

  function saveLocalTags() {
    tagsUpdatedAt = Date.now();
    localStorage.setItem(LS_PREFIX + "tags", JSON.stringify(tagCategories));
    localStorage.setItem(LS_PREFIX + "tagsUpdatedAt", String(tagsUpdatedAt));
    if (autoSyncEnabled && currentUser) syncMetaToCloud();
  }

  function saveLocalDict() {
    tagsUpdatedAt = Date.now();
    localStorage.setItem(LS_PREFIX + "dict", JSON.stringify(dictRules));
    localStorage.setItem(LS_PREFIX + "tagsUpdatedAt", String(tagsUpdatedAt));
    if (autoSyncEnabled && currentUser) syncMetaToCloud();
  }

  function recordRecentTags(tagNames) {
    if (!tagNames || !tagNames.length) return;
    tagNames.forEach(name => {
      recentTags = [name, ...recentTags.filter(x => x !== name)];
    });
    if (recentTags.length > 60) recentTags = recentTags.slice(0, 60);
    localStorage.setItem(LS_PREFIX + "recentTags", JSON.stringify(recentTags));
    if (autoSyncEnabled && currentUser) syncMetaToCloud();
  }

  function initIndexedDB() {
    return new Promise((resolve, reject) => {
      if (db) return resolve();
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const idb = e.target.result;
        if (!idb.objectStoreNames.contains("memos")) {
          idb.createObjectStore("memos", { keyPath: "id" });
        }
      };
      req.onsuccess = (e) => { db = e.target.result; resolve(); };
      req.onerror = (e) => { console.error(e); reject(e); };
    });
  }

  function idbPutMemo(memo) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("memos", "readwrite");
      tx.objectStore("memos").put(memo);
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
  }

  function loadMemosFromIDB() {
    return new Promise((resolve) => {
      const tx = db.transaction("memos", "readonly");
      const req = tx.objectStore("memos").getAll();
      req.onsuccess = () => {
        memos = (req.result || []).filter(m => !m.deleted);
        resolve();
      };
    });
  }

  function getAllMemosFromIDBIncludingDeleted() {
    return new Promise((resolve) => {
      const tx = db.transaction("memos", "readonly");
      const req = tx.objectStore("memos").getAll();
      req.onsuccess = () => resolve(req.result || []);
    });
  }

  function initFirebase() {
    if (!window.firebase || !window.FIREBASE_CONFIG || window.FIREBASE_CONFIG.apiKey.includes("ここに")) {
      showAppShell(true);
      updateAuthUI(null, "ローカル動作中");
      bootAppData();
      return;
    }
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(window.FIREBASE_CONFIG);
      }
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();

      fbAuth.onAuthStateChanged(async (user) => {
        currentUser = user;
        if (user) {
          showAppShell(true);
          updateAuthUI(user, user.email);
          await bootAppData();
          if (autoSyncEnabled) await syncWithCloud();
          startAutoSyncTimers();
        } else {
          showAppShell(false);
          updateAuthUI(null, "未ログイン");
        }
      });
    } catch (e) {
      console.error(e);
      showAppShell(false);
    }
  }

  async function bootAppData() {
    renderTagPalette();
    await initIndexedDB();
    await loadMemosFromIDB();
    renderMemoList();
    updateConflictBadge();
  }

  function updateAuthUI(user, statusText) {
    const statusEl = document.getElementById("authStatus");
    const btnLogin = document.getElementById("btnLogin");
    const btnLogout = document.getElementById("btnLogout");
    if (statusEl) statusEl.textContent = statusText;
    if (btnLogin) btnLogin.style.display = user ? "none" : "inline-flex";
    if (btnLogout) btnLogout.style.display = user ? "inline-flex" : "none";
  }

  function startAutoSyncTimers() {
    if (syncTimer) clearInterval(syncTimer);
    syncTimer = setInterval(() => {
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    }, 5 * 60 * 1000);

    window.addEventListener("focus", () => {
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    });
    window.addEventListener("online", () => {
      if (autoSyncEnabled && currentUser) syncWithCloud(true);
    });
  }

  async function syncMetaWithCloud() {
    if (!fbDb || !currentUser || !navigator.onLine) return;
    try {
      const ref = fbDb.collection(COLLECTION_META).doc("tags");
      const snap = await ref.get();
      if (snap.exists) {
        const remote = snap.data();
        const remoteTime = remote.updatedAt || 0;
        if (remoteTime > tagsUpdatedAt) {
          if (Array.isArray(remote.categories)) {
            tagCategories = remote.categories;
            localStorage.setItem(LS_PREFIX + "tags", JSON.stringify(tagCategories));
          }
          if (Array.isArray(remote.dictRules)) {
            dictRules = remote.dictRules;
            localStorage.setItem(LS_PREFIX + "dict", JSON.stringify(dictRules));
          }
          if (Array.isArray(remote.recentTags)) {
            recentTags = remote.recentTags;
            localStorage.setItem(LS_PREFIX + "recentTags", JSON.stringify(recentTags));
          }
          tagsUpdatedAt = remoteTime;
          localStorage.setItem(LS_PREFIX + "tagsUpdatedAt", String(tagsUpdatedAt));
          renderTagPalette();
        } else if (tagsUpdatedAt > remoteTime) {
          await syncMetaToCloud();
        }
      } else {
        await syncMetaToCloud();
      }
    } catch (e) { console.error("Meta sync error:", e); }
  }

  async function syncMetaToCloud() {
    if (!fbDb || !currentUser || !navigator.onLine) return;
    try {
      await fbDb.collection(COLLECTION_META).doc("tags").set({
        categories: tagCategories,
        dictRules: dictRules,
        recentTags: recentTags,
        updatedAt: tagsUpdatedAt || Date.now()
      });
    } catch (e) { console.error(e); }
  }

  async function syncWithCloud(silent = false) {
    if (!fbDb || !currentUser) {
      if (!silent) toast("Googleログインするとクラウド同期できます");
      return;
    }
    if (!navigator.onLine) {
      if (!silent) toast("オフラインのため端末内に保存されています");
      return;
    }
    if (!silent) toast("同期中...");

    try {
      await syncMetaWithCloud();

      const col = fbDb.collection(COLLECTION_MEMOS);
      const allLocal = await getAllMemosFromIDBIncludingDeleted();
      const localMap = new Map(allLocal.map(m => [m.id, m]));

      let snap;
      if (lastSyncTime > 0) {
        snap = await col.where("updatedAt", ">", lastSyncTime).get();
      } else {
        snap = await col.get();
      }

      const now = Date.now();
      for (const doc of snap.docs) {
        const remote = doc.data();
        const local = localMap.get(remote.id);

        if (!local) {
          await idbPutMemo({ ...remote, dirty: false });
        } else if (local.dirty && local.updatedAt !== remote.updatedAt && local.text !== remote.text) {
          const conflictCopy = {
            ...local,
            id: "conflict_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            conflictOf: remote.id,
            updatedAt: now,
            dirty: true
          };
          await idbPutMemo(conflictCopy);
          await idbPutMemo({ ...remote, dirty: false });
        } else if (remote.updatedAt >= local.updatedAt) {
          await idbPutMemo({ ...remote, dirty: false });
        }
      }

      const latestLocal = await getAllMemosFromIDBIncludingDeleted();
      const dirtyList = latestLocal.filter(m => m.dirty);
      for (const m of dirtyList) {
        const payload = { ...m, dirty: false };
        await col.doc(m.id).set(payload);
        await idbPutMemo(payload);
      }

      lastSyncTime = Date.now();
      localStorage.setItem(LS_PREFIX + "lastSync", String(lastSyncTime));

      await loadMemosFromIDB();
      renderMemoList();
      updateConflictBadge();
      if (!silent) toast(`同期完了（送信:${dirtyList.length}件 / 受信:${snap.size}件）`);
    } catch (e) {
      console.error(e);
      if (!silent) toast("同期エラー: " + e.message);
    }
  }

  function updateSaveAlert() {
    const textarea = document.getElementById("memoInput");
    if (!textarea) return;
    const isAlert = textarea.value.trim().length >= 2;
    document.querySelectorAll(".save-alert-text").forEach(el => el.classList.toggle("active", isAlert));
    document.querySelectorAll(".btn-save-memo").forEach(btn => btn.classList.toggle("btn-save-alert", isAlert));
  }

  function setEditingUI(isEditing) {
    document.querySelectorAll(".btn-save-memo").forEach(btn => {
      btn.textContent = isEditing ? "💾 更新保存" : "💾 保存";
    });
    document.querySelectorAll(".btn-cancel-edit").forEach(btn => {
      btn.style.display = isEditing ? "inline-flex" : "none";
    });
  }

  async function saveMemo() {
    const textarea = document.getElementById("memoInput");
    const text = textarea.value.trim();
    if (!text) return toast("メモを入力してください");

    let tags = Array.from(composerSelectedTags);
    let refinedText = "";

    const useAiTag = IS_AI_VER && document.getElementById("chkAiTag")?.checked;
    const useAiRefine = IS_AI_VER && document.getElementById("chkAiRefine")?.checked;
    const useDict = document.getElementById("chkDictTag")?.checked;

    if (useDict && !useAiTag) {
      for (const rule of dictRules) {
        if (rule.keyword && text.includes(rule.keyword) && !tags.includes(rule.tagName)) {
          tags.push(rule.tagName);
        }
      }
    }

    if (IS_AI_VER && (useAiTag || useAiRefine) && window.AIEngine) {
      try {
        toast("AI処理中...");
        const allTagNames = getAllTagNames();
        const res = await window.AIEngine.processMemo({
          text,
          existingTags: tags,
          allTagNames,
          doTag: useAiTag,
          doRefine: useAiRefine
        });
        if (useAiTag && res.addedTags.length) {
          res.addedTags.forEach(t => { if (!tags.includes(t)) tags.push(t); });
        }
        if (useAiRefine) refinedText = res.refinedText || "";
      } catch (e) {
        alert("AI処理エラー（原文のまま保存します）:\n" + e.message);
      }
    }

    recordRecentTags(tags);

    const now = Date.now();
    if (editingMemoId) {
      const target = memos.find(m => m.id === editingMemoId);
      if (target) {
        target.text = text;
        if (refinedText) target.refinedText = refinedText;
        target.tags = tags;
        target.updatedAt = now;
        target.dirty = true;
        await idbPutMemo(target);
      }
      editingMemoId = null;
      setEditingUI(false);
      toast("メモを更新しました");
    } else {
      const newMemo = {
        id: "m_" + now + "_" + Math.random().toString(36).slice(2, 7),
        text,
        refinedText,
        tags,
        pinned: false,
        collapsed: false,
        deleted: false,
        createdAt: now,
        updatedAt: now,
        dirty: true
      };
      await idbPutMemo(newMemo);
      memos.unshift(newMemo);
      toast("保存しました");
    }

    textarea.value = "";
    textarea.style.height = "";
    updateSaveAlert();
    composerSelectedTags.clear();
    renderTagPalette();
    renderMemoList();

    if (autoSyncEnabled && currentUser && navigator.onLine) {
      syncWithCloud(true);
    }
  }

  function getAllTagNames() {
    const list = [];
    tagCategories.forEach(c => c.tags.forEach(t => list.push(t.name)));
    return list;
  }

  function getTagColor(tagName) {
    for (const c of tagCategories) {
      const found = c.tags.find(t => t.name === tagName);
      if (found) return found.color || c.color || "#3b82f6";
    }
    return "#64748b";
  }

  function getActiveTagsForDisplay() {
    if (activeCatId === "recent") {
      const allValid = new Set(getAllTagNames());
      return recentTags
        .filter(name => allValid.has(name))
        .slice(0, recentLimit)
        .map(name => ({ id: "rec_" + name, name, color: getTagColor(name) }));
    }
    const activeCat = tagCategories.find(c => c.id === activeCatId) || tagCategories[0];
    return activeCat ? activeCat.tags : [];
  }

  function renderSelectedTagsPreview() {
    const el = document.getElementById("selectedTagsPreview");
    if (!el) return;
    if (composerSelectedTags.size === 0) {
      el.innerHTML = '<span style="color:var(--text-sub);">選択中のタグ：なし</span>';
      return;
    }
    el.innerHTML = '<span style="color:var(--text-sub);margin-right:4px;">選択中:</span>';
    composerSelectedTags.forEach(tagName => {
      const chip = document.createElement("span");
      chip.className = "selected-tag-chip";
      chip.style.background = getTagColor(tagName);
      chip.textContent = tagName + " ×";
      chip.title = "クリックで解除";
      chip.onclick = () => {
        composerSelectedTags.delete(tagName);
        renderTagPalette();
      };
      el.appendChild(chip);
    });
  }

  function renderCategoryTabsInto(containerEl) {
    if (!containerEl) return;
    containerEl.innerHTML = "";
    const allTabs = [...tagCategories, { id: "recent", name: "🕒最近使ったタグ" }];
    allTabs.forEach(cat => {
      const btn = document.createElement("button");
      btn.className = "cat-tab" + (cat.id === activeCatId ? " active" : "");
      btn.textContent = cat.name;
      btn.onclick = () => { activeCatId = cat.id; renderTagPalette(); };
      containerEl.appendChild(btn);
    });
  }

  function renderTagPalette() {
    const tabsEl = document.getElementById("catTabs");
    const searchTabsEl = document.getElementById("searchCatTabs");
    const listEl = document.getElementById("composerTagList");
    const searchTagsEl = document.getElementById("searchTagList");
    if (!tabsEl || !listEl) return;

    renderCategoryTabsInto(tabsEl);
    renderCategoryTabsInto(searchTabsEl);
    renderSelectedTagsPreview();

    const displayTags = getActiveTagsForDisplay();
    const isRecent = (activeCatId === "recent");
    const activeCat = tagCategories.find(c => c.id === activeCatId);

    listEl.innerHTML = "";
    if (displayTags.length === 0 && isRecent) {
      listEl.innerHTML = '<span style="font-size:12px;color:var(--text-sub);">まだ最近使ったタグはありません</span>';
    } else {
      displayTags.forEach((tag, idx) => {
        const btn = document.createElement("button");
        btn.className = "tag-btn" + (composerSelectedTags.has(tag.name) ? " selected" : "");
        btn.textContent = tag.name;
        btn.draggable = !isRecent;
        btn.style.borderColor = tag.color;
        if (composerSelectedTags.has(tag.name)) btn.style.background = tag.color;

        btn.onclick = () => {
          if (composerSelectedTags.has(tag.name)) composerSelectedTags.delete(tag.name);
          else composerSelectedTags.add(tag.name);
          renderTagPalette();
        };

        if (!isRecent && activeCat) {
          btn.ondragstart = (e) => {
            e.dataTransfer.setData("text/plain", String(idx));
            btn.classList.add("dragging");
          };
          btn.ondragend = () => btn.classList.remove("dragging");
          btn.ondragover = (e) => e.preventDefault();
          btn.ondrop = (e) => {
            e.preventDefault();
            const fromIdx = Number(e.dataTransfer.getData("text/plain"));
            if (fromIdx === idx) return;
            const [moved] = activeCat.tags.splice(fromIdx, 1);
            activeCat.tags.splice(idx, 0, moved);
            saveLocalTags();
            renderTagPalette();
          };
        }
        listEl.appendChild(btn);
      });
    }

    if (searchTagsEl) {
      searchTagsEl.innerHTML = "";
      displayTags.forEach(tag => {
        const btn = document.createElement("button");
        const isInc = searchIncludeTags.has(tag.name);
        const isExc = searchExcludeTags.has(tag.name);
        btn.className = "tag-btn" + (isInc ? " selected" : "") + (isExc ? " excluded" : "");
        btn.textContent = (isExc ? "－" : "") + tag.name;
        btn.style.borderColor = tag.color;
        if (isInc) btn.style.background = tag.color;

        btn.onclick = () => {
          if (!isInc && !isExc) {
            searchIncludeTags.add(tag.name);
          } else if (isInc) {
            searchIncludeTags.delete(tag.name);
            searchExcludeTags.add(tag.name);
          } else {
            searchExcludeTags.delete(tag.name);
          }
          visibleLimit = 50;
          renderTagPalette();
          renderMemoList();
        };
        searchTagsEl.appendChild(btn);
      });
    }

    const summaryEl = document.getElementById("activeSearchTags");
    if (summaryEl) {
      const parts = [];
      searchIncludeTags.forEach(t => parts.push(`✅${t}`));
      searchExcludeTags.forEach(t => parts.push(`🚫${t}`));
      summaryEl.textContent = parts.length ? "絞り込み中: " + parts.join(" / ") : "";
    }
  }

  function getFilteredMemos() {
    const q = (document.getElementById("searchKeyword")?.value || "").trim().toLowerCase();
    const mode = document.getElementById("searchMode")?.value || "AND";
    const sortBy = document.getElementById("sortOrder")?.value || "created_desc";

    const filtered = memos.filter(m => {
      if (m.deleted) return false;
      const mTags = m.tags || [];

      for (const ex of searchExcludeTags) {
        if (mTags.includes(ex)) return false;
      }
      if (searchIncludeTags.size > 0) {
        if (mode === "AND") {
          for (const inc of searchIncludeTags) {
            if (!mTags.includes(inc)) return false;
          }
        } else {
          let hit = false;
          for (const inc of searchIncludeTags) {
            if (mTags.includes(inc)) { hit = true; break; }
          }
          if (!hit) return false;
        }
      }
      if (q) {
        const hay = ((m.text || "") + "\n" + (m.refinedText || "")).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === "created_asc") return a.createdAt - b.createdAt;
      if (sortBy === "updated_desc") return b.updatedAt - a.updatedAt;
      return b.createdAt - a.createdAt;
    });
    return filtered;
  }

  function renderMemoList() {
    const container = document.getElementById("memoList");
    const countEl = document.getElementById("memoCount");
    if (!container) return;

    const filtered = getFilteredMemos();
    if (countEl) countEl.textContent = `表示: ${filtered.length}件 / 全${memos.length}件`;

    container.innerHTML = "";
    const slice = filtered.slice(0, visibleLimit);

    slice.forEach(m => {
      const div = document.createElement("div");
      div.className = "memo-item" + (m.pinned ? " pinned" : "");

      const dateStr = new Date(m.createdAt).toLocaleString("ja-JP", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      const tagsHtml = (m.tags || []).map(t =>
        `<span class="memo-tag-badge" style="background:${getTagColor(t)}">${escapeHtml(t)}</span>`
      ).join("");

      const isFlagCollapsed = !!m.collapsed;
      const isTempExpanded = tempExpandedIds.has(m.id);
      const showClamped = isFlagCollapsed && !isTempExpanded;

      // 折りたたみフラグ操作ボタン（ONにする / フラグ解除する）
      // ※編集ボタンは必ず一番右に配置
      const foldFlagBtn = isFlagCollapsed
        ? `<button class="btn btn-sm" data-act="unfold_flag" data-id="${m.id}" title="折りたたみ設定を解除">📂畳み解除</button>`
        : `<button class="btn btn-sm" data-act="fold_flag" data-id="${m.id}" title="このメモを最初から6行折りたたみ表示にする">📁畳む</button>`;

      // 折りたたみフラグON時の、一時展開／再折りたたみトグルボタン（フラグは維持）
      const tempToggleHtml = isFlagCollapsed
        ? `<button class="btn-expand-toggle" data-act="temp_toggle" data-id="${m.id}">${isTempExpanded ? "▲ 6行に戻す（畳み設定は維持）" : "▼ 続きを読む（一時展開）"}</button>`
        : "";

      div.innerHTML = `
        <div class="memo-meta">
          <div>
            <input type="checkbox" class="memo-select-chk" data-id="${m.id}" ${selectedMemoIds.has(m.id) ? "checked" : ""}>
            <span>${m.pinned ? "📌 " : ""}${dateStr}</span>
            ${m.conflictOf ? '<span style="color:#dc2626;font-weight:bold;"> [競合コピー]</span>' : ""}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn btn-sm" data-act="pin" data-id="${m.id}">${m.pinned ? "ピン解除" : "📌"}</button>
            ${foldFlagBtn}
            <button class="btn btn-sm" data-act="copy" data-id="${m.id}">📋コピー</button>
            <button class="btn btn-sm" data-act="edit" data-id="${m.id}">✏️編集</button>
          </div>
        </div>
        <div class="memo-text ${showClamped ? "collapsed-6" : ""}">${escapeHtml(m.text)}</div>
        ${tempToggleHtml}
        ${m.refinedText ? `<div class="memo-refined"><strong>✨AI整形:</strong>\n${escapeHtml(m.refinedText)}</div>` : ""}
        <div class="memo-tags">
          <button class="btn btn-sm" data-act="del" data-id="${m.id}" title="このメモを削除">🗑️</button>
          ${tagsHtml}
        </div>
      `;
      container.appendChild(div);
    });

    if (filtered.length > visibleLimit) {
      const moreBtn = document.createElement("button");
      moreBtn.className = "btn";
      moreBtn.style.width = "100%";
      moreBtn.style.justifyContent = "center";
      moreBtn.textContent = `さらに表示（残り ${filtered.length - visibleLimit} 件）`;
      moreBtn.onclick = () => { visibleLimit += 50; renderMemoList(); };
      container.appendChild(moreBtn);
    }

    container.querySelectorAll(".memo-select-chk").forEach(chk => {
      chk.onchange = () => {
        if (chk.checked) selectedMemoIds.add(chk.dataset.id);
        else selectedMemoIds.delete(chk.dataset.id);
      };
    });
    container.querySelectorAll("button[data-act]").forEach(btn => {
      btn.onclick = () => handleMemoAction(btn.dataset.act, btn.dataset.id);
    });
  }

  async function handleMemoAction(act, id) {
    const m = memos.find(x => x.id === id);
    if (!m) return;

    if (act === "pin") {
      m.pinned = !m.pinned;
      m.updatedAt = Date.now();
      m.dirty = true;
      await idbPutMemo(m);
      renderMemoList();
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    } else if (act === "fold_flag") {
      m.collapsed = true;
      m.updatedAt = Date.now();
      m.dirty = true;
      tempExpandedIds.delete(id);
      await idbPutMemo(m);
      renderMemoList();
      toast("折りたたみ表示をONにしました（6行表示）");
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    } else if (act === "unfold_flag") {
      m.collapsed = false;
      m.updatedAt = Date.now();
      m.dirty = true;
      tempExpandedIds.delete(id);
      await idbPutMemo(m);
      renderMemoList();
      toast("折りたたみ設定を解除しました");
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    } else if (act === "temp_toggle") {
      if (tempExpandedIds.has(id)) tempExpandedIds.delete(id);
      else tempExpandedIds.add(id);
      renderMemoList();
    } else if (act === "copy") {
      const txt = formatMemoForCopy(m, "both");
      await navigator.clipboard.writeText(txt);
      toast("メモをコピーしました");
    } else if (act === "edit") {
      editingMemoId = m.id;
      const textarea = document.getElementById("memoInput");
      textarea.value = m.text;
      textarea.style.height = "auto";
      textarea.style.height = Math.max(90, textarea.scrollHeight + 12) + "px";
      composerSelectedTags = new Set(m.tags || []);
      setEditingUI(true);
      updateSaveAlert();
      renderTagPalette();
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }, 150);
    } else if (act === "del") {
      if (!confirm("このメモを削除しますか？")) return;
      m.deleted = true;
      m.updatedAt = Date.now();
      m.dirty = true;
      await idbPutMemo(m);
      memos = memos.filter(x => x.id !== id);
      selectedMemoIds.delete(id);
      renderMemoList();
      updateConflictBadge();
      toast("削除しました");
      if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
    }
  }

  function formatMemoForCopy(m, mode) {
    const tags = (m.tags || []).join(" ");
    let out = "";
    if (mode === "raw") out = m.text;
    else if (mode === "refined") out = m.refinedText || m.text;
    else out = m.refinedText ? `${m.text}\n[AI整形]\n${m.refinedText}` : m.text;
    return `${out}\n${tags ? "タグ: " + tags : ""}`.trim();
  }

  function openCopyModal(targetList) {
    if (!targetList.length) return toast("コピー対象のメモがありません");
    window._copyTargets = targetList;
    document.getElementById("copyModal").classList.add("open");
    buildCopyChunks();
  }

  function buildCopyChunks() {
    const list = window._copyTargets || [];
    const mode = document.getElementById("copyContentMode").value;
    const maxChars = Number(document.getElementById("copyChunkSize").value) || 10000;
    const grid = document.getElementById("copyChunkButtons");
    const info = document.getElementById("copyInfo");

    const chunks = [];
    let current = "";
    for (const m of list) {
      const block = formatMemoForCopy(m, mode) + "\n\n---\n\n";
      if (current.length + block.length > maxChars && current.length > 0) {
        chunks.push(current.trim());
        current = block;
      } else {
        current += block;
      }
    }
    if (current.trim()) chunks.push(current.trim());

    const totalChars = chunks.reduce((s, c) => s + c.length, 0);
    info.textContent = `対象: ${list.length}件 / 合計約 ${totalChars.toLocaleString()}文字 → ${chunks.length}個に分割`;

    grid.innerHTML = "";
    chunks.forEach((chunkText, i) => {
      const btn = document.createElement("button");
      btn.className = "btn chunk-btn";
      btn.textContent = `📋 ${i + 1}/${chunks.length} をコピー (${chunkText.length.toLocaleString()}文字)`;
      btn.onclick = async () => {
        await navigator.clipboard.writeText(chunkText);
        btn.classList.add("copied");
        toast(`${i + 1}/${chunks.length} をコピーしました`);
      };
      grid.appendChild(btn);
    });
  }

  function updateConflictBadge() {
    const conflicts = memos.filter(m => m.conflictOf && !m.deleted);
    const btn = document.getElementById("btnShowConflicts");
    if (!btn) return;
    if (conflicts.length > 0) {
      btn.style.display = "inline-flex";
      btn.textContent = `⚠️ 競合あり (${conflicts.length}件)`;
    } else {
      btn.style.display = "none";
    }
  }

  function openConflictModal() {
    const conflicts = memos.filter(m => m.conflictOf && !m.deleted);
    const body = document.getElementById("conflictListBody");
    body.innerHTML = "";
    if (!conflicts.length) {
      body.innerHTML = "<p>競合メモはありません。</p>";
    } else {
      conflicts.forEach(c => {
        const orig = memos.find(m => m.id === c.conflictOf);
        const wrap = document.createElement("div");
        wrap.className = "conflict-pair";
        wrap.innerHTML = `
          <div class="card">
            <strong>クラウド版（元メモ）</strong>
            <div class="memo-text" style="margin-top:6px;">${orig ? escapeHtml(orig.text) : "(削除済み)"}</div>
            ${orig ? `<button class="btn btn-danger btn-sm" data-del="${orig.id}" data-keep="${c.id}">こちらを削除して右を残す</button>` : ""}
          </div>
          <div class="card">
            <strong>端末版（競合コピー）</strong>
            <div class="memo-text" style="margin-top:6px;">${escapeHtml(c.text)}</div>
            <button class="btn btn-danger btn-sm" data-del="${c.id}">こちらを削除（解決）</button>
          </div>
        `;
        body.appendChild(wrap);
      });

      body.querySelectorAll("button[data-del]").forEach(btn => {
        btn.onclick = async () => {
          const delId = btn.dataset.del;
          const keepId = btn.dataset.keep;
          const delM = memos.find(m => m.id === delId);
          if (delM) {
            delM.deleted = true; delM.updatedAt = Date.now(); delM.dirty = true;
            await idbPutMemo(delM);
          }
          if (keepId) {
            const keepM = memos.find(m => m.id === keepId);
            if (keepM) {
              delete keepM.conflictOf; keepM.updatedAt = Date.now(); keepM.dirty = true;
              await idbPutMemo(keepM);
            }
          }
          await loadMemosFromIDB();
          renderMemoList();
          updateConflictBadge();
          openConflictModal();
          toast("競合を整理しました");
        };
      });
    }
    document.getElementById("conflictModal").classList.add("open");
  }

  function handleWebShareTarget() {
    const params = new URLSearchParams(window.location.search);
    const sharedText = [params.get("title"), params.get("text"), params.get("url")].filter(Boolean).join("\n");
    if (sharedText) {
      const input = document.getElementById("memoInput");
      if (input) {
        input.value = sharedText;
        updateSaveAlert();
      }
      history.replaceState({}, "", window.location.pathname);
      toast("共有テキストを入力欄にセットしました");
    }
  }

  async function runBulkImport(rawText, delimiter) {
    const parts = rawText.split(delimiter).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return toast("取り込むテキストがありません");
    const now = Date.now();
    for (let i = 0; i < parts.length; i++) {
      const m = {
        id: "m_" + (now + i) + "_" + Math.random().toString(36).slice(2, 6),
        text: parts[i],
        refinedText: "",
        tags: [],
        pinned: false,
        collapsed: false,
        deleted: false,
        createdAt: now + i,
        updatedAt: now + i,
        dirty: true
      };
      for (const rule of dictRules) {
        if (rule.keyword && m.text.includes(rule.keyword) && !m.tags.includes(rule.tagName)) {
          m.tags.push(rule.tagName);
        }
      }
      await idbPutMemo(m);
      memos.unshift(m);
    }
    renderMemoList();
    toast(`${parts.length}件のメモを一括取り込みしました`);
    if (autoSyncEnabled && currentUser && navigator.onLine) syncWithCloud(true);
  }

  function openSettingsModal() {
    renderTagManager();
    renderDictManager();
    const recInput = document.getElementById("recentLimitInput");
    if (recInput) recInput.value = String(recentLimit);

    if (IS_AI_VER && window.AIEngine) {
      const cfg = window.AIEngine.getConfig();
      document.getElementById("aiProvider").value = cfg.provider;
      document.getElementById("aiGeminiKeyType").value = cfg.geminiKeyType;
      document.getElementById("aiGeminiFreeKey").value = cfg.geminiFreeKey;
      document.getElementById("aiGeminiPaidKey").value = cfg.geminiPaidKey;
      document.getElementById("aiGeminiModel").value = cfg.geminiModel;
      document.getElementById("aiCompatUrl").value = cfg.compatUrl;
      document.getElementById("aiCompatKey").value = cfg.compatKey;
      document.getElementById("aiCompatModel").value = cfg.compatModel;
    }
    document.getElementById("settingsModal").classList.add("open");
  }

  function renderTagManager() {
    const sel = document.getElementById("newTagCat");
    const list = document.getElementById("tagManagerList");
    sel.innerHTML = tagCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");

    list.innerHTML = "";
    tagCategories.forEach(cat => {
      const h = document.createElement("div");
      h.style.cssText = "display:flex;align-items:center;gap:6px;margin:10px 0 4px;";
      h.innerHTML = `
        <input type="text" value="${escapeHtml(cat.name)}" style="font-weight:700;padding:2px 6px;border:1px solid var(--border);border-radius:4px;font-size:13px;">
        <button class="btn btn-sm">グループ名保存</button>
      `;
      const nameInput = h.querySelector("input");
      h.querySelector("button").onclick = () => {
        const newName = nameInput.value.trim();
        if (!newName) return;
        cat.name = newName;
        saveLocalTags();
        renderTagPalette();
        renderTagManager();
        toast(`グループ名を「${newName}」に変更しました`);
      };
      list.appendChild(h);

      const wrap = document.createElement("div");
      wrap.style.display = "flex";
      wrap.style.flexWrap = "wrap";
      wrap.style.gap = "6px";
      cat.tags.forEach((t, idx) => {
        const item = document.createElement("span");
        item.style.cssText = "display:inline-flex;align-items:center;gap:4px;border:1px solid #ccc;padding:2px 6px;border-radius:12px;font-size:12px;";
        item.innerHTML = `
          <input type="color" value="${t.color}" style="width:18px;height:18px;border:none;padding:0;cursor:pointer;">
          <span>${escapeHtml(t.name)}</span>
          <button style="border:none;background:none;color:#cf222e;cursor:pointer;font-weight:bold;">×</button>
        `;
        item.querySelector("input").onchange = (e) => {
          t.color = e.target.value;
          saveLocalTags();
          renderTagPalette();
          renderMemoList();
        };
        item.querySelector("button").onclick = () => {
          if (!confirm(`タグ「${t.name}」を削除しますか？`)) return;
          cat.tags.splice(idx, 1);
          saveLocalTags();
          renderTagPalette();
          renderTagManager();
        };
        wrap.appendChild(item);
      });
      list.appendChild(wrap);
    });
  }

  function renderDictManager() {
    const list = document.getElementById("dictList");
    list.innerHTML = "";
    dictRules.forEach((r, i) => {
      const div = document.createElement("div");
      div.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #eee;";
      div.innerHTML = `<span>「${escapeHtml(r.keyword)}」 → <strong>${escapeHtml(r.tagName)}</strong></span>
        <button class="btn btn-sm btn-danger">削除</button>`;
      div.querySelector("button").onclick = () => {
        dictRules.splice(i, 1);
        saveLocalDict();
        renderDictManager();
      };
      list.appendChild(div);
    });
  }

  function downloadFile(filename, content, mime = "application/json") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function escapeHtml(str) {
    return (str || "").replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]));
  }

  function doGoogleLogin() {
    if (!fbAuth) return toast("先にfirebase-config.jsを設定してください");
    fbAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(e => alert(e.message));
  }

  function bindUIEvents() {
    const memoInput = document.getElementById("memoInput");
    memoInput.addEventListener("input", updateSaveAlert);
    memoInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") saveMemo();
    });

    // 3か所の保存ボタン＆キャンセルボタンすべてにイベントを紐付け
    document.querySelectorAll(".btn-save-memo").forEach(btn => {
      btn.onclick = saveMemo;
    });
    document.querySelectorAll(".btn-cancel-edit").forEach(btn => {
      btn.onclick = () => {
        editingMemoId = null;
        memoInput.value = "";
        memoInput.style.height = "";
        updateSaveAlert();
        composerSelectedTags.clear();
        setEditingUI(false);
        renderTagPalette();
      };
    });

    const btnScrollTop = document.getElementById("btnScrollTop");
    window.addEventListener("scroll", () => {
      if (window.scrollY > 220) btnScrollTop.classList.add("visible");
      else btnScrollTop.classList.remove("visible");
    });
    btnScrollTop.onclick = () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => {
        memoInput.focus();
      }, 200);
    };

    if (IS_AI_VER) {
      const chkAiTag = document.getElementById("chkAiTag");
      const chkDictTag = document.getElementById("chkDictTag");
      if (chkAiTag && chkDictTag) {
        chkAiTag.onchange = () => {
          if (chkAiTag.checked) chkDictTag.checked = false;
        };
      }
    }

    document.getElementById("searchKeyword").oninput = () => { visibleLimit = 50; renderMemoList(); };
    document.getElementById("searchMode").onchange = renderMemoList;
    document.getElementById("sortOrder").onchange = renderMemoList;
    document.getElementById("btnClearSearch").onclick = () => {
      document.getElementById("searchKeyword").value = "";
      searchIncludeTags.clear();
      searchExcludeTags.clear();
      renderTagPalette();
      renderMemoList();
    };

    document.getElementById("btnCopyFiltered").onclick = () => openCopyModal(getFilteredMemos());
    document.getElementById("btnCopySelected").onclick = () => {
      const list = memos.filter(m => selectedMemoIds.has(m.id));
      openCopyModal(list);
    };
    document.getElementById("copyContentMode").onchange = buildCopyChunks;
    document.getElementById("copyChunkSize").onchange = buildCopyChunks;

    document.getElementById("chkAutoSync").onchange = (e) => {
      autoSyncEnabled = e.target.checked;
      localStorage.setItem(LS_PREFIX + "autoSync", String(autoSyncEnabled));
      toast(autoSyncEnabled ? "自動同期ON" : "自動同期OFF（手動同期のみ）");
    };
    document.getElementById("btnManualSync").onclick = () => syncWithCloud(false);
    document.getElementById("btnLogin").onclick = doGoogleLogin;
    document.getElementById("btnGuestLogin").onclick = doGoogleLogin;
    document.getElementById("btnLogout").onclick = () => fbAuth?.signOut();
    document.getElementById("btnShowConflicts").onclick = openConflictModal;

    document.getElementById("btnOpenImport").onclick = () => document.getElementById("importModal").classList.add("open");
    document.getElementById("btnOpenSettings").onclick = openSettingsModal;
    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.onclick = () => btn.closest(".modal-backdrop").classList.remove("open");
    });

    document.getElementById("btnSaveRecentLimit").onclick = () => {
      const val = Math.max(5, Math.min(60, Number(document.getElementById("recentLimitInput").value) || 30));
      recentLimit = val;
      localStorage.setItem(LS_PREFIX + "recentLimit", String(val));
      renderTagPalette();
      toast(`最近使ったタグの表示数を ${val}件 に変更しました`);
    };

    document.getElementById("btnRunBulkImport").onclick = () => {
      const txt = document.getElementById("bulkImportText").value;
      const delim = document.getElementById("bulkDelimiter").value || "---";
      runBulkImport(txt, delim);
      document.getElementById("bulkImportText").value = "";
      document.getElementById("importModal").classList.remove("open");
    };
    const dropZone = document.getElementById("fileDropZone");
    dropZone.ondragover = (e) => { e.preventDefault(); dropZone.style.opacity = "0.7"; };
    dropZone.ondragleave = () => { dropZone.style.opacity = "1"; };
    dropZone.ondrop = (e) => {
      e.preventDefault();
      dropZone.style.opacity = "1";
      const file = e.dataTransfer.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById("bulkImportText").value = reader.result;
        toast("ファイルを読み込みました。内容を確認して取り込みを押してください");
      };
      reader.readAsText(file);
    };

    document.getElementById("btnAddTag").onclick = () => {
      const catId = document.getElementById("newTagCat").value;
      const name = document.getElementById("newTagName").value.trim();
      const color = document.getElementById("newTagColor").value;
      if (!name) return;
      const cat = tagCategories.find(c => c.id === catId);
      if (cat) {
        cat.tags.push({ id: "t_" + Date.now(), name, color });
        saveLocalTags();
        document.getElementById("newTagName").value = "";
        renderTagPalette();
        renderTagManager();
        toast("タグを追加しました（クラウドにも同期されます）");
      }
    };

    document.getElementById("btnAddDict").onclick = () => {
      const kw = document.getElementById("dictKeyword").value.trim();
      const tn = document.getElementById("dictTagName").value.trim();
      if (!kw || !tn) return;
      dictRules.push({ keyword: kw, tagName: tn });
      saveLocalDict();
      document.getElementById("dictKeyword").value = "";
      document.getElementById("dictTagName").value = "";
      renderDictManager();
    };

    document.getElementById("btnExportTags").onclick = () => {
      downloadFile(`tags_${MODE}.json`, JSON.stringify({ tagCategories, dictRules, recentTags }, null, 2));
    };
    document.getElementById("fileImportTags").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const data = JSON.parse(r.result);
        if (data.tagCategories) tagCategories = data.tagCategories;
        if (data.dictRules) dictRules = data.dictRules;
        if (data.recentTags) recentTags = data.recentTags;
        saveLocalTags();
        saveLocalDict();
        renderTagPalette();
        renderTagManager();
        renderDictManager();
        toast("タグ・辞書設定を読み込みました");
      };
      r.readAsText(f);
    };

    document.getElementById("btnBackupJson").onclick = () => {
      downloadFile(`backup_${MODE}_${new Date().toISOString().slice(0,10)}.json`,
        JSON.stringify({ memos, tagCategories, dictRules, recentTags }, null, 2));
    };
    document.getElementById("btnBackupTxt").onclick = () => {
      const txt = memos.map(m => formatMemoForCopy(m, "both")).join("\n\n====================\n\n");
      downloadFile(`backup_${MODE}_${new Date().toISOString().slice(0,10)}.txt`, txt, "text/plain");
    };
    document.getElementById("fileRestoreJson").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        const data = JSON.parse(r.result);
        if (Array.isArray(data.memos)) {
          for (const m of data.memos) {
            await idbPutMemo({ ...m, dirty: true });
          }
          await loadMemosFromIDB();
          renderMemoList();
          toast(`${data.memos.length}件のメモを復元しました`);
        }
      };
      r.readAsText(f);
    };

    if (IS_AI_VER && window.AIEngine) {
      document.getElementById("btnSaveAiConfig").onclick = () => {
        window.AIEngine.saveConfig({
          provider: document.getElementById("aiProvider").value,
          geminiKeyType: document.getElementById("aiGeminiKeyType").value,
          geminiFreeKey: document.getElementById("aiGeminiFreeKey").value.trim(),
          geminiPaidKey: document.getElementById("aiGeminiPaidKey").value.trim(),
          geminiModel: document.getElementById("aiGeminiModel").value.trim() || "gemini-2.5-flash",
          compatUrl: document.getElementById("aiCompatUrl").value.trim(),
          compatKey: document.getElementById("aiCompatKey").value.trim(),
          compatModel: document.getElementById("aiCompatModel").value.trim()
        });
        toast("AI設定を保存しました");
      };
    }
  }
})();
