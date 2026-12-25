// 1. Визначаємо або генеруємо ID кімнати в URL
const urlParams = new URLSearchParams(window.location.search);
let roomId = urlParams.get("room");
if (!roomId) {
  roomId = Math.random().toString(36).slice(2, 8);
  const nextUrl = `${window.location.pathname}?room=${roomId}`;
  window.history.replaceState({}, "", nextUrl);
}

const storedNick = localStorage.getItem("wt_nick") || `User_${Math.floor(100 + Math.random() * 900)}`;
const nickInput = document.getElementById("nickInput");
nickInput.value = storedNick;

// Налаштування в localStorage (Апдейт 1.0)
const settingsKey = "wt_settings_v1";
const wtSettings = Object.assign(
  {
    theme: "xmas",
    showSeconds: true,
    fsPopups: true,
    animations: true
  },
  JSON.parse(localStorage.getItem(settingsKey) || "{}")
);

const themeSelect = document.getElementById("themeSelect");
const toggleSeconds = document.getElementById("toggleSeconds");
const toggleFsPopups = document.getElementById("toggleFsPopups");
const toggleAnimations = document.getElementById("toggleAnimations");

function applyWtSettings() {
  document.body.dataset.theme = wtSettings.theme;
  document.body.classList.toggle("hide-fs-popups", !wtSettings.fsPopups);
  document.body.classList.toggle("reduce-motion", !wtSettings.animations);
  localStorage.setItem(settingsKey, JSON.stringify(wtSettings));

  if (themeSelect) themeSelect.value = wtSettings.theme;
  if (toggleSeconds) toggleSeconds.checked = wtSettings.showSeconds;
  if (toggleFsPopups) toggleFsPopups.checked = wtSettings.fsPopups;
  if (toggleAnimations) toggleAnimations.checked = wtSettings.animations;
}

themeSelect?.addEventListener("change", (e) => {
  wtSettings.theme = e.target.value;
  applyWtSettings();
});
toggleSeconds?.addEventListener("change", (e) => {
  wtSettings.showSeconds = e.target.checked;
  applyWtSettings();
});
toggleFsPopups?.addEventListener("change", (e) => {
  wtSettings.fsPopups = e.target.checked;
  applyWtSettings();
});
toggleAnimations?.addEventListener("change", (e) => {
  wtSettings.animations = e.target.checked;
  applyWtSettings();
});
applyWtSettings();

function formatChatTime(ts = Date.now()) {
  return new Intl.DateTimeFormat("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
    second: wtSettings.showSeconds ? "2-digit" : undefined
  }).format(new Date(ts));
}

const fsChatOverlay = document.getElementById("fsChatOverlay");
function pushFsToast(author, text, ts = Date.now()) {
  if (!wtSettings.fsPopups || !fsChatOverlay) return;
  const el = document.createElement("div");
  el.className = "fs-toast";
  el.textContent = `${formatChatTime(ts)} · ${author}: ${text}`;
  fsChatOverlay.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

// Трекінг відсутності (30+ сек поза вкладкою -> тост при поверненні на Play)
let hiddenAt = null;
let awaitingReturnPlay = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = Date.now();
  } else {
    if (hiddenAt && Date.now() - hiddenAt >= 30_000) {
      awaitingReturnPlay = true;
    }
    hiddenAt = null;
  }
});

const socket = io({
  query: {
    room: roomId,
    nick: storedNick
  }
});

function emitReturnedPlayIfNeeded() {
  if (!awaitingReturnPlay) return;
  awaitingReturnPlay = false;
  socket.emit("player:returned_play");
}

nickInput.addEventListener("change", () => {
  const val = nickInput.value.trim() || "Гість";
  localStorage.setItem("wt_nick", val);
  socket.emit("nick:update", { nick: val });
});

