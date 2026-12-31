const urlInput = document.getElementById("urlInput");
const pasteBtn = document.getElementById("pasteBtn");
const summarizeBtn = document.getElementById("summarizeBtn");
const toggleManualBtn = document.getElementById("toggleManualBtn");
const manualTextInput = document.getElementById("manualTextInput");
const errorBox = document.getElementById("errorBox");
const loadingBox = document.getElementById("loadingBox");
const resultCard = document.getElementById("resultCard");
const sourceBadge = document.getElementById("sourceBadge");
const resultTitle = document.getElementById("resultTitle");
const resultLink = document.getElementById("resultLink");
const resultTldr = document.getElementById("resultTldr");
const resultBullets = document.getElementById("resultBullets");
const resultTimestamp = document.getElementById("resultTimestamp");
const speakBtn = document.getElementById("speakBtn");
const copyBtn = document.getElementById("copyBtn");
const historySection = document.getElementById("historySection");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const toggleSettingsBtn = document.getElementById("toggleSettingsBtn");
const settingsPanel = document.getElementById("settingsPanel");
const apiKeyInput = document.getElementById("apiKeyInput");
const modelInput = document.getElementById("modelInput");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const settingsStatus = document.getElementById("settingsStatus");

const botOverlay = document.getElementById("botOverlay");
const botScene = document.getElementById("botScene");
const botRig = document.getElementById("botRig");
const botLegLeft = document.getElementById("botLegLeft");
const botLegRight = document.getElementById("botLegRight");
const botTail = document.getElementById("botTail");
const botHead = document.getElementById("botHead");
const star1 = document.querySelector(".star-1");
const star2 = document.querySelector(".star-2");
const star3 = document.querySelector(".star-3");

const STORAGE_KEY_API = "linkpulse_pwa_gemini_key";
const STORAGE_KEY_MODEL = "linkpulse_pwa_gemini_model";
const STORAGE_KEY_SEEN = "linkpulse_pwa_seen_v1";
const STORAGE_KEY_HISTORY = "linkpulse_pwa_history_v1";

let detailLevel = "concise";
let summaryTarget = "video";
let lastSummary = null;
let botZone = "top";
let userPinned = false;
let pinnedPos = { x: 245, y: 34 };
let dizzyTimer = null;
let angryTimer = null;
let isSpeaking = false;
let wordPulseTimer = null;
let wordBeat = 0;

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  isSpeaking = false;
  clearInterval(wordPulseTimer);
  botOverlay?.classList.remove("is-word-pulse");
  if (speakBtn) speakBtn.textContent = "🔊 Explain";
}

function triggerAngry(recoverMood = "curious") {
  if (!botOverlay) return;
  botOverlay.dataset.mood = "angry";
  clearTimeout(angryTimer);
  angryTimer = setTimeout(() => {
    if (botOverlay.dataset.mood === "angry") {
      botOverlay.dataset.mood = recoverMood;
    }
  }, 2600);
}

function setBotMood(mood) {
  if (!botOverlay) return;
  botOverlay.dataset.mood = mood;
  if (mood === "thinking") {
    botZone = "link";
  } else if (mood === "cheerful" || mood === "disappointed" || mood === "error" || mood === "speaking") {
    botZone = "bottom";
  } else if (mood === "greeting" || mood === "curious") {
    botZone = "top";
  }
}

