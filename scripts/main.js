/* =========================================================
 *  金銀帝國 — 前台邏輯
 *  - 讀取 content.js 預設內容，套用後台（localStorage）修改值
 *  - 商品分頁、圖片放大、視差傾斜
 * ========================================================= */

const STORAGE_KEY = "goldSiteContentKnowledgeV2";
const DAILY_METAL_PRICE_KEY = "goldSiteDailyMetalPricesUsdOzV1";
const PUBLIC_PROFILE_IMAGE = "assets/store-profile.png";
const TROY_OUNCE_GRAMS = 31.1034768;
const METAL_PRICE_ENDPOINTS = {
  gold: "https://api.gold-api.com/price/XAU",
  silver: "https://api.gold-api.com/price/XAG",
  platinum: "https://api.gold-api.com/price/XPT",
};
const OLD_BRAND_TEXT = [
  ["\u76df\u5409\u8cb4\u91d1\u5c6c", "金銀帝國"],
  ["\u9673\u76df\u5409\uff0c", "金銀帝國，"],
  ["\u76df\u5409\u7684\u539f\u5247", "金銀帝國的原則"]
];

/* ---------- 內容讀取與合併 ---------- */
function deepMerge(base, override) {
  if (Array.isArray(base)) return Array.isArray(override) ? override : base;
  if (base && typeof base === "object") {
    const out = { ...base };
    if (override && typeof override === "object") {
      Object.keys(override).forEach((k) => {
        out[k] = k in base ? deepMerge(base[k], override[k]) : override[k];
      });
    }
    return out;
  }
  return override === undefined ? base : override;
}

function getContent() {
  const defaults = window.SITE_DEFAULT_CONTENT || {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const migratedBrand = migrateOldBrandText(saved);
      const migratedImages = migratePublicProfileImage(saved);
      if (migratedBrand || migratedImages) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      return deepMerge(defaults, saved);
    }
  } catch (e) {
    console.warn("讀取後台內容失敗，使用預設值", e);
  }
  return defaults;
}

function migratePublicProfileImage(content) {
  let changed = false;
  if (content && content.hero && !content.hero.image) {
    content.hero.image = PUBLIC_PROFILE_IMAGE;
    changed = true;
  }
  if (content && content.profile && !content.profile.image) {
    content.profile.image = PUBLIC_PROFILE_IMAGE;
    changed = true;
  }
  return changed;
}

function migrateOldBrandText(value) {
  let changed = false;
  const walk = (node) => {
    if (typeof node === "string") {
      let next = node;
      OLD_BRAND_TEXT.forEach(([from, to]) => {
        next = next.split(from).join(to);
      });
      return next;
    }
    if (Array.isArray(node)) {
      node.forEach((item, i) => {
        const next = walk(item);
        if (next !== item) {
          node[i] = next;
          changed = true;
        }
      });
      return node;
    }
    if (node && typeof node === "object") {
      Object.keys(node).forEach((key) => {
        const next = walk(node[key]);
        if (next !== node[key]) {
          node[key] = next;
          changed = true;
        }
      });
    }
    return node;
  };
  walk(value);
  return changed;
}

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function nl2br(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}

/* ---------- 套用內容 ---------- */
function applyContent(c) {
  // 純文字 / 連結繫結
  document.querySelectorAll("[data-text]").forEach((el) => {
    const v = getPath(c, el.dataset.text);
    if (v != null && v !== "") el.textContent = v;
  });
  document.querySelectorAll("[data-href]").forEach((el) => {
    const v = getPath(c, el.dataset.href);
    if (v) el.setAttribute("href", v);
  });
  document.querySelectorAll("[data-bg-href]").forEach((el) => {
    const v = getPath(c, el.dataset.bgHref);
    if (v) el.setAttribute("href", v);
  });

  setMedia("heroMedia", c.hero && c.hero.image, "專業形象照", "可於後台上傳西裝站立形象照");
  setMedia("profileMedia", c.profile && c.profile.image, "負責人形象照", "可於後台上傳人物形象照");

  renderPrices(c.prices);
  setupDailyMetalPrices(c.prices);
  renderTrust(c.trust);
  renderIntro(c.intro);
  renderProducts(c.products, c.social);
  renderScenarios(c.scenarios);
  renderProfileExtras(c.profile);
  renderWhy(c.why);
  renderFaq(c.faq);
  renderContact(c.contact, c.social);
  renderFormOptions(c.quote);
  renderFooter(c);

  if (document.getElementById("productGrid")) {
    document.title = (c.brand && c.brand.name ? c.brand.name + "｜" : "") + "台南黃金白銀貴金屬買賣";
  }
}