// DOM-елементи
const emptyState = document.getElementById("emptyState");
const htmlVideo = document.getElementById("htmlVideo");
const ytPlayerContainer = document.getElementById("ytPlayerContainer");
const urlInput = document.getElementById("urlInput");
const loadUrlBtn = document.getElementById("loadUrlBtn");
const localFileInput = document.getElementById("localFileInput");
const copyLinkBtn = document.getElementById("copyLinkBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const syncPlayBtn = document.getElementById("syncPlayBtn");
const syncPauseBtn = document.getElementById("syncPauseBtn");
const forceSyncBtn = document.getElementById("forceSyncBtn");
const syncStatus = document.getElementById("syncStatus");
const reactionsLayer = document.getElementById("reactionsLayer");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const usersBtn = document.getElementById("usersBtn");
const closeUsersBtn = document.getElementById("closeUsersBtn");
const usersDrawer = document.getElementById("usersDrawer");
const usersList = document.getElementById("usersList");
const settingsBtn = document.getElementById("settingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const settingsModal = document.getElementById("settingsModal");

// Перемикач вкладок (Кіно / Музика / Ігри)
const tabBtns = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    tabBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    tabPanels.forEach((panel) => {
      const match = panel.dataset.panel === target;
      panel.hidden = !match;
      panel.classList.toggle("active", match);
    });
  });
});

// Дровер учасників і модалка налаштувань
usersBtn?.addEventListener("click", () => {
  if (usersDrawer) usersDrawer.hidden = false;
});
closeUsersBtn?.addEventListener("click", () => {
  if (usersDrawer) usersDrawer.hidden = true;
});
usersDrawer?.addEventListener("click", (e) => {
  if (e.target === usersDrawer) usersDrawer.hidden = true;
});

settingsBtn?.addEventListener("click", () => {
  if (settingsModal) settingsModal.hidden = false;
});
closeSettingsBtn?.addEventListener("click", () => {
  if (settingsModal) settingsModal.hidden = true;
});
settingsModal?.addEventListener("click", (e) => {
  if (e.target === settingsModal) settingsModal.hidden = true;
});

// Fullscreen по контейнеру сцени
fullscreenBtn?.addEventListener("click", async () => {
  const stage = document.getElementById("stageWrapper");
  if (!stage) return;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      await (stage.requestFullscreen?.() || stage.webkitRequestFullscreen?.());
    } else {
      await (document.exitFullscreen?.() || document.webkitExitFullscreen?.());
    }
  } catch (_) {}
});

let currentSource = { type: "none", value: "", meta: "" };
let isRemoteAction = false;
let ytPlayer = null;
let ytReady = false;
let pendingYtSource = null;
let hlsInstance = null;
let localObjectUrl = null;

// --- Допоміжні функції для джерел відео ---
function extractYouTubeId(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace("/", "").split("/")[0] || null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const parts = u.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
      if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
    }
  } catch (_) {
    return null;
  }
  return null;
}

function detectSourceFromUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return { type: "youtube", value: ytId, meta: trimmed };
  }

  return { type: "direct", value: trimmed, meta: trimmed };
}

// --- Підключення YouTube IFrame API ---
const ytScript = document.createElement("script");
ytScript.src = "https://www.youtube.com/iframe_api";
document.head.appendChild(ytScript);

window.onYouTubeIframeAPIReady = function () {
  ytReady = true;
  if (pendingYtSource) {
    createOrLoadYouTube(pendingYtSource.value, 0, false);
    pendingYtSource = null;
  }
};