// Free-floating 2D spring physics + greeting wave + stay-where-dropped + dizzy stars
(function initFloatingBotPhysics() {
  if (!botOverlay || !botRig || !botScene) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let viewW = window.innerWidth || 400;
  let viewH = window.innerHeight || 700;
  let posX = Math.max(180, Math.min(viewW - 92, viewW * 0.62));
  let posY = reducedMotion ? 38 : -36;
  let velX = 0;
  let velY = 0;
  let tilt = 0;
  let spinAngle = 0;
  let spinVel = 0;
  let spinEnergy = 0;
  let dragging = false;
  let dragOffset = { x: 0, y: 0 };
  let preDragMood = "greeting";
  let pointer = { x: viewW * 0.5, y: viewH * 0.3, vx: 0, vy: 0, lastX: viewW * 0.5, lastY: viewH * 0.3 };
  let t = 0;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function syncViewBox() {
    viewW = Math.max(300, window.innerWidth || 400);
    viewH = Math.max(400, window.innerHeight || 700);
    botScene.setAttribute("viewBox", `0 0 ${viewW} ${viewH}`);
  }
  syncViewBox();
  window.addEventListener("resize", syncViewBox);

  function getTargetPosition() {
    if (userPinned) {
      return {
        x: clamp(pinnedPos.x, 36, viewW - 36),
        y: clamp(pinnedPos.y, 44, viewH - 44),
        lookTargetX: pointer.x,
        lookTargetY: pointer.y,
      };
    }

    const urlRect = urlInput?.getBoundingClientRect();
    if (botZone === "link" && urlRect && urlRect.width > 0) {
      return {
        x: clamp(urlRect.left + 44, 44, viewW - 110),
        y: clamp(urlRect.bottom + 34, 80, viewH - 60),
        lookTargetX: urlRect.left + urlRect.width * 0.5,
        lookTargetY: urlRect.top + urlRect.height * 0.5,
      };
    }
    if (botZone === "bottom") {
      const roamX = reducedMotion
        ? viewW - 56
        : viewW * 0.5 + Math.sin(t * 0.55) * (viewW * 0.34);
      return {
        x: clamp(roamX, 46, viewW - 46),
        y: viewH - 46,
        lookTargetX: pointer.x,
        lookTargetY: pointer.y,
      };
    }
    return {
      x: clamp(viewW * 0.62, 180, viewW - 92),
      y: 38,
      lookTargetX: urlRect ? urlRect.left + urlRect.width * 0.45 : pointer.x,
      lookTargetY: urlRect ? urlRect.top + urlRect.height * 0.5 : pointer.y,
    };
  }

  function scheduleBlink() {
    const delay = 2500 + Math.random() * 3000;
    setTimeout(() => {
      const m = botOverlay.dataset.mood;
      if (m !== "cheerful" && m !== "disappointed" && m !== "dizzy") {
        botOverlay.classList.add("is-blinking");
        setTimeout(() => botOverlay.classList.remove("is-blinking"), 130);
      }
      scheduleBlink();
    }, delay);
  }
  if (!reducedMotion) scheduleBlink();

  window.addEventListener("pointermove", (e) => {
    pointer.vx = e.clientX - pointer.lastX;
    pointer.vy = e.clientY - pointer.lastY;
    pointer.lastX = e.clientX;
    pointer.lastY = e.clientY;
    pointer.x = e.clientX;
    pointer.y = e.clientY;

    if (dragging) {
      const nextX = clamp(e.clientX - dragOffset.x, 36, viewW - 36);
      const nextY = clamp(e.clientY - dragOffset.y, 44, viewH - 44);
      const speed = Math.hypot(pointer.vx, pointer.vy);
      // Smooth whole-body pull lean (no spinning-toy rotation on normal grab!)
      tilt = clamp(pointer.vx * 0.85, -16, 16);
      if (!reducedMotion && speed > 28) {
        spinEnergy += speed * 0.45;
        if (spinEnergy > 240 && botOverlay.dataset.mood !== "dizzy") {
          botOverlay.dataset.mood = "dizzy";
          clearTimeout(dizzyTimer);
        }
      }
      posX = nextX;
      posY = nextY;
      velX = 0;
      velY = 0;
    }
  });

  botRig.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dragging = true;
    spinEnergy = 0;
    if (isSpeaking) {
      stopSpeaking();
      preDragMood = "angry";
      botOverlay.dataset.mood = "angry";
    } else if (botOverlay.dataset.mood !== "dizzy") {
      preDragMood = botOverlay.dataset.mood || "greeting";
      botOverlay.dataset.mood = "strained";
    }
    dragOffset.x = e.clientX - posX;
    dragOffset.y = e.clientY - posY;
  });

  botRig.addEventListener("dblclick", () => {
    userPinned = false;
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    userPinned = true;
    pinnedPos = { x: posX, y: posY };

    if (botOverlay.dataset.mood === "dizzy" || spinEnergy > 240) {
      botOverlay.dataset.mood = "dizzy";
      clearTimeout(dizzyTimer);
      dizzyTimer = setTimeout(() => {
        if (!dragging && botOverlay.dataset.mood === "dizzy") {
          botOverlay.dataset.mood = preDragMood === "strained" ? "curious" : preDragMood;
        }
      }, 3200);
    } else if (preDragMood === "angry" || botOverlay.dataset.mood === "angry") {
      triggerAngry("curious");
    } else {
      botOverlay.dataset.mood = preDragMood === "strained" ? "curious" : preDragMood;
    }
    spinEnergy = 0;
  });

  function tick() {
    t += 0.016;
    const target = getTargetPosition();

    if (!dragging) {
      if (reducedMotion) {
        posX = target.x;
        posY = target.y;
        tilt = 0;
        spinAngle = 0;
        spinVel = 0;
      } else {
        const fx = (target.x - posX) * 0.075;
        const fy = (target.y - posY) * 0.075;
        velX = (velX + fx) * 0.80;
        velY = (velY + fy) * 0.80;
        posX += velX;
        posY += velY;
        tilt = clamp(velX * 2.2, -16, 16);

        spinVel *= 0.90;
        spinAngle = (spinAngle + spinVel) % 360;
        if (Math.abs(spinVel) < 0.4) {
          const norm = ((spinAngle + 540) % 360) - 180;
          spinAngle = norm * 0.86;
        }
      }
    } else if (!reducedMotion) {
      tilt *= 0.85;
    }

    const hoverX = reducedMotion ? 0 : Math.sin(t * 1.4) * 2.0;
    const speakBob = isSpeaking && !reducedMotion ? Math.sin(wordBeat * 1.7) * 3.5 : 0;
    const hoverY = (reducedMotion ? 0 : Math.sin(t * 2.3) * 3.0) + speakBob;
    botRig.setAttribute(
      "transform",
      `translate(${(posX + hoverX).toFixed(1)}, ${(posY + hoverY).toFixed(1)}) rotate(${(tilt + spinAngle).toFixed(1)})`
    );

    if (botOverlay.dataset.mood === "dizzy" && star1 && star2 && star3) {
      [star1, star2, star3].forEach((star, idx) => {
        const phase = t * 4.5 + (idx * Math.PI * 2) / 3;
        const sx = Math.cos(phase) * 24;
        const sy = -42 + Math.sin(phase) * 6.5;
        const scale = 0.75 + 0.3 * Math.sin(phase);
        star.setAttribute(
          "transform",
          `translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) scale(${scale.toFixed(2)})`
        );
      });
    }

    if (!reducedMotion) {
      const lag = clamp(-velX * 3.5 - tilt * 0.6, -22, 22);
      const legWave = Math.sin(t * 2.5) * 3;
      botLegLeft?.setAttribute("transform", `rotate(${(lag + legWave).toFixed(1)})`);
      botLegRight?.setAttribute("transform", `rotate(${(lag - legWave).toFixed(1)})`);
      botTail?.setAttribute("transform", `rotate(${(lag * 1.35).toFixed(1)})`);
      if (isSpeaking) {
        const gesture = Math.sin(t * 9) * 10;
        document.getElementById("botArmLeft")?.setAttribute("transform", `rotate(${gesture.toFixed(1)})`);
        document.getElementById("botArmRight")?.setAttribute("transform", `rotate(${(-gesture).toFixed(1)})`);
      } else {
        document.getElementById("botArmLeft")?.removeAttribute("transform");
        document.getElementById("botArmRight")?.removeAttribute("transform");
      }
    }

    const mood = botOverlay.dataset.mood;
    const pupils = document.querySelectorAll(".pupil-track");
    let lookX = 0;
    let lookY = 0;

    if (mood === "greeting") {
      lookX = clamp((pointer.x - posX) * 0.008, -1.6, 1.6);
      lookY = clamp((pointer.y - posY) * 0.008, -1.2, 1.2);
    } else {
      const isThinking = mood === "thinking";
      const scanOffset = isThinking ? Math.sin(t * 5.5) * 1.4 : 0;
      lookX = clamp((target.lookTargetX - posX) * 0.014 + scanOffset, -2.2, 2.2);
      lookY = clamp((target.lookTargetY - posY) * 0.014, -1.6, 2.2);
    }

    pupils.forEach((p) => {
      p.setAttribute("transform", `translate(${lookX.toFixed(2)}, ${lookY.toFixed(2)})`);
    });

    if (botHead && mood !== "disappointed") {
      botHead.style.transform = `rotate(${(lookX * 2.4).toFixed(1)}deg)`;
    } else if (botHead) {
      botHead.style.transform = "";
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();

// Register Service Worker & handle Android Share Target params
document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  const savedKey = localStorage.getItem(STORAGE_KEY_API) || "";
  const savedModel = localStorage.getItem(STORAGE_KEY_MODEL) || "";
  if (savedKey) apiKeyInput.value = savedKey;
  if (savedModel) modelInput.value = savedModel;
  if (!savedKey) settingsPanel.classList.remove("hidden");

  // Check if opened via Android Share Sheet (?url=... or ?text=...)
  const params = new URLSearchParams(window.location.search);
  const sharedRaw = params.get("url") || params.get("text") || "";
  const match = sharedRaw.match(/https?:\/\/[^\s]+/i);
  if (match) {
    urlInput.value = match[0];
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  renderHistory();
  setBotMood("greeting");
});

toggleSettingsBtn.addEventListener("click", () => {
  settingsPanel.classList.toggle("hidden");
});

saveSettingsBtn.addEventListener("click", () => {
  localStorage.setItem(STORAGE_KEY_API, apiKeyInput.value.trim());
  localStorage.setItem(STORAGE_KEY_MODEL, modelInput.value.trim());
  settingsStatus.textContent = "Saved!";
  setTimeout(() => {
    settingsStatus.textContent = "";
    settingsPanel.classList.add("hidden");
  }, 900);
});

pasteBtn.addEventListener("click", async () => {
  try {
    const clip = await navigator.clipboard.readText();
    const match = clip.match(/https?:\/\/[^\s]+/i);
    if (match) urlInput.value = match[0];
    else if (clip.trim()) urlInput.value = clip.trim();
  } catch {
    urlInput.focus();
  }
  if (urlInput.value.trim()) {
    const seen = hasBeenSummarizedBefore(urlInput.value, summaryTarget);
    setBotMood(seen ? "disappointed" : "curious");
  } else {
    setBotMood("curious");
  }
});

toggleManualBtn.addEventListener("click", () => {
  manualTextInput.classList.toggle("hidden");
});

document.querySelectorAll(".depth-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".depth-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    detailLevel = btn.dataset.depth || "concise";
  });
});

