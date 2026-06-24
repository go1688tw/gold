/* =========================================================
 *  金銀帝國 — 簡易內容後台（純前端，localStorage，無資料庫）
 *  自動依 content.js 的結構產生編輯欄位：文字、圖片、清單皆可改。
 * ========================================================= */
const STORAGE_KEY = "goldSiteContentKnowledgeV2";
const PUBLIC_PROFILE_IMAGE = "assets/store-profile.png";
const OLD_BRAND_TEXT = [
  ["\u76df\u5409\u8cb4\u91d1\u5c6c", "金銀帝國"],
  ["\u9673\u76df\u5409\uff0c", "金銀帝國，"],
  ["\u76df\u5409\u7684\u539f\u5247", "金銀帝國的原則"]
];

const clone = (o) => JSON.parse(JSON.stringify(o));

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

const DEFAULTS = clone(window.SITE_DEFAULT_CONTENT);
let draft = loadDraft();

function loadDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const migratedBrand = migrateOldBrandText(saved);
      const migratedImages = migratePublicProfileImage(saved);
      if (migratedBrand || migratedImages) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      return deepMerge(DEFAULTS, saved);
    }
  } catch (e) { /* ignore */ }
  return clone(DEFAULTS);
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

/* ---------- path helpers ---------- */
function getByPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setByPath(obj, path, val) {
  const keys = path.split(".");
  const last = keys.pop();
  let cur = obj;
  keys.forEach((k) => { if (cur[k] == null) cur[k] = {}; cur = cur[k]; });
  cur[last] = val;
}

/* ---------- 友善標籤 ---------- */
const TITLES = {
  brand: "品牌", contact: "聯絡資訊", social: "部落格連結", hero: "主視覺 Hero",
  prices: "即時牌價（示意）", trust: "信任條（首屏三格）", intro: "競品內容優化",
  products: "商品與服務項目", scenarios: "常見情境", profile: "關於負責人",
  why: "服務優勢", faq: "常見問題 FAQ", quote: "延伸閱讀區", footer: "頁尾"
};
const LABELS = {
  name: "名稱", mark: "標誌字", tagline: "標語",
  phone: "電話", phoneNote: "電話備註", line: "LINE ID", lineUrl: "LINE 連結",
  email: "Email", address: "地址", hours: "營業時間",
  blogUrl: "部落格連結", blogLabel: "部落格顯示名稱",
  eyebrow: "小標", title: "標題", titleAccent: "標題（強調色）", lead: "說明文字",
  ctaPrimary: "主要按鈕", ctaSecondary: "次要按鈕", text: "文字", href: "連結",
  image: "圖片", badge: "徽章文字", note: "備註", items: "項目",
  label: "標籤", value: "數值", trend: "狀態", dt: "主字", dd: "副字",
  heading: "標題", no: "編號", groups: "分類頁籤", key: "分類代碼",
  group: "所屬分類", tag: "標籤(buy/sell/both)", spec: "規格", desc: "描述",
  icon: "圖示(emoji)", paragraphs: "段落（每行一段）", badgeText: "徽章文字",
  commitments: "服務承諾", q: "問題", a: "回答",
  intents: "需求類型選項（每行一項）", metals: "貴金屬類別選項（每行一項）",
  about: "簡介", title2: "標題"
};
const label = (k) => LABELS[k] || TITLES[k] || k;

const isLong = (v) => typeof v === "string" && (v.length > 38 || v.includes("\n"));
const isStringArray = (a) => Array.isArray(a) && a.every((x) => typeof x === "string");
const isObjectArray = (a) => Array.isArray(a) && a.length > 0 && typeof a[0] === "object";

/* ---------- DOM 建構 ---------- */
function fieldWrap(labelText, inner) {
  const f = document.createElement("div");
  f.className = "field";
  if (labelText) {
    const l = document.createElement("label");
    l.textContent = labelText;
    f.appendChild(l);
  }
  f.appendChild(inner);
  return f;
}