function setMedia(id, url, title, hint) {
  const box = document.getElementById(id);
  if (!box) return;
  if (url) {
    box.innerHTML = `<img src="${url}" alt="${title}">`;
  } else {
    box.innerHTML = `<div class="media-placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <circle cx="8.5" cy="9" r="1.8"/>
        <path d="M21 16l-5-5L5 21"/>
      </svg>
      <span><b>${title}</b><small>${hint}</small></span>
    </div>`;
  }
}

function renderPrices(prices) {
  const band = document.getElementById("priceBand");
  if (!band || !prices) return;
  band.innerHTML =
    (prices.items || []).map((p) =>
      `<span class="quote"><span>${p.label}</span><strong>${p.value}</strong><span>${p.trend || ""}</span></span>`
    ).join("") + `<p class="note">${prices.note || ""}</p>`;
}

function getTaipeiDateKey(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date || new Date()).reduce((out, part) => {
    out[part.type] = part.value;
    return out;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function formatUsd(value) {
  return `US$ ${Math.round(value).toLocaleString("en-US")}`;
}

function metalPricePerTroyOunce(metal) {
  const usdPerOz = metal && Number(
    metal.price && typeof metal.price === "object" ? metal.price.USD : metal.price || metal.USD
  );
  if (!Number.isFinite(usdPerOz)) return null;
  return usdPerOz;
}

function buildDailyPrices(gold, silver, platinum) {
  const goldOz = metalPricePerTroyOunce(gold);
  const silverOz = metalPricePerTroyOunce(silver);
  const platinumOz = metalPricePerTroyOunce(platinum);
  if (![goldOz, silverOz, platinumOz].every(Number.isFinite)) return null;

  const updatedAt = new Date().toLocaleString("zh-TW", {
    timeZone: "Asia/Taipei",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  return {
    date: getTaipeiDateKey(),
    items: [
      { label: "黃金 9999（每盎司）", value: formatUsd(goldOz * 0.9999), trend: "國際現貨" },
      { label: "黃金 999（每盎司）", value: formatUsd(goldOz * 0.999), trend: "國際現貨" },
      { label: "白銀（每盎司）", value: formatUsd(silverOz), trend: "國際現貨" },
      { label: "鉑金 白金（每盎司）", value: formatUsd(platinumOz), trend: "國際現貨" }
    ],
    note: `※ 每日自動更新：依國際現貨價（USD/盎司）顯示，僅供參考；1 盎司 = ${TROY_OUNCE_GRAMS} 公克。門市成交以現場掛牌為準。更新時間：${updatedAt}`
  };
}

function readDailyPriceCache() {
  try {
    return JSON.parse(localStorage.getItem(DAILY_METAL_PRICE_KEY) || "null");
  } catch (e) {
    return null;
  }
}

function writeDailyPriceCache(prices) {
  try {
    localStorage.setItem(DAILY_METAL_PRICE_KEY, JSON.stringify(prices));
  } catch (e) {
    /* ignore */
  }
}

function fetchDailyMetalPrices() {
  if (!window.jQuery || !window.jQuery.ajax) return null;
  const jq = window.jQuery;
  return jq.when(
    jq.ajax({ url: METAL_PRICE_ENDPOINTS.gold, dataType: "json", timeout: 8000 }),
    jq.ajax({ url: METAL_PRICE_ENDPOINTS.silver, dataType: "json", timeout: 8000 }),
    jq.ajax({ url: METAL_PRICE_ENDPOINTS.platinum, dataType: "json", timeout: 8000 })
  );
}

function setupDailyMetalPrices(fallbackPrices) {
  const band = document.getElementById("priceBand");
  if (!band) return;

  const today = getTaipeiDateKey();
  const cached = readDailyPriceCache();
  if (cached && cached.date === today && cached.items) {
    renderPrices(cached);
    return;
  }

  const request = fetchDailyMetalPrices();
  if (!request) {
    if (cached && cached.items) renderPrices(cached);
    return;
  }

  request.done((goldResponse, silverResponse, platinumResponse) => {
    const gold = Array.isArray(goldResponse) ? goldResponse[0] : goldResponse;
    const silver = Array.isArray(silverResponse) ? silverResponse[0] : silverResponse;
    const platinum = Array.isArray(platinumResponse) ? platinumResponse[0] : platinumResponse;
    const dailyPrices = buildDailyPrices(gold, silver, platinum);
    if (!dailyPrices) return;
    writeDailyPriceCache(dailyPrices);
    renderPrices(dailyPrices);
  }).fail(() => {
    if (cached && cached.items) renderPrices(cached);
    else renderPrices(fallbackPrices);
  });
}

function renderTrust(trust) {
  const box = document.getElementById("trustStrip");
  if (!box || !trust) return;
  box.innerHTML = trust.map((t) => `<div><dt>${t.dt}</dt><dd>${t.dd}</dd></div>`).join("");
}

function renderIntro(intro) {
  const box = document.getElementById("introGrid");
  if (!box || !intro) return;
  box.innerHTML = (intro.items || []).map((it) =>
    `<article><span class="no">${it.no}</span><h3>${it.title}</h3><p>${it.text}</p></article>`
  ).join("");
}

function renderProducts(products, social) {
  const tabsBox = document.getElementById("productTabs");
  const grid = document.getElementById("productGrid");
  if (!grid || !products) return;
  const groups = products.groups || [];
  const items = products.items || [];
  const tagLabel = { buy: "商品資訊", sell: "商品資訊", both: "商品資訊" };
  const blogUrl = social && social.blogUrl ? social.blogUrl : "https://fehu2178.pixnet.net/blog";

  function paint(groupKey) {
    grid.innerHTML = items
      .filter((it) => !groupKey || it.group === groupKey)
      .map((it) => `
        <article class="product-card">
          <div class="thumb"><img class="${/\.svg$/i.test(it.image || "") ? "svg-thumb" : ""}" src="${it.image || "assets/gold-bar.svg"}" alt="${it.name}"></div>
          <div class="body">
            <span class="tag ${it.tag}">${tagLabel[it.tag] || ""}</span>
            <h3>${it.name}</h3>
            <p class="spec">${it.spec || ""}</p>
            <p>${it.desc || ""}</p>
            <p class="product-cta"><a href="${blogUrl}" target="_blank" rel="noopener">閱讀相關常識 →</a></p>
          </div>
        </article>`).join("");
  }

  if (tabsBox && groups.length) {
    tabsBox.innerHTML =
      `<button class="product-tab active" data-group="">全部</button>` +
      groups.map((g) => `<button class="product-tab" data-group="${g.key}">${g.label}</button>`).join("");
    tabsBox.querySelectorAll(".product-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        tabsBox.querySelectorAll(".product-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        paint(btn.dataset.group);
      });
    });
  }
  paint("");
}

function renderScenarios(scn) {
  const box = document.getElementById("scenarioGrid");
  if (!box || !scn) return;
  box.innerHTML = (scn.items || []).map((s) =>
    `<article class="scenario-card"><div class="ico">${s.icon || "•"}</div><h3>${s.title}</h3><p>${s.text}</p></article>`
  ).join("");
}

function renderProfileExtras(profile) {
  if (!profile) return;
  const paras = document.getElementById("profileParagraphs");
  if (paras && profile.paragraphs) {
    paras.innerHTML = profile.paragraphs.map((p) => `<p>${nl2br(p)}</p>`).join("");
  }
  const list = document.getElementById("profileCommitments");
  if (list && profile.commitments) {
    list.innerHTML = profile.commitments.map((c) =>
      `<li><span>${c.tag}</span>${c.text}</li>`
    ).join("");
  }
}

function renderWhy(why) {
  const box = document.getElementById("whyGrid");
  if (!box || !why) return;
  box.innerHTML = (why.items || []).map((w) =>
    `<article class="why-card"><div class="ico">${w.icon}</div><h3>${w.title}</h3><p>${w.text}</p></article>`
  ).join("");
}

function renderFaq(faq) {
  const box = document.getElementById("faqList");
  if (!box || !faq) return;
  box.innerHTML = faq.map((f) =>
    `<details><summary>${f.q}</summary><p>${nl2br(f.a)}</p></details>`
  ).join("");
}

function renderContact(contact, social) {
  const box = document.getElementById("contactList");
  if (box && contact) {
    const rows = [];
    if (contact.phone) rows.push(`<a href="tel:${contact.phone.replace(/[^0-9+]/g, "")}"><span class="ico">📞</span>${contact.phone}　<small>${contact.phoneNote || ""}</small></a>`);
    if (contact.line) rows.push(`<a href="${contact.lineUrl || "#"}" target="_blank" rel="noopener"><span class="ico">💬</span>LINE ${contact.line}</a>`);
    if (contact.email) rows.push(`<a href="mailto:${contact.email}"><span class="ico">✉️</span>${contact.email}</a>`);
    if (contact.address) rows.push(`<span><span class="ico">📍</span>${contact.address}</span>`);
    if (contact.hours) rows.push(`<span><span class="ico">🕙</span>${contact.hours}</span>`);
    box.innerHTML = rows.join("");
  }
  const socialBox = document.getElementById("socialRow");
  if (socialBox && social) {
    const links = [];
    if (social.blogUrl) links.push(`<a class="social-btn blog" href="${social.blogUrl}" target="_blank" rel="noopener">${social.blogLabel || "部落格"}</a>`);
    socialBox.innerHTML = links.join("");
  }
}

function renderFormOptions(quote) {
  if (!quote) return;
  const intent = document.querySelector("select[name='intent']");
  if (intent && quote.intents) {
    intent.innerHTML = `<option value="">請選擇</option>` + quote.intents.map((i) => `<option>${i}</option>`).join("");
  }
  const metal = document.querySelector("select[name='metal_type']");
  if (metal && quote.metals) {
    metal.innerHTML = `<option value="">請選擇</option>` + quote.metals.map((m) => `<option>${m}</option>`).join("");
  }
}

function renderFooter(c) {
  const links = document.getElementById("footerSocial");
  if (links && c.social) {
    links.innerHTML = c.social.blogUrl
      ? `<a href="${c.social.blogUrl}" target="_blank" rel="noopener">${c.social.blogLabel || "部落格"}</a>`
      : "";
  }
  const contact = document.getElementById("footerContact");
  if (contact && c.contact) {
    const rows = [];
    if (c.contact.phone) rows.push(`<a href="tel:${c.contact.phone.replace(/[^0-9+]/g, "")}">${c.contact.phone}</a>`);
    if (c.contact.line) rows.push(`<a href="${c.contact.lineUrl || "#"}" target="_blank" rel="noopener">LINE ${c.contact.line}</a>`);
    if (c.contact.email) rows.push(`<a href="mailto:${c.contact.email}">${c.contact.email}</a>`);
    if (c.contact.address) rows.push(`<span>${c.contact.address}</span>`);
    contact.innerHTML = rows.join("");
  }
}

/* ---------- 視差傾斜 ---------- */
function setupTilt() {
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${y * -4}deg) rotateY(${x * 6}deg) translateY(-2px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
}

/* ---------- 圖片放大 ---------- */
function setupLightbox() {
  const lb = document.querySelector("[data-lightbox]");
  if (!lb) return;
  const img = lb.querySelector("img");
  const close = () => { lb.hidden = true; img.removeAttribute("src"); };
  document.addEventListener("click", (e) => {
    const target = e.target.closest(".hero-media img, .proof-media img");
    if (target) { img.src = target.src; img.alt = target.alt; lb.hidden = false; }
  });
  lb.addEventListener("click", (e) => { if (e.target === lb) close(); });
  lb.querySelector("[data-close-lightbox]").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
}

/* ---------- 啟動 ---------- */
document.addEventListener("DOMContentLoaded", () => {
  applyContent(getContent());
  setupTilt();
  setupLightbox();
});