document.querySelectorAll(".target-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".target-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    summaryTarget = btn.dataset.target || "video";
  });
});

function makeHistoryKey(rawUrl, targetMode) {
  const cleanUrl = (rawUrl || "").trim().split("#")[0].replace(/\/$/, "");
  return `${targetMode}::${cleanUrl}`;
}

function hasBeenSummarizedBefore(rawUrl, targetMode) {
  try {
    const seen = JSON.parse(localStorage.getItem(STORAGE_KEY_SEEN) || "{}");
    return Boolean(seen[makeHistoryKey(rawUrl, targetMode)]?.count);
  } catch {
    return false;
  }
}

function markSummarized(rawUrl, targetMode) {
  try {
    const seen = JSON.parse(localStorage.getItem(STORAGE_KEY_SEEN) || "{}");
    const key = makeHistoryKey(rawUrl, targetMode);
    const prev = seen[key]?.count || 0;
    seen[key] = { count: prev + 1, lastAt: Date.now() };
    localStorage.setItem(STORAGE_KEY_SEEN, JSON.stringify(seen));
    return prev > 0;
  } catch {
    return false;
  }
}

function detectSourceType(url) {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com") || lower.includes("instagr.am")) return "instagram";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube";
  if (lower.includes("x.com") || lower.includes("twitter.com")) return "x";
  if (lower.includes("reddit.com") || lower.includes("redd.it")) return "reddit";
  return "article";
}