function createOrLoadYouTube(videoId, startSec = 0, autoPlay = false) {
  if (!ytReady) {
    pendingYtSource = { value: videoId };
    return;
  }

  if (!ytPlayer) {
    ytPlayer = new YT.Player("ytPlayerContainer", {
      height: "100%",
      width: "100%",
      videoId,
      playerVars: {
        playsinline: 1,
        rel: 0,
        start: Math.floor(startSec)
      },
      events: {
        onReady: (event) => {
          if (startSec > 0) event.target.seekTo(startSec, true);
          if (autoPlay) event.target.playVideo();
        },
        onStateChange: (event) => {
          if (isRemoteAction) return;
          const t = event.target.getCurrentTime ? event.target.getCurrentTime() : 0;
          if (event.data === YT.PlayerState.PLAYING) {
            emitReturnedPlayIfNeeded();
            socket.emit("player:play", { currentTime: t });
          } else if (event.data === YT.PlayerState.PAUSED) {
            socket.emit("player:pause", { currentTime: t });
          }
        }
      }
    });
  } else {
    isRemoteAction = true;
    if (autoPlay) {
      ytPlayer.loadVideoById({ videoId, startSeconds: startSec });
    } else {
      ytPlayer.cueVideoById({ videoId, startSeconds: startSec });
    }
    setTimeout(() => {
      isRemoteAction = false;
    }, 300);
  }
}

// --- Уніфікований інтерфейс керування активним плеєром ---
function applySource(source, startTime = 0, shouldPlay = false) {
  currentSource = source;
  emptyState.style.display = "none";

  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }

  if (source.type === "youtube") {
    htmlVideo.style.display = "none";
    htmlVideo.pause();
    ytPlayerContainer.style.display = "block";
    createOrLoadYouTube(source.value, startTime, shouldPlay);
    return;
  }

  if (source.type === "direct" || source.type === "local") {
    ytPlayerContainer.style.display = "none";
    if (ytPlayer && ytPlayer.pauseVideo) {
      isRemoteAction = true;
      ytPlayer.pauseVideo();
      setTimeout(() => (isRemoteAction = false), 200);
    }
    htmlVideo.style.display = "block";

    const srcUrl = source.type === "local" ? localObjectUrl : source.value;
    if (!srcUrl) {
      syncStatus.textContent = `Оберіть локальний файл: ${source.meta || "відео"}`;
      return;
    }

    const isHls = source.type === "direct" && /\.m3u8(\?|$)/i.test(srcUrl);
    if (isHls && window.Hls && window.Hls.isSupported()) {
      hlsInstance = new window.Hls();
      hlsInstance.loadSource(srcUrl);
      hlsInstance.attachMedia(htmlVideo);
    } else {
      htmlVideo.src = srcUrl;
    }

    htmlVideo.currentTime = startTime;
    if (shouldPlay) {
      htmlVideo.play().catch(() => {});
    }
  }
}

function getPlayerTime() {
  if (currentSource.type === "youtube" && ytPlayer && ytPlayer.getCurrentTime) {
    return ytPlayer.getCurrentTime() || 0;
  }
  if (currentSource.type === "direct" || currentSource.type === "local") {
    return htmlVideo.currentTime || 0;
  }
  return 0;
}

function setPlayerTime(sec) {
  isRemoteAction = true;
  if (currentSource.type === "youtube" && ytPlayer && ytPlayer.seekTo) {
    ytPlayer.seekTo(sec, true);
  } else if (currentSource.type === "direct" || currentSource.type === "local") {
    htmlVideo.currentTime = sec;
  }
  setTimeout(() => {
    isRemoteAction = false;
  }, 250);
}

function playPlayer() {
  isRemoteAction = true;
  if (currentSource.type === "youtube" && ytPlayer && ytPlayer.playVideo) {
    ytPlayer.playVideo();
  } else if (currentSource.type === "direct" || currentSource.type === "local") {
    htmlVideo.play().catch(() => {});
  }
  setTimeout(() => {
    isRemoteAction = false;
  }, 250);
}

function pausePlayer() {
  isRemoteAction = true;
  if (currentSource.type === "youtube" && ytPlayer && ytPlayer.pauseVideo) {
    ytPlayer.pauseVideo();
  } else if (currentSource.type === "direct" || currentSource.type === "local") {
    htmlVideo.pause();
  }
  setTimeout(() => {
    isRemoteAction = false;
  }, 250);
}

function setPlayerPlaybackRate(rate) {
  if (currentSource.type === "youtube" && ytPlayer && ytPlayer.setPlaybackRate) {
    ytPlayer.setPlaybackRate(rate);
  } else if (currentSource.type === "direct" || currentSource.type === "local") {
    htmlVideo.playbackRate = rate;
  }
}