function makeTextInput(path, value) {
  const long = isLong(value);
  const el = document.createElement(long ? "textarea" : "input");
  if (!long) el.type = "text";
  el.value = value == null ? "" : value;
  el.addEventListener("input", () => setByPath(draft, path, el.value));
  return el;
}

function makeImageEditor(path, value) {
  const wrap = document.createElement("div");
  wrap.className = "img-editor";

  const preview = document.createElement("div");
  preview.className = "img-preview";
  const paint = (v) => {
    if (v) { preview.style.backgroundImage = `url("${v}")`; preview.textContent = ""; }
    else { preview.style.backgroundImage = "none"; preview.textContent = "未設定（前台顯示佔位）"; }
  };
  paint(value);

  const controls = document.createElement("div");
  controls.className = "img-controls";

  const urlInput = document.createElement("input");
  urlInput.type = "text";
  urlInput.placeholder = (value && value.startsWith("data:")) ? "(目前為上傳的內嵌圖片，可貼網址覆蓋)" : "圖片網址（或用下方上傳）";
  if (value && !value.startsWith("data:")) urlInput.value = value;
  urlInput.addEventListener("input", () => { setByPath(draft, path, urlInput.value); paint(urlInput.value); });

  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.addEventListener("change", () => {
    const f = file.files[0];
    if (!f) return;
    if (f.size > 1500000) { toast("圖片偏大，建議壓到 500KB 以下再上傳"); }
    const reader = new FileReader();
    reader.onload = () => { setByPath(draft, path, reader.result); paint(reader.result); urlInput.value = ""; urlInput.placeholder = "(目前為上傳的內嵌圖片，可貼網址覆蓋)"; };
    reader.readAsDataURL(f);
  });

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "add-btn";
  clearBtn.style.borderStyle = "solid";
  clearBtn.textContent = "清除圖片（恢復佔位）";
  clearBtn.addEventListener("click", () => { setByPath(draft, path, ""); paint(""); urlInput.value = ""; });

  controls.append(urlInput, file, clearBtn);
  wrap.append(preview, controls);
  return fieldWrap(label(path.split(".").pop()), wrap);
}

function makeStringArrayEditor(path, arr) {
  const ta = document.createElement("textarea");
  ta.value = arr.join("\n");
  ta.rows = Math.max(3, arr.length);
  ta.addEventListener("input", () => {
    setByPath(draft, path, ta.value.split("\n").map((s) => s.trim()).filter(Boolean));
  });
  return fieldWrap(label(path.split(".").pop()), ta);
}

function blankTemplate(sample) {
  const t = clone(sample);
  const wipe = (o) => {
    if (Array.isArray(o)) return [];
    if (o && typeof o === "object") { Object.keys(o).forEach((k) => { o[k] = wipe(o[k]); }); return o; }
    return "";
  };
  return wipe(t);
}

function makeObjectArrayEditor(path, arr) {
  const box = document.createElement("div");
  const list = document.createElement("div");
  box.appendChild(list);

  function rerenderList() {
    list.innerHTML = "";
    (getByPath(draft, path) || []).forEach((item, i) => {
      const card = document.createElement("div");
      card.className = "array-item";
      const rm = document.createElement("button");
      rm.className = "remove"; rm.type = "button"; rm.textContent = "刪除";
      rm.addEventListener("click", () => {
        const a = getByPath(draft, path); a.splice(i, 1); setByPath(draft, path, a); rerenderList();
      });
      card.appendChild(rm);
      card.appendChild(buildObjectFields(item, `${path}.${i}`));
      list.appendChild(card);
    });
  }
  rerenderList();

  const add = document.createElement("button");
  add.className = "add-btn"; add.type = "button"; add.textContent = "＋ 新增一項";
  add.addEventListener("click", () => {
    const a = getByPath(draft, path) || [];
    const sample = a[0] || (getByPath(DEFAULTS, path) || [])[0] || {};
    a.push(blankTemplate(sample));
    setByPath(draft, path, a);
    rerenderList();
  });
  box.appendChild(add);

  const wrap = document.createElement("div");
  const title = document.createElement("p");
  title.className = "subtitle";
  title.textContent = label(path.split(".").pop());
  wrap.append(title, box);
  const sg = document.createElement("div");
  sg.className = "subgroup";
  sg.appendChild(wrap);
  return sg;
}