function extractYouTubeId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return parsed.pathname.split("/").filter(Boolean)[0] || null;
    if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
    const m = parsed.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

async function extractLinkContent(targetUrl) {
  const parsed = new URL(targetUrl);
  const host = parsed.hostname.toLowerCase();

  if (host.includes("youtube.com") || host.includes("youtu.be")) {
    const vid = extractYouTubeId(targetUrl);
    const watchUrl = vid ? `https://www.youtube.com/watch?v=${vid}` : targetUrl;
    let title = watchUrl;
    try {
      const oe = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`);
      if (oe.ok) {
        const d = await oe.json();
        title = d.title || watchUrl;
      }
    } catch {}
    return { title, text: `Video Title: ${title}`, youtubeUri: watchUrl };
  }

  if (host.includes("x.com") || host.includes("twitter.com")) {
    const fx = await fetch(`https://api.fxtwitter.com${parsed.pathname}`);
    if (fx.ok) {
      const d = await fx.json();
      const tweet = d?.tweet;
      if (tweet?.text) {
        const handle = tweet.author?.screen_name || "";
        return {
          title: handle ? `Post by @${handle}` : "X Post",
          text: `Author: ${tweet.author?.name || ""} (@${handle})\n\n${tweet.text}`,
        };
      }
    }
  }

  if (host.includes("reddit.com")) {
    try {
      const r = await fetch(`https://www.reddit.com${parsed.pathname.replace(/\/$/, "")}.json`);
      if (r.ok) {
        const payload = await r.json();
        const post = payload?.[0]?.data?.children?.[0]?.data;
        if (post?.title) {
          return {
            title: post.title,
            text: `${post.subreddit_name_prefixed || ""} | ${post.title}\n\n${post.selftext || ""}`,
          };
        }
      }
    } catch {}
  }

  // CORS-friendly reader for articles & public pages
  const jinaUrl = `https://r.jina.ai/${targetUrl}`;
  const resp = await fetch(jinaUrl);
  if (!resp.ok) {
    throw new Error(
      "Could not fetch this link from the mobile browser (it may require login). Paste the caption/text manually below."
    );
  }
  const text = (await resp.text()).trim();
  if (!text || text.length < 40 || text.includes("Create an account or log in to Instagram")) {
    throw new Error(
      "This link requires login (common on Instagram). Copy the caption/text and paste it below to summarize."
    );
  }
  return { title: targetUrl, text: text.slice(0, 30000) };
}

async function summarizeWithGemini({ apiKey, preferredModel, url, sourceType, rawTitle, content, youtubeUri, targetMode }) {
  const bulletGuidance =
    detailLevel === "concise"
      ? "3 to 5 concise bullet-point key takeaways"
      : "6 to 9 detailed bullet-point key takeaways";
  const tldrGuidance = detailLevel === "concise" ? "1 to 2 sentences" : "3 to 4 sentences";

  const focusInstruction =
    targetMode === "video"
      ? "FOCUS ONLY ON THE VIDEO/AUDIO CONTENT (what is spoken, demonstrated, or shown). Ignore surrounding post descriptions."
      : targetMode === "description"
      ? "FOCUS ONLY ON THE WRITTEN DESCRIPTION / CAPTION / ARTICLE TEXT."
      : "Summarize both the video/audio content and the description/caption together.";

  const prompt = `You are an expert content analyst and summarizer.
Summarize this ${sourceType} link according to focus mode: ${targetMode.toUpperCase()}.
Return ONLY valid JSON with keys: "title" (string), "tldr" (string), "key_takeaways" (array of strings).

Source URL: ${url}
Original Title: ${rawTitle}

Rules:
1. ${focusInstruction}
2. List every specific step, alternative, tool, or takeaway concretely—no vague meta-summaries.
3. "title": Clear informative title.
4. "tldr": Crisp TL;DR in ${tldrGuidance}.
5. "key_takeaways": ${bulletGuidance}.

${content ? `Content:\n"""\n${content}\n"""` : ""}`;

  const parts = [];
  if (youtubeUri && (targetMode === "video" || targetMode === "both")) {
    parts.push({ fileData: { fileUri: youtubeUri } });
  }
  parts.push({ text: prompt });

  const candidateModels = [
    preferredModel || "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-2.5-flash-lite",
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let data = null;
  let lastError = "Gemini API request failed.";

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
        }),
      });
      const body = await res.json();
      if (res.ok) {
        data = body;
        break;
      }
      lastError = body?.error?.message || `HTTP ${res.status}`;
      const isTransient =
        res.status === 503 || res.status === 429 || /high demand|overloaded|try again/i.test(lastError);
      if (isTransient && attempt === 0) {
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      break;
    }
    if (data) break;
  }

  if (!data) throw new Error(lastError);

  const parsed = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
  const now = new Date();
  return {
    url,
    source_type: `${sourceType} • ${youtubeUri ? "youtube video" : "text/reader"}`,
    title: parsed.title || rawTitle,
    tldr: parsed.tldr || "",
    key_takeaways: Array.isArray(parsed.key_takeaways) ? parsed.key_takeaways : [],
    timestamp: now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }),
  };
}