// --- Локальні події HTML5 <video> ---
htmlVideo.addEventListener("play", () => {
  if (isRemoteAction) return;
  emitReturnedPlayIfNeeded();
  socket.emit("player:play", { currentTime: htmlVideo.currentTime });
});

htmlVideo.addEventListener("pause", () => {
  if (isRemoteAction) return;
  socket.emit("player:pause", { currentTime: htmlVideo.currentTime });
});

htmlVideo.addEventListener("seeked", () => {
  if (isRemoteAction) return;
  socket.emit("player:seek", {
    currentTime: htmlVideo.currentTime,
    isPlaying: !htmlVideo.paused
  });
});

// --- Кнопки керування та завантаження ---
loadUrlBtn.addEventListener("click", () => {
  const parsed = detectSourceFromUrl(urlInput.value);
  if (!parsed) return;
  socket.emit("media:change", { source: parsed });
});

localFileInput.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  if (localObjectUrl) {
    URL.revokeObjectURL(localObjectUrl);
  }
  localObjectUrl = URL.createObjectURL(file);

  const source = {
    type: "local",
    value: "",
    meta: file.name
  };

  applySource(source, 0, false);
  socket.emit("media:change", { source });
});

syncPlayBtn.addEventListener("click", () => {
  const t = getPlayerTime();
  emitReturnedPlayIfNeeded();
  playPlayer();
  socket.emit("player:play", { currentTime: t });
});

syncPauseBtn.addEventListener("click", () => {
  const t = getPlayerTime();
  pausePlayer();
  socket.emit("player:pause", { currentTime: t });
});

// --- Плавна корекція розсинхрону через playbackRate ---
function reconcileWithTarget(targetTime, isPlaying) {
  if (currentSource.type === "none") return;

  const localTime = getPlayerTime();
  const diff = targetTime - localTime;
  const absDiff = Math.abs(diff);

  if (isPlaying) {
    playPlayer();
  } else {
    pausePlayer();
    setPlayerPlaybackRate(1.0);
  }

  if (absDiff > 1.8) {
    setPlayerPlaybackRate(1.0);
    setPlayerTime(targetTime);
    syncStatus.textContent = `Корекція: стрибок (${diff > 0 ? "+" : ""}${diff.toFixed(2)}с)`;
    return;
  }

  if (isPlaying && absDiff > 0.15) {
    const rate = diff > 0 ? 1.06 : 0.94;
    setPlayerPlaybackRate(rate);
    syncStatus.textContent = `Підтягування швидкості ${rate}x (Δ ${diff.toFixed(2)}с)`;
  } else {
    setPlayerPlaybackRate(1.0);
    syncStatus.textContent = `Синхронізовано (Δ ${diff.toFixed(2)}с)`;
  }
}

forceSyncBtn.addEventListener("click", () => {
  socket.emit("player:heartbeat", {
    currentTime: getPlayerTime(),
    isPlaying:
      currentSource.type === "youtube" && ytPlayer && ytPlayer.getPlayerState
        ? ytPlayer.getPlayerState() === YT.PlayerState.PLAYING
        : !htmlVideo.paused
  });
  syncStatus.textContent = "Запит синхронізації надіслано";
});

setInterval(() => {
  if (currentSource.type === "none") return;
  const playing =
    currentSource.type === "youtube" && ytPlayer && ytPlayer.getPlayerState
      ? ytPlayer.getPlayerState() === YT.PlayerState.PLAYING
      : !htmlVideo.paused;

  if (playing) {
    socket.emit("player:heartbeat", {
      currentTime: getPlayerTime(),
      isPlaying: true
    });
  }
}, 2500);

// --- Socket.IO події ---
socket.on("room:state", (state) => {
  syncStatus.textContent = `Кімната: ${state.roomId}`;
  if (state.source && state.source.type !== "none") {
    applySource(state.source, state.currentTime, state.isPlaying);
  }
});