function buildObjectFields(obj, basePath) {
  const frag = document.createDocumentFragment();
  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    const path = `${basePath}.${key}`;
    if (key === "image") {
      frag.appendChild(makeImageEditor(path, value));
    } else if (typeof value === "string" || typeof value === "number") {
      frag.appendChild(fieldWrap(label(key), makeTextInput(path, value)));
    } else if (isStringArray(value)) {
      frag.appendChild(makeStringArrayEditor(path, value));
    } else if (isObjectArray(value)) {
      frag.appendChild(makeObjectArrayEditor(path, value));
    } else if (value && typeof value === "object") {
      const sg = document.createElement("div");
      sg.className = "subgroup";
      const t = document.createElement("p");
      t.className = "subtitle";
      t.textContent = label(key);
      sg.appendChild(t);
      sg.appendChild(buildObjectFields(value, path));
      frag.appendChild(sg);
    }
  });
  return frag;
}

/* ---------- 整體渲染 ---------- */
function renderEditor() {
  const root = document.getElementById("editor");
  const openKeys = new Set([...root.querySelectorAll("details.group[open]")].map((d) => d.dataset.key));
  root.innerHTML = "";
  Object.keys(draft).forEach((key) => {
    const details = document.createElement("details");
    details.className = "group";
    details.dataset.key = key;
    if (openKeys.has(key)) details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = TITLES[key] || key;
    details.appendChild(summary);
    const body = document.createElement("div");
    body.className = "group-body";
    body.appendChild(buildObjectFields(draft[key], key));
    details.appendChild(body);
    root.appendChild(details);
  });
}

/* ---------- 動作 ---------- */
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    toast("已儲存！本機前台已更新");
  } catch (e) {
    toast("儲存失敗：圖片可能過大超過瀏覽器容量上限");
  }
}

function download(filename, text, type) {
  const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportJson() {
  download("content.json", JSON.stringify(draft, null, 2), "application/json");
  toast("已匯出 content.json");
}

function exportContentJs() {
  const header = "/*\n * 由內容後台匯出。覆蓋專案 scripts/content.js 後 commit/push，\n * 即可讓所有訪客看到此內容（GitHub 線上版）。\n */\n";
  download("content.js", header + "window.SITE_DEFAULT_CONTENT = " + JSON.stringify(draft, null, 2) + ";\n", "application/javascript");
  toast("已匯出 content.js（請覆蓋 scripts/content.js）");
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      draft = deepMerge(DEFAULTS, data);
      renderEditor();
      toast("已匯入，記得按「儲存變更」");
    } catch (e) { toast("匯入失敗：JSON 格式錯誤"); }
  };
  reader.readAsText(file);
}

function resetAll() {
  if (!confirm("確定還原成預設內容？目前未匯出的修改會消失。")) return;
  localStorage.removeItem(STORAGE_KEY);
  draft = clone(DEFAULTS);
  renderEditor();
  toast("已還原為預設內容");
}

/* ---------- 綁定 ---------- */
document.getElementById("btnSave").addEventListener("click", save);
document.getElementById("btnReset").addEventListener("click", resetAll);
document.getElementById("btnExportJson").addEventListener("click", exportJson);
document.getElementById("btnExportJs").addEventListener("click", exportContentJs);
document.getElementById("btnImport").addEventListener("click", () => document.getElementById("importFile").click());
document.getElementById("importFile").addEventListener("change", (e) => { if (e.target.files[0]) importJson(e.target.files[0]); });

renderEditor();