function renderSummary(summary) {
  lastSummary = summary;
  sourceBadge.textContent = summary.source_type || "link";
  resultTitle.textContent = summary.title;
  resultLink.textContent = summary.url;
  resultLink.href = summary.url;
  resultTldr.textContent = summary.tldr;
  resultBullets.innerHTML = "";
  (summary.key_takeaways || []).forEach((pt) => {
    const li = document.createElement("li");
    li.textContent = pt;
    resultBullets.appendChild(li);
  });
  resultTimestamp.textContent = `Summarized on ${summary.timestamp}`;
  resultCard.classList.remove("hidden");
}

function saveToHistory(summary) {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || "[]");
    const next = [summary, ...list.filter((x) => x.url !== summary.url)].slice(0, 12);
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
    renderHistory();
  } catch {}
}

function renderHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || "[]");
    if (!list.length) {
      historySection.classList.add("hidden");
      return;
    }
    historySection.classList.remove("hidden");
    historyList.innerHTML = "";
    list.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.innerHTML = `<div class="history-item-title"></div><div class="history-item-meta"></div>`;
      btn.querySelector(".history-item-title").textContent = item.title;
      btn.querySelector(".history-item-meta").textContent = `${item.source_type} • ${item.timestamp}`;
      btn.addEventListener("click", () => {
        urlInput.value = item.url;
        renderSummary(item);
      });
      historyList.appendChild(btn);
    });
  } catch {}
}

clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY_HISTORY);
  renderHistory();
});

summarizeBtn.addEventListener("click", async () => {
  errorBox.classList.add("hidden");
  const targetUrl = urlInput.value.trim();
  if (!targetUrl) {
    errorBox.textContent = "Please enter or paste a valid URL.";
    errorBox.classList.remove("hidden");
    return;
  }

  const apiKey = (localStorage.getItem(STORAGE_KEY_API) || "").trim();
  const preferredModel = (localStorage.getItem(STORAGE_KEY_MODEL) || "").trim();
  if (!apiKey) {
    settingsPanel.classList.remove("hidden");
    errorBox.textContent = "Please add your Gemini API Key in Settings (⚙) first.";
    errorBox.classList.remove("hidden");
    return;
  }

  summarizeBtn.disabled = true;
  loadingBox.classList.remove("hidden");
  resultCard.classList.add("hidden");
  setBotMood("thinking");

  try {
    const sourceType = detectSourceType(targetUrl);
    const manual = manualTextInput.value.trim();
    const extracted = manual
      ? { title: targetUrl, text: manual, youtubeUri: "" }
      : await extractLinkContent(targetUrl);

    const summary = await summarizeWithGemini({
      apiKey,
      preferredModel,
      url: targetUrl,
      sourceType,
      rawTitle: extracted.title,
      content: extracted.text,
      youtubeUri: extracted.youtubeUri || "",
      targetMode: summaryTarget,
    });

    renderSummary(summary);
    saveToHistory(summary);
    const isRepeat = markSummarized(targetUrl, summaryTarget);
    setBotMood(isRepeat ? "disappointed" : "cheerful");
  } catch (err) {
    errorBox.textContent = err.message || "Failed to summarize link.";
    errorBox.classList.remove("hidden");
    manualTextInput.classList.remove("hidden");
    setBotMood("error");
  } finally {
    summarizeBtn.disabled = false;
    loadingBox.classList.add("hidden");
  }
});