socket.on("room:users", (users = []) => {
  if (!usersList) return;
  usersList.innerHTML = "";
  users.forEach((u) => {
    const li = document.createElement("li");
    const nameSpan = document.createElement("span");
    nameSpan.textContent = u.nick || "Гість";
    const statusSpan = document.createElement("span");
    statusSpan.textContent = u.online ? "онлайн" : "офлайн";
    li.append(nameSpan, statusSpan);
    usersList.appendChild(li);
  });
});

socket.on("room:toast", ({ text, ts }) => {
  appendSystemMessage(text, ts);
  pushFsToast("Кімната", text, ts);
});

socket.on("media:change", ({ source, isPlaying, currentTime, by }) => {
  appendSystemMessage(`${by} змінив відео: ${source.meta || source.value}`);
  applySource(source, currentTime, isPlaying);
});

socket.on("player:play", ({ currentTime, updatedAt, by }) => {
  const expectedNow = currentTime + Math.max(0, (Date.now() - updatedAt) / 1000);
  syncStatus.textContent = `Play від ${by}`;
  reconcileWithTarget(expectedNow, true);
});

socket.on("player:pause", ({ currentTime, by }) => {
  syncStatus.textContent = `Pause від ${by}`;
  setPlayerTime(currentTime);
  pausePlayer();
  setPlayerPlaybackRate(1.0);
});

socket.on("player:seek", ({ currentTime, isPlaying, updatedAt, by }) => {
  const expectedNow = isPlaying
    ? currentTime + Math.max(0, (Date.now() - updatedAt) / 1000)
    : currentTime;
  syncStatus.textContent = `Перемотування від ${by}`;
  setPlayerTime(expectedNow);
  if (isPlaying) playPlayer();
  else pausePlayer();
});

socket.on("player:sync_tick", ({ currentTime, isPlaying, updatedAt }) => {
  const expectedNow = isPlaying
    ? currentTime + Math.max(0, (Date.now() - updatedAt) / 1000)
    : currentTime;
  reconcileWithTarget(expectedNow, isPlaying);
});

// --- Чат ---
function appendChatMessage(author, text, ts = Date.now()) {
  const div = document.createElement("div");
  div.className = "chat-msg";

  const timeSpan = document.createElement("span");
  timeSpan.className = "time";
  timeSpan.textContent = formatChatTime(ts);

  const authorSpan = document.createElement("span");
  authorSpan.className = "author";
  authorSpan.textContent = `${author}:`;

  const textSpan = document.createElement("span");
  textSpan.textContent = text;

  div.append(timeSpan, authorSpan, textSpan);
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  pushFsToast(author, text, ts);
}

function appendSystemMessage(text, ts = Date.now()) {
  const div = document.createElement("div");
  div.className = "chat-system";
  div.textContent = `${formatChatTime(ts)} · ${text}`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  socket.emit("chat:message", { text });
  chatInput.value = "";
});

socket.on("chat:message", ({ author, text, ts }) => {
  appendChatMessage(author, text, ts);
});

socket.on("chat:system", ({ text, ts }) => {
  appendSystemMessage(text, ts);
});

// --- Літаючі реакції ---
document.querySelectorAll(".reaction-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    socket.emit("reaction:send", { emoji: btn.dataset.emoji });
  });
});

socket.on("reaction:show", ({ emoji, by }) => {
  const el = document.createElement("div");
  el.className = "floating-reaction";
  el.textContent = emoji;
  el.style.left = `${8 + Math.random() * 84}%`;
  reactionsLayer.appendChild(el);
  setTimeout(() => el.remove(), 2500);

  if (by) {
    pushFsToast(by, emoji);
  }
});

// --- Копіювання лінку кімнати ---
copyLinkBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copyLinkBtn.textContent = "Скопійовано!";
    setTimeout(() => {
      copyLinkBtn.textContent = "Скопіювати лінк кімнати";
    }, 1500);
  } catch (_) {
    prompt("Скопіюй посилання:", window.location.href);
  }
});