copyBtn.addEventListener("click", async () => {
  if (!lastSummary) return;
  const bullets = (lastSummary.key_takeaways || []).map((b) => `- ${b}`).join("\n");
  const md = `# ${lastSummary.title}\n\n**Source:** ${lastSummary.url}\n\n## TL;DR\n${lastSummary.tldr}\n\n## Key Takeaways\n${bullets}\n\n---\n*Summarized on ${lastSummary.timestamp}*`;
  await navigator.clipboard.writeText(md);
  copyBtn.textContent = "Copied!";
  setTimeout(() => {
    copyBtn.textContent = "Copy Markdown";
  }, 1800);
});

speakBtn?.addEventListener("click", () => {
  if (!lastSummary) return;
  if (!("speechSynthesis" in window)) {
    errorBox.textContent = "Voice explanation is not supported in this browser.";
    errorBox.classList.remove("hidden");
    return;
  }
  if (isSpeaking) {
    stopSpeaking();
    setBotMood("curious");
    return;
  }

  window.speechSynthesis.cancel();
  const bulletsText = (lastSummary.key_takeaways || []).join(". ");
  const script = `${lastSummary.title}. ${lastSummary.tldr}. Key takeaways: ${bulletsText}`;
  const utterance = new SpeechSynthesisUtterance(script);
  utterance.rate = 1.02;
  utterance.pitch = 1.05;

  isSpeaking = true;
  speakBtn.textContent = "⏹ Stop";
  setBotMood("speaking");

  const pulseWord = () => {
    wordBeat += 1;
    botOverlay?.classList.add("is-word-pulse");
    setTimeout(() => botOverlay?.classList.remove("is-word-pulse"), 110);
  };

  utterance.onboundary = () => pulseWord();
  wordPulseTimer = setInterval(() => {
    if (isSpeaking) pulseWord();
  }, 240);

  utterance.onend = () => {
    isSpeaking = false;
    clearInterval(wordPulseTimer);
    botOverlay?.classList.remove("is-word-pulse");
    speakBtn.textContent = "🔊 Explain";
    if (botOverlay?.dataset.mood === "speaking") {
      setBotMood("cheerful");
    }
  };

  utterance.onerror = () => stopSpeaking();
  window.speechSynthesis.speak(utterance);
});
