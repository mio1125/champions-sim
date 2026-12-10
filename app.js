"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // engine/aggregate.js
  var require_aggregate = __commonJS({
    "engine/aggregate.js"(exports, module) {
      "use strict";
      var TURN_BUCKETS = 31;
      function createAgg2(cfg) {
        return {
          n: 0,
          wins: [0, 0],
          draws: 0,
          errors: 0,
          firstError: null,
          turnSum: 0,
          turnHist: new Array(TURN_BUCKETS + 1).fill(0),
          winLeft: [0, 0],
          winHp: [0, 0],
          picks: null,
          mons: cfg.teams.map((team) => team.map(() => ({ played: 0, alive: 0, hp: 0, dealt: 0, kos: 0, megas: 0, moves: {} })))
        };
      }
      function addResult(agg, r) {
        agg.n++;
        if (!agg.picks && r.picks) agg.picks = r.picks;
        if (r.error) {
          agg.errors++;
          if (!agg.firstError) agg.firstError = r.error;
        }
        if (r.winner === 0 || r.winner === 1) {
          agg.wins[r.winner]++;
          agg.winLeft[r.winner] += r.sides[r.winner].left;
          agg.winHp[r.winner] += r.sides[r.winner].hpFrac;
        } else {
          agg.draws++;
        }
        agg.turnSum += r.turns;
        agg.turnHist[Math.min(r.turns, TURN_BUCKETS)]++;
        for (let s = 0; s < 2; s++) {
          for (const m of r.sides[s].mons) {
            const idx = parseInt(m.name.slice(1), 10) - 1;
            const t = agg.mons[s][idx];
            if (!t) continue;
            t.played++;
            if (m.alive) t.alive++;
            t.hp += m.hpFrac;
            t.dealt += m.dealt;
            t.kos += m.kos;
            t.megas += m.megas ? 1 : 0;
            for (const k in m.moves) t.moves[k] = (t.moves[k] || 0) + m.moves[k];
          }
        }
      }
      function mergeAgg2(a, b) {
        a.n += b.n;
        a.wins[0] += b.wins[0];
        a.wins[1] += b.wins[1];
        a.draws += b.draws;
        a.errors += b.errors;
        if (!a.firstError) a.firstError = b.firstError;
        if (!a.picks) a.picks = b.picks;
        a.turnSum += b.turnSum;
        for (let i = 0; i < a.turnHist.length; i++) a.turnHist[i] += b.turnHist[i];
        for (let s = 0; s < 2; s++) {
          a.winLeft[s] += b.winLeft[s];
          a.winHp[s] += b.winHp[s];
          for (let i = 0; i < a.mons[s].length; i++) {
            const x = a.mons[s][i];
            const y = b.mons[s][i];
            x.played += y.played;
            x.alive += y.alive;
            x.hp += y.hp;
            x.dealt += y.dealt;
            x.kos += y.kos;
            x.megas += y.megas;
            for (const k in y.moves) x.moves[k] = (x.moves[k] || 0) + y.moves[k];
          }
        }
        return a;
      }
      function wilson(k, n) {
        if (!n) return [0, 0];
        const z = 1.96;
        const p = k / n;
        const d = 1 + z * z / n;
        const c = (p + z * z / (2 * n)) / d;
        const h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
        return [Math.max(0, c - h), Math.min(1, c + h)];
      }
      function finalize2(agg) {
        const n = agg.n || 1;
        const out = {
          n: agg.n,
          wins: agg.wins,
          draws: agg.draws,
          winRate: [agg.wins[0] / n, agg.wins[1] / n],
          drawRate: agg.draws / n,
          // 引き分けを0.5勝として数えた勝率（「有利度」の目安）
          score: (agg.wins[0] + agg.draws / 2) / n,
          ci: [wilson(agg.wins[0], agg.n), wilson(agg.wins[1], agg.n)],
          avgTurns: agg.turnSum / n,
          turnHist: agg.turnHist,
          winLeft: [0, 1].map((s) => agg.wins[s] ? agg.winLeft[s] / agg.wins[s] : null),
          winHp: [0, 1].map((s) => agg.wins[s] ? agg.winHp[s] / agg.wins[s] : null),
          errors: agg.errors,
          firstError: agg.firstError,
          picks: agg.picks,
          // 選出されて対戦に出た試合の平均（選出外は played = 0）
          mons: agg.mons.map((team) => team.map((m) => {
            const totalMoves = Object.values(m.moves).reduce((a, b) => a + b, 0);
            const p = m.played || 1;
            return {
              played: m.played,
              survival: m.alive / p,
              avgHp: m.hp / p,
              avgDealt: m.dealt / p,
              avgKos: m.kos / p,
              megaRate: m.megas / p,
              moves: Object.entries(m.moves).sort((a, b) => b[1] - a[1]).map(([name, c]) => ({ name, rate: totalMoves ? c / totalMoves : 0, perBattle: c / p }))
            };
          }))
        };
        return out;
      }
      module.exports = { createAgg: createAgg2, addResult, mergeAgg: mergeAgg2, finalize: finalize2 };
    }
  });

  // web/ocr.js
  var require_ocr = __commonJS({
    "web/ocr.js"(exports, module) {
      "use strict";
      var OCR_DIR = "ocr/";
      var workerP = null;
      var progressCb = null;
      function loadScript(src) {
        return new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = src;
          s.onload = resolve;
          s.onerror = () => reject(new Error(`${src} \u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3067\u3057\u305F`));
          document.head.appendChild(s);
        });
      }
      function getWorker() {
        if (!workerP) {
          workerP = (async () => {
            if (!self.Tesseract) await loadScript(`${OCR_DIR}tesseract.min.js`);
            const base = new URL(OCR_DIR, location.href).href;
            return self.Tesseract.createWorker("jpn", 1, {
              workerPath: `${base}worker.min.js`,
              corePath: base,
              langPath: base,
              gzip: true,
              logger: (m) => {
                if (progressCb) progressCb(m);
              }
            });
          })().catch((e) => {
            workerP = null;
            throw e;
          });
        }
        return workerP;
      }
      function loadImage(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("\u753B\u50CF\u3092\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F"));
          };
          img.src = url;
        });
      }
      var lumOf = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      var satOf = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
      function cropClean(img, x, y, w, h, scale, dark) {
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(w * scale));
        cv.height = Math.max(1, Math.round(h * scale));
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, x, y, w, h, 0, 0, cv.width, cv.height);
        const id = ctx.getImageData(0, 0, cv.width, cv.height);
        const d = id.data;
        const lo = dark ? 40 : 75;
        const hi = dark ? 100 : 145;
        for (let i = 0; i < d.length; i += 4) {
          let yv = lumOf(d, i);
          if (dark) yv = 255 - yv;
          let v = Math.max(0, Math.min(255, (yv - lo) / (hi - lo) * 255));
          if (satOf(d, i) >= 100) v = 255;
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        ctx.putImageData(id, 0, 0);
        return cv;
      }
      function isDark(img) {
        const cv = document.createElement("canvas");
        cv.width = 64;
        cv.height = 32;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, img.naturalWidth * 0.37, img.naturalHeight, 0, 0, 64, 32);
        const d = ctx.getImageData(0, 0, 64, 32).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += lumOf(d, i);
        return s / (d.length / 4) < 140;
      }
      function findCards(img) {
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const X1 = Math.round(W * 0.24);
        const cv = document.createElement("canvas");
        cv.width = X1;
        cv.height = H;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, X1, H, 0, 0, X1, H);
        const d = ctx.getImageData(0, 0, X1, H).data;
        const bright = (x, y) => {
          const i = (y * X1 + x) * 4;
          return lumOf(d, i) > 225 && satOf(d, i) < 45;
        };
        const bands = [];
        let s = -1;
        for (let y = 0; y <= H; y++) {
          let c = 0;
          if (y < H) {
            for (let x = 0; x < X1; x++) if (bright(x, y)) c++;
          }
          const on = y < H && c > W * 0.05;
          if (on && s < 0) s = y;
          if (!on && s >= 0) {
            if (y - s > H * 0.04) bands.push([s, y]);
            s = -1;
          }
        }
        return bands.map(([y0, y1]) => {
          const xs = [];
          for (let x = 0; x < X1; x++) {
            let c = 0;
            for (let y = y0; y < y1; y++) if (bright(x, y)) c++;
            if (c / (y1 - y0) > 0.5) xs.push(x);
          }
          return xs.length ? { x: xs[0], y: y0, w: xs[xs.length - 1] - xs[0], h: y1 - y0 } : null;
        }).filter((c) => c && c.w > W * 0.05);
      }
      var LOOKALIKE = {
        "\u4E00": "\u30FC",
        "\uFF0D": "\u30FC",
        "\u2212": "\u30FC",
        "\uFF70": "\u30FC",
        "\u2014": "\u30FC",
        "\u2015": "\u30FC",
        "\u2010": "\u30FC",
        "-": "\u30FC",
        "~": "\u30FC",
        "\u301C": "\u30FC",
        "\u4E8C": "\u30CB",
        "\u53E3": "\u30ED",
        "\u5DE5": "\u30A8",
        "\u529B": "\u30AB",
        "\u535C": "\u30C8",
        "\u5915": "\u30BF",
        "\u516B": "\u30CF",
        "\u624D": "\u30AA",
        "\u4EBB": "\u30A4",
        "\u5343": "\u30C1",
        "\u4E09": "\u30DF",
        "\u66F0": "\u30ED",
        "\u56D7": "\u30ED",
        "\u4EBA": "\u5165",
        "\u30FD": "\u30FE"
      };
      var SMALL = { "\u30A1": "\u30A2", "\u30A3": "\u30A4", "\u30A5": "\u30A6", "\u30A7": "\u30A8", "\u30A9": "\u30AA", "\u30C3": "\u30C4", "\u30E3": "\u30E4", "\u30E5": "\u30E6", "\u30E7": "\u30E8", "\u30EE": "\u30EF", "\u30F5": "\u30AB", "\u30F6": "\u30B1" };
      function canon(s) {
        return String(s || "").normalize("NFKC").replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/./gu, (c) => LOOKALIKE[c] || c).normalize("NFD").replace(/[゙゚]/g, "").normalize("NFC").replace(/./gu, (c) => SMALL[c] || c).replace(/[^ァ-ヺー一-鿿]/g, "");
      }
      function bestDist(pat, text) {
        const m = pat.length;
        const n = text.length;
        if (!m) return 0;
        let prev = new Array(m + 1);
        for (let i = 0; i <= m; i++) prev[i] = i;
        let best = prev[m];
        for (let j = 1; j <= n; j++) {
          const cur = [0];
          for (let i = 1; i <= m; i++) {
            cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (pat[i - 1] === text[j - 1] ? 0 : 1));
          }
          if (cur[m] < best) best = cur[m];
          prev = cur;
        }
        return best;
      }
      function buildMatcher(dex, modeKey2) {
        const byBase = /* @__PURE__ */ new Map();
        for (const sp of dex.species) {
          const base = sp.ja.replace(/[(（].*$/, "");
          const key = canon(base);
          if (key.length < 2) continue;
          if (!byBase.has(key)) byBase.set(key, { key, label: base, forms: [] });
          byBase.get(key).forms.push(sp);
        }
        const rank = (sp) => sp.use && sp.use[modeKey2] && sp.use[modeKey2].rank || 9999;
        for (const e of byBase.values()) {
          e.forms.sort((a, b) => /[(（]/.test(a.ja) - /[(（]/.test(b.ja) || rank(a) - rank(b));
          const plain = e.forms.find((f) => !/[(（]/.test(f.ja));
          const used = e.forms.slice().sort((a, b) => rank(a) - rank(b))[0];
          e.pick = plain && rank(plain) <= rank(used) ? plain : rank(used) < 9999 ? used : plain || e.forms[0];
        }
        const items = dex.items.map((it) => ({ key: canon(it.ja), it })).filter((x) => x.key.length >= 2 && /[ァ-ヺ]/.test(x.key));
        return { species: [...byBase.values()], items };
      }
      function lev(a, b) {
        let prev = Array.from({ length: a.length + 1 }, (_, i) => i);
        for (let j = 1; j <= b.length; j++) {
          const cur = [j];
          for (let i = 1; i <= a.length; i++) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          prev = cur;
        }
        return prev[a.length];
      }
      function bestMatch(text, cands, maxExtra = 2) {
        let best = null;
        for (const c of cands) {
          if (c.key.length > text.length + maxExtra) continue;
          const dist = bestDist(c.key, text);
          const score = 1 - dist / c.key.length;
          if (best && score < best.score) continue;
          const full = lev(c.key, text);
          if (!best || score > best.score || full < best.full || full === best.full && c.key.length > best.c.key.length) best = { c, score, dist, full };
        }
        return best;
      }
      var okScore = (m) => m && m.score >= 0.6 && (m.c.key.length >= 3 || m.dist === 0);
      function assemble(dets, matcher, cardGap) {
        const sp = /* @__PURE__ */ new Map();
        const its = [];
        for (const d of dets) {
          const text = canon(d.text);
          if (text.length < 2) continue;
          const sm = bestMatch(text, matcher.species, d.card ? 1 : 2);
          if (d.card) {
            if (okScore(sm)) addSp(sm, d);
            continue;
          }
          const im = bestMatch(text, matcher.items, 2);
          const raw = String(d.text).normalize("NFKC");
          const hira = (raw.match(/[ぁ-ゖ]/g) || []).length;
          const kata = (raw.match(/[ァ-ヺー]/g) || []).length;
          const spLine = kata > hira;
          if (spLine && okScore(sm) && (!okScore(im) || sm.score >= im.score)) addSp(sm, d);
          else if (okScore(im)) its.push({ im, y: d.y });
        }
        function addSp(m, d) {
          const cur = sp.get(m.c.key);
          if (!cur) sp.set(m.c.key, { m, y: d.y, raw: d.text });
          else {
            cur.y = Math.min(cur.y, d.y);
            if (m.score > cur.m.score) cur.m = m;
          }
        }
        const list = [...sp.values()].sort((a, b) => a.y - b.y).slice(0, 6);
        const mons = list.map((e) => ({
          base: e.m.c.key,
          label: e.m.c.label,
          species: e.m.c.pick.id,
          forms: e.m.c.forms.length,
          score: e.m.score,
          item: "",
          itemLabel: "",
          itemScore: 0,
          y: e.y,
          raw: String(e.raw).trim()
        }));
        for (const it of its) {
          let owner = null;
          for (const m of mons) if (m.y <= it.y + cardGap * 0.1 && it.y - m.y < cardGap) owner = m;
          if (owner && it.im.score > owner.itemScore) {
            owner.item = it.im.c.it.id;
            owner.itemLabel = it.im.c.it.ja;
            owner.itemScore = it.im.score;
          }
        }
        return mons;
      }
      async function readParty2(file, dex, modeKey2, onProgress) {
        progressCb = onProgress;
        try {
          const img = await loadImage(file);
          const matcher = buildMatcher(dex, modeKey2);
          const worker = await getWorker();
          const W = img.naturalWidth;
          const H = img.naturalHeight;
          const landscape = W > H * 1.2;
          const dark = isDark(img);
          const top = landscape ? H * 0.12 : 0;
          const dets = [];
          const debug = [];
          const sw = Math.round(W * (landscape ? 0.37 : 1));
          const scale = Math.max(0.5, Math.min(3, 1300 / H));
          const page = cropClean(img, 0, 0, sw, H, scale, dark);
          for (const psm of ["3", "11"]) {
            await worker.setParameters({ tessedit_pageseg_mode: psm });
            const { data } = await worker.recognize(page);
            for (const l of data.lines || []) {
              const y = l.bbox.y0 / scale;
              if (y >= top) dets.push({ text: l.text, y });
              debug.push(l.text.trim());
            }
          }
          const pageMons = assemble(dets, matcher, H * 0.12);
          let mons = pageMons;
          if (!dark && landscape && mons.length < 6) {
            const cards = findCards(img).filter((c) => c.y >= top);
            if (cards.length >= 2) {
              await worker.setParameters({ tessedit_pageseg_mode: "7" });
              const cdets = [];
              for (const c of cards) {
                const r = await worker.recognize(cropClean(img, c.x, c.y, Math.round(c.w * 0.65), Math.round(c.h * 0.5), Math.max(1, 3 * 869 / H), false));
                cdets.push({ text: r.data.text, y: c.y, card: true });
                debug.push("[card] " + r.data.text.trim());
              }
              const byCard = assemble(cdets, matcher, H * 0.12);
              if (byCard.length >= 2 || byCard.length > mons.length) mons = byCard;
            }
          }
          if (mons.length === 1 && mons[0].score < 1) mons = [];
          if (self.__OCR_DEBUG) self.__OCR_DEBUG.push(debug);
          return { mons };
        } finally {
          progressCb = null;
        }
      }
      module.exports = { readParty: readParty2, assemble, buildMatcher, canon, bestDist };
    }
  });

  // web/app.js
  var { createAgg, mergeAgg, finalize } = require_aggregate();
  var { readParty } = require_ocr();
  var STATS = ["hp", "atk", "def", "spa", "spd", "spe"];
  var STAT_JA = { hp: "HP", atk: "\u3053\u3046\u3052\u304D", def: "\u307C\u3046\u304E\u3087", spa: "\u3068\u304F\u3053\u3046", spd: "\u3068\u304F\u307C\u3046", spe: "\u3059\u3070\u3084\u3055" };
  var STAT_SHORT = { hp: "H", atk: "A", def: "B", spa: "C", spd: "D", spe: "S" };
  var PARTY_MAX = 6;
  var TEAM_MIN = { singles: 1, doubles: 2 };
  var PICK = { singles: 3, doubles: 4 };
  var CAT_JA = { Physical: "\u7269\u7406", Special: "\u7279\u6B8A", Status: "\u5909\u5316" };
  var TYPE_COLOR = {
    Normal: "#9a9a7d",
    Fire: "#e0762f",
    Water: "#4f7fe0",
    Electric: "#d4a514",
    Grass: "#5fa83a",
    Ice: "#5bbcbc",
    Fighting: "#b8322b",
    Poison: "#94429a",
    Ground: "#c9a24f",
    Flying: "#8c7ee0",
    Psychic: "#e5507a",
    Bug: "#93a31e",
    Rock: "#a8922f",
    Ghost: "#6a5496",
    Dragon: "#6440e8",
    Dark: "#6b5547",
    Steel: "#9a9ab8",
    Fairy: "#d97ca0",
    Stellar: "#4aa"
  };
  var STORE_KEY = "champions-sim-mobile-v1";
  var PARTY_KEY = "champions-sim-parties-v1";
  var VER = true ? `?v=${"b11acd63ee"}` : "";
  var DEX = null;
  var L = { species: /* @__PURE__ */ new Map(), moves: /* @__PURE__ */ new Map(), items: /* @__PURE__ */ new Map(), speciesById: /* @__PURE__ */ new Map(), itemById: /* @__PURE__ */ new Map() };
  var state = { mode: "singles", pickMode: "ai", teams: [[], []], n: 500, tab: 0 };
  var run = null;
  var ui = { open: /* @__PURE__ */ new Set() };
  var toID = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  var $ = (sel, el = document) => el.querySelector(sel);
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
  var modeKey = () => state.mode === "doubles" ? "d" : "s";
  function norm(s) {
    return String(s || "").replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248)).toLowerCase().replace(/[\s・()（）\-]/g, "");
  }
  function blankSlot() {
    return { species: "", ability: "", item: "", nature: "serious", sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, moves: ["", "", "", ""], pick: 0 };
  }
  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }
  function iconHTML(n, scale = 1, extra = "") {
    n = n | 0;
    const w = 40 * scale;
    const h = 30 * scale;
    const x = n % 12 * w;
    const y = Math.floor(n / 12) * h;
    return `<span class="pi ${extra}" style="width:${w}px;height:${h}px;background-size:${480 * scale}px auto;background-position:-${x}px -${y}px" aria-hidden="true"></span>`;
  }
  function slotIcon(slot) {
    const sp = L.speciesById.get(slot.species);
    if (!sp) return 0;
    const mega = sp.megas.find((mg) => mg.items.includes(slot.item));
    return mega && mega.icon != null ? mega.icon : sp.icon;
  }
  init().catch((e) => {
    $("main").insertAdjacentHTML("afterbegin", `<div class="panel err">\u30C7\u30FC\u30BF\u306E\u8AAD\u307F\u8FBC\u307F\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${esc(e.message)}</div>`);
  });
  async function init() {
    const res = await fetch(`dex.json${VER}`);
    if (!res.ok) throw new Error(`dex.json: HTTP ${res.status}`);
    DEX = await res.json();
    $("#regBadge").textContent = `\u30EC\u30AE\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3 ${DEX.regulation}\uFF08${DEX.species.length}\u7A2E\uFF09`;
    $("#regText").textContent = DEX.regulation.replace("Reg ", "");
    for (const s of DEX.species) {
      s.key = norm(s.ja) + "|" + norm(s.name);
      L.speciesById.set(s.id, s);
      for (const k of [s.ja, s.name.toLowerCase(), s.id]) L.species.set(k, s.id);
    }
    for (const id in DEX.moves) {
      const m = DEX.moves[id];
      m.key = norm(m.ja) + "|" + norm(m.name);
      for (const k of [m.ja, m.name.toLowerCase(), id]) L.moves.set(k, id);
    }
    for (const it of DEX.items) {
      it.key = norm(it.ja) + "|" + norm(it.name);
      L.itemById.set(it.id, it);
      for (const k of [it.ja, it.name.toLowerCase(), it.id]) L.items.set(k, it.id);
    }
    if (!loadFromHash()) loadState();
    hist.last = snapshot();
    bindGlobal();
    renderAll();
    updateUndoButtons();
    $("#runBtn").disabled = false;
    $("#progText").textContent = `\u6E96\u5099\u5B8C\u4E86\uFF08\u3053\u306E\u7AEF\u672B\u3067\u8A08\u7B97\u30FB\u4E26\u5217 ${poolSize()}\uFF09`;
  }
  var pickCount = () => PICK[state.mode];
  var leadCount = () => state.mode === "doubles" ? 2 : 1;
  function renumberPicks(team) {
    const picked = team.filter((s) => s.pick > 0).sort((a, b) => a.pick - b.pick);
    team.forEach((s) => {
      s.pick = 0;
    });
    picked.slice(0, pickCount()).forEach((s, i) => {
      s.pick = i + 1;
    });
  }
  function togglePick(t, i) {
    const team = state.teams[t];
    const s = team[i];
    if (s.pick > 0) {
      s.pick = 0;
    } else {
      const n = team.filter((x) => x.pick > 0).length;
      if (n >= pickCount()) {
        toast(`\u9078\u51FA\u306F${pickCount()}\u4F53\u307E\u3067\u3067\u3059\uFF08\u5916\u3057\u305F\u3044\u30DD\u30B1\u30E2\u30F3\u3092\u3082\u3046\u4E00\u5EA6\u30BF\u30C3\u30D7\uFF09`);
        return;
      }
      s.pick = n + 1;
    }
    renumberPicks(team);
  }
  function manualPicks(team) {
    const order = team.map((s, i) => i).filter((i) => team[i].pick > 0).sort((a, b) => team[a].pick - team[b].pick);
    if (team.length <= pickCount()) return order.concat(team.map((s, i) => i).filter((i) => !team[i].pick));
    return order;
  }
  function normalizeTeams() {
    state.teams = state.teams.map((t) => (t || []).filter((s) => s && s.species && L.speciesById.has(s.species)).slice(0, PARTY_MAX).map((s) => Object.assign(blankSlot(), s)));
    state.teams.forEach((t) => renumberPicks(t));
  }
  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && Array.isArray(s.teams) && s.teams.length === 2) {
        Object.assign(state, { mode: s.mode, pickMode: s.pickMode === "manual" ? "manual" : "ai", teams: s.teams, n: s.n, tab: s.tab || 0 });
        normalizeTeams();
        if (state.teams.some((t) => t.length)) return;
      }
    } catch {
    }
    applySample();
  }
  function saveState() {
    trackHistory();
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
    }
  }
  var HIST_MAX = 100;
  var hist = { undo: [], redo: [], last: null };
  function snapshot() {
    return JSON.stringify({ mode: state.mode, pickMode: state.pickMode, teams: state.teams });
  }
  function trackHistory() {
    const snap = snapshot();
    if (hist.last === null) {
      hist.last = snap;
      return;
    }
    if (snap === hist.last) return;
    hist.undo.push(hist.last);
    if (hist.undo.length > HIST_MAX) hist.undo.shift();
    hist.redo.length = 0;
    hist.last = snap;
    updateUndoButtons();
  }
  function restoreSnapshot(snap) {
    const s = JSON.parse(snap);
    state.mode = s.mode;
    state.pickMode = s.pickMode || "ai";
    state.teams = s.teams;
    hist.last = snap;
    renderAll();
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
    }
    updateUndoButtons();
  }
  function undo() {
    if (!hist.undo.length) return;
    hist.redo.push(hist.last);
    restoreSnapshot(hist.undo.pop());
    toast("1\u3064\u524D\u306B\u623B\u3057\u307E\u3057\u305F");
  }
  function redo() {
    if (!hist.redo.length) return;
    hist.undo.push(hist.last);
    restoreSnapshot(hist.redo.pop());
    toast("\u3084\u308A\u76F4\u3057\u307E\u3057\u305F");
  }
  function updateUndoButtons() {
    const u = $("#undoBtn");
    const r = $("#redoBtn");
    if (u) u.disabled = !hist.undo.length;
    if (r) r.disabled = !hist.redo.length;
  }
  function usageOf(sp) {
    return sp && sp.use ? sp.use[modeKey()] : null;
  }
  function applyUsage(slot, teamIdx, slotIdx) {
    const sp = L.speciesById.get(slot.species);
    const u = usageOf(sp);
    slot.ability = sp.abilities[0];
    slot.nature = "serious";
    slot.sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    slot.moves = ["", "", "", ""];
    slot.item = "";
    if (!u) return;
    const f = u.fill;
    if (sp.abilities.includes(f.ability)) slot.ability = f.ability;
    if (DEX.natures.some((n) => n.id === f.nature)) slot.nature = f.nature;
    if (f.sp) slot.sp = { ...slot.sp, ...f.sp };
    const moves = f.moves.filter((m) => sp.moves.includes(m));
    for (const [m] of u.moves) {
      if (moves.length >= 4) break;
      if (!moves.includes(m) && sp.moves.includes(m)) moves.push(m);
    }
    slot.moves = moves.concat(["", "", "", ""]).slice(0, 4);
    const used = new Set((state.teams[teamIdx] || []).filter((s, i) => i !== slotIdx).map((s) => s.item).filter(Boolean));
    const candidates = [f.item, ...u.items.map((x) => x[0])].filter(Boolean);
    slot.item = candidates.find((id) => !used.has(id) && L.itemById.has(id)) || "";
  }
  function encodeShare() {
    const compact = {
      m: state.mode === "doubles" ? "d" : "s",
      n: state.n,
      k: state.pickMode === "manual" ? "m" : "a",
      t: state.teams.map((t) => t.map((s) => [s.species, s.ability, s.item, s.nature, STATS.map((k) => s.sp[k] | 0), s.moves.filter(Boolean), s.pick | 0]))
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    let bin = "";
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function loadFromHash() {
    const m = /[#&]t=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return false;
    try {
      const bin = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
      const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
      state.mode = c.m === "d" ? "doubles" : "singles";
      state.pickMode = c.k === "m" ? "manual" : "ai";
      if (c.n) state.n = c.n;
      state.teams = c.t.map((t) => t.filter((x) => L.speciesById.has(x[0])).slice(0, PARTY_MAX).map((x) => {
        const s = blankSlot();
        s.species = x[0];
        s.ability = x[1];
        s.item = x[2];
        s.nature = x[3] || "serious";
        STATS.forEach((k, i) => {
          s.sp[k] = (x[4] && x[4][i]) | 0;
        });
        s.moves = (x[5] || []).concat(["", "", "", ""]).slice(0, 4);
        s.pick = x[6] | 0;
        return s;
      }));
      state.teams.forEach((t) => renumberPicks(t));
      history.replaceState(null, "", location.pathname + location.search);
      saveState();
      toast("\u5171\u6709\u3055\u308C\u305F\u8A2D\u5B9A\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F");
      return true;
    } catch {
      return false;
    }
  }
  function bindGlobal() {
    for (const b of document.querySelectorAll("#modeSeg button")) {
      b.addEventListener("click", () => {
        state.mode = b.dataset.mode;
        state.teams.forEach((t) => renumberPicks(t));
        renderAll();
        saveState();
      });
    }
    for (const b of document.querySelectorAll("#pickSeg button")) {
      b.addEventListener("click", () => {
        state.pickMode = b.dataset.pick;
        renderAll();
        saveState();
      });
    }
    for (const b of document.querySelectorAll("#teamTabs button")) {
      b.addEventListener("click", () => {
        state.tab = +b.dataset.t;
        renderTabs();
        saveState();
      });
    }
    $("#nBattles").addEventListener("change", (e) => {
      state.n = +e.target.value;
      saveState();
    });
    $("#runBtn").addEventListener("click", startRun);
    $("#cancelBtn").addEventListener("click", cancelRun);
    $("#sampleBtn").addEventListener("click", () => {
      if (!confirm("\u4E21\u30C1\u30FC\u30E0\u3092\u30B5\u30F3\u30D7\u30EB\uFF08\u63A1\u7528\u7387\u4E0A\u4F4D\uFF09\u306B\u7F6E\u304D\u63DB\u3048\u307E\u3059\u3002\u3088\u308D\u3057\u3044\u3067\u3059\u304B\uFF1F")) return;
      applySample();
      renderAll();
      saveState();
      toast("\u30B5\u30F3\u30D7\u30EB\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F");
    });
    $("#swapBtn").addEventListener("click", () => {
      state.teams.reverse();
      ui.open.clear();
      renderAll();
      saveState();
    });
    $("#shareBtn").addEventListener("click", shareUrl);
    $("#importBtn").addEventListener("click", () => {
      $("#ioMsg").textContent = "";
      $("#ioDialog").showModal();
    });
    $("#exportBtn").addEventListener("click", () => {
      const t = +document.querySelector("input[name=ioTeam]:checked").value;
      $("#ioText").value = exportTeam(state.teams[t]);
    });
    $("#doImportBtn").addEventListener("click", () => {
      const t = +document.querySelector("input[name=ioTeam]:checked").value;
      const { slots, problems } = importTeam($("#ioText").value);
      if (!slots.length) {
        $("#ioMsg").textContent = "\u8AAD\u307F\u8FBC\u3081\u308B\u30DD\u30B1\u30E2\u30F3\u304C\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002" + problems.join(" / ");
        return;
      }
      state.teams[t] = slots.slice(0, PARTY_MAX);
      state.tab = t;
      ui.open.clear();
      renderAll();
      saveState();
      $("#ioMsg").textContent = `${state.teams[t].length}\u4F53\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F\u3002` + (problems.length ? "\uFF08\u6CE8\u610F: " + problems.join(" / ") + "\uFF09" : "");
    });
    $("#undoBtn").addEventListener("click", undo);
    $("#redoBtn").addEventListener("click", redo);
    document.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.target.closest && e.target.closest("input, textarea, select, dialog[open]")) return;
      if (!$("#picker").hidden) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (k === "y" || k === "z" && e.shiftKey) {
        e.preventDefault();
        redo();
      }
    });
    $("#pickClose").addEventListener("click", () => closePicker());
    $("#pickQ").addEventListener("input", () => renderPickList());
    window.addEventListener("popstate", () => {
      if (!$("#picker").hidden) closePicker(true);
    });
    $("#partyClose").addEventListener("click", () => $("#partyDialog").close());
    $("#ocrFile").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) runOcr(f);
    });
    $("#ocrRetry").addEventListener("click", () => {
      $("#ocrFile").value = "";
      $("#ocrFile").click();
    });
    $("#ocrClose").addEventListener("click", () => $("#ocrDialog").close());
    $("#ocrApply").addEventListener("click", applyOcr);
    $("#partySaveBtn").addEventListener("click", saveParty);
  }
  async function shareUrl() {
    const url = `${location.origin}${location.pathname}#t=${encodeShare()}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "\u30C1\u30E3\u30F3\u30D4\u30AA\u30F3\u30BA\u5BFE\u6226\u30B7\u30DF\u30E5\u30EC\u30FC\u30BF\u30FC", url });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("URL\u3092\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F");
    } catch {
      prompt("\u3053\u306EURL\u3092\u30B3\u30D4\u30FC\u3057\u3066\u304F\u3060\u3055\u3044", url);
    }
  }
  function loadParties() {
    try {
      return JSON.parse(localStorage.getItem(PARTY_KEY) || "[]").filter((p) => p && Array.isArray(p.team));
    } catch {
      return [];
    }
  }
  function storeParties(list) {
    try {
      localStorage.setItem(PARTY_KEY, JSON.stringify(list));
    } catch {
      toast("\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\uFF08\u7AEF\u672B\u306E\u4FDD\u5B58\u9818\u57DF\uFF09");
    }
  }
  var partyTeam = 0;
  function openParties(t) {
    partyTeam = t;
    $("#partyTitle").textContent = `\u30D1\u30FC\u30C6\u30A3\u30FC\uFF08\u30C1\u30FC\u30E0${"AB"[t]}\uFF09`;
    const cur = state.teams[t];
    $("#partyName").value = "";
    $("#partyName").placeholder = cur.length ? cur.map((s) => L.speciesById.get(s.species)?.ja).slice(0, 3).join("\u30FB") + (cur.length > 3 ? "\u2026" : "") : "\u540D\u524D";
    $("#partySaveBtn").disabled = !cur.length;
    $("#partySaveBtn").textContent = `\u30C1\u30FC\u30E0${"AB"[t]}\u3092\u4FDD\u5B58`;
    renderPartyList();
    $("#partyDialog").showModal();
  }
  function saveParty() {
    const t = partyTeam;
    const team = state.teams[t];
    if (!team.length) return;
    const name = $("#partyName").value.trim() || $("#partyName").placeholder;
    const list = loadParties();
    const same = list.findIndex((p) => p.name === name);
    const entry = { name, mode: state.mode, team: JSON.parse(JSON.stringify(team)), savedAt: Date.now() };
    if (same >= 0) {
      if (!confirm(`\u300C${name}\u300D\u3092\u4E0A\u66F8\u304D\u3057\u307E\u3059\u304B\uFF1F`)) return;
      list[same] = entry;
    } else {
      list.unshift(entry);
    }
    storeParties(list);
    $("#partyName").value = "";
    renderPartyList();
    toast(`\u300C${name}\u300D\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F`);
  }
  function renderPartyList() {
    const list = loadParties();
    const box = $("#partyList");
    const mk = modeKey();
    const tpls = (DEX.templates && DEX.templates[mk] || []).map((ids) => ids.filter((id) => L.speciesById.has(id))).filter((ids) => ids.length);
    const jaOf = (id) => L.speciesById.get(id).ja;
    const fillIcon = (id) => slotIcon({ species: id, item: usageOf(L.speciesById.get(id))?.fill?.item || "" });
    const tplHTML = tpls.length ? `<h4 class="tplhead">\u30C6\u30F3\u30D7\u30EC\uFF08${state.mode === "doubles" ? "\u30C0\u30D6\u30EB" : "\u30B7\u30F3\u30B0\u30EB"}\uFF09</h4>
		<p class="hint">\u4F7F\u7528\u7387\u7D71\u8A08\u3067\u300C\u3088\u304F\u540C\u3058\u30D1\u30FC\u30C6\u30A3\u30FC\u306B\u3044\u308B\u300D\u30DD\u30B1\u30E2\u30F3\u3092\u7D44\u307F\u5408\u308F\u305B\u305F\u4E26\u3073\u3067\u3059\uFF08\u5B9F\u5728\u306E\u8AB0\u304B\u306E\u30D1\u30FC\u30C6\u30A3\u30FC\u3067\u306F\u3042\u308A\u307E\u305B\u3093\uFF09\u3002\u6280\u30FB\u6301\u3061\u7269\u306A\u3069\u306F\u63A1\u7528\u73871\u4F4D\u306E\u578B\u3067\u5165\u308A\u307E\u3059\u3002</p>
		${tpls.map((ids, k) => `<div class="partyrow tpl" data-k="${k}">
		<div class="pmain"><b>${esc(jaOf(ids[0]))}\u8EF8</b><small>${ids.map((id) => esc(jaOf(id))).join("\u30FB")}</small>
		<div class="picons">${ids.map((id) => iconHTML(fillIcon(id))).join("")}</div></div>
		<div class="pbtns"><button class="mini tload" data-t="0">A\u306B</button><button class="mini tload" data-t="1">B\u306B</button></div></div>`).join("")}` : "";
    const mineHTML = list.length ? "" : '<p class="hint">\u4FDD\u5B58\u3057\u305F\u30D1\u30FC\u30C6\u30A3\u30FC\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002</p>';
    box.innerHTML = mineHTML + list.map((p, i) => `<div class="partyrow" data-i="${i}">
		<div class="pmain"><b>${esc(p.name)}</b><small>${p.mode === "doubles" ? "\u30C0\u30D6\u30EB" : "\u30B7\u30F3\u30B0\u30EB"}\u30FB${p.team.length}\u4F53\u30FB${new Date(p.savedAt).toLocaleDateString("ja-JP")}</small>
		<div class="picons">${p.team.map((s) => iconHTML(slotIcon(s))).join("")}</div></div>
		<div class="pbtns"><button class="mini load" data-t="0">A\u306B</button><button class="mini load" data-t="1">B\u306B</button><button class="mini del" aria-label="\u524A\u9664">\u2715</button></div></div>`).join("") + tplHTML;
    for (const row of box.querySelectorAll(".partyrow.tpl")) {
      const ids = tpls[+row.dataset.k];
      for (const b of row.querySelectorAll(".tload")) {
        b.addEventListener("click", () => {
          const t = +b.dataset.t;
          state.teams[t] = ids.slice(0, PARTY_MAX).map((id) => Object.assign(blankSlot(), { species: id }));
          state.teams[t].forEach((s, i) => applyUsage(s, t, i));
          state.tab = t;
          ui.open.clear();
          renderAll();
          saveState();
          $("#partyDialog").close();
          toast(`\u30C6\u30F3\u30D7\u30EC\u300C${jaOf(ids[0])}\u8EF8\u300D\u3092\u30C1\u30FC\u30E0${"AB"[t]}\u306B\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F`);
        });
      }
    }
    for (const row of box.querySelectorAll(".partyrow:not(.tpl)")) {
      const i = +row.dataset.i;
      for (const b of row.querySelectorAll(".load")) {
        b.addEventListener("click", () => {
          const t = +b.dataset.t;
          const p = loadParties()[i];
          if (!p) return;
          state.teams[t] = p.team.filter((s) => L.speciesById.has(s.species)).slice(0, PARTY_MAX).map((s) => Object.assign(blankSlot(), s));
          state.tab = t;
          ui.open.clear();
          renderAll();
          saveState();
          $("#partyDialog").close();
          toast(`\u300C${p.name}\u300D\u3092\u30C1\u30FC\u30E0${"AB"[t]}\u306B\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F`);
        });
      }
      row.querySelector(".del").addEventListener("click", () => {
        const l = loadParties();
        if (!l[i] || !confirm(`\u300C${l[i].name}\u300D\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F`)) return;
        l.splice(i, 1);
        storeParties(l);
        renderPartyList();
      });
    }
  }
  var ocrTeam = 0;
  var ocrMons = [];
  var ocrBusy = false;
  function openOcr(t) {
    ocrTeam = t;
    $("#ocrFile").value = "";
    $("#ocrFile").click();
  }
  var OCR_STATUS = {
    "loading tesseract core": "\u6587\u5B57\u8A8D\u8B58\u306E\u6E96\u5099\u4E2D\uFF08\u521D\u56DE\u306E\u307F \u7D044MB\uFF09",
    "loading language traineddata": "\u65E5\u672C\u8A9E\u30C7\u30FC\u30BF\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\uFF08\u521D\u56DE\u306E\u307F \u7D042MB\uFF09",
    "initializing api": "\u6587\u5B57\u8A8D\u8B58\u306E\u6E96\u5099\u4E2D",
    "recognizing text": "\u6587\u5B57\u3092\u8AAD\u307F\u53D6\u308A\u4E2D"
  };
  async function runOcr(file) {
    if (ocrBusy) return;
    ocrBusy = true;
    const t = ocrTeam;
    $("#ocrTitle").textContent = `\u30B9\u30AF\u30B7\u30E7\u304B\u3089\u8AAD\u307F\u8FBC\u307F\uFF08\u30C1\u30FC\u30E0${"AB"[t]}\uFF09`;
    $("#ocrBody").innerHTML = '<p class="hint" id="ocrStatus">\u753B\u50CF\u3092\u6E96\u5099\u4E2D\u2026</p><div class="bar"><div class="fill" id="ocrFill"></div></div>';
    $("#ocrApply").hidden = true;
    $("#ocrRetry").disabled = true;
    if (!$("#ocrDialog").open) $("#ocrDialog").showModal();
    try {
      const r = await readParty(file, DEX, modeKey(), (m) => {
        const st = $("#ocrStatus");
        const fill = $("#ocrFill");
        if (st && OCR_STATUS[m.status]) st.textContent = OCR_STATUS[m.status] + (m.progress ? `\u2026 ${Math.round(m.progress * 100)}%` : "\u2026");
        if (fill && m.progress != null) fill.style.width = `${Math.round(m.progress * 100)}%`;
      });
      ocrMons = r.mons;
      renderOcr();
    } catch (e) {
      ocrMons = [];
      $("#ocrBody").innerHTML = `<p class="err">\u8AAD\u307F\u53D6\u308A\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${esc(e.message || e)}</p><p class="hint">\u901A\u4FE1\u72B6\u614B\u3092\u78BA\u8A8D\u3057\u3066\u3001\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002</p>`;
    } finally {
      ocrBusy = false;
      $("#ocrRetry").disabled = false;
    }
  }
  function renderOcr() {
    const t = ocrTeam;
    const body = $("#ocrBody");
    if (!ocrMons.length) {
      body.innerHTML = `<p class="err">\u30DD\u30B1\u30E2\u30F3\u306E\u540D\u524D\u3092\u898B\u3064\u3051\u3089\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002</p>${OCR_HELP}`;
      $("#ocrApply").hidden = true;
      return;
    }
    body.innerHTML = `<p class="hint">${ocrMons.length}\u4F53\u3092\u8AAD\u307F\u53D6\u308A\u307E\u3057\u305F\u3002\u6280\u30FB\u6027\u683C\u30FB\u80FD\u529B\u30DD\u30A4\u30F3\u30C8\u306F\u753B\u9762\u306B\u7121\u3044\u305F\u3081\u3001\u63A1\u7528\u73871\u4F4D\u306E\u578B\u3067\u57CB\u3081\u307E\u3059\uFF08\u8AAD\u307F\u8FBC\u3093\u3060\u3042\u3068\u81EA\u7531\u306B\u76F4\u305B\u307E\u3059\uFF09\u3002\u9055\u3046\u30DD\u30B1\u30E2\u30F3\u306F \u2715 \u3067\u5916\u3057\u3066\u304F\u3060\u3055\u3044\u3002</p>
		<div class="ocrlist">${ocrMons.map((m, i) => {
      const sp = L.speciesById.get(m.species);
      const it = m.item ? L.itemById.get(m.item) : null;
      const note = m.forms > 1 ? `<small class="warn">\u59FF\u306F\u753B\u9762\u304B\u3089\u5206\u304B\u3089\u306A\u3044\u306E\u3067\u300C${esc(sp.ja)}\u300D\u306B\u3057\u307E\u3057\u305F\u3002\u9055\u3048\u3070\u8AAD\u307F\u8FBC\u307F\u5F8C\u306B\u5909\u3048\u3066\u304F\u3060\u3055\u3044</small>` : "";
      return `<div class="ocrrow">${iconHTML(slotIcon({ species: m.species, item: m.item }))}
			<div class="omain"><b>${esc(sp.ja)}</b><span>${it ? esc(it.ja) : '<small class="hint">\u6301\u3061\u7269: \u63A1\u7528\u7387\u304B\u3089</small>'}</span>${note}</div>
			<button class="mini del" data-i="${i}" aria-label="\u5916\u3059">\u2715</button></div>`;
    }).join("")}</div>
		${ocrMons.length < PARTY_MAX ? '<p class="hint">\u8AAD\u3081\u306A\u304B\u3063\u305F\u30DD\u30B1\u30E2\u30F3\u306F\u3001\u8AAD\u307F\u8FBC\u3093\u3060\u3042\u3068\u300C\uFF0B \u30DD\u30B1\u30E2\u30F3\u3092\u8FFD\u52A0\u300D\u3067\u8DB3\u3057\u3066\u304F\u3060\u3055\u3044\u3002</p>' : ""}
		<p class="hint">\u4ECA\u306E\u30C1\u30FC\u30E0${"AB"[t]}\u306F\u7F6E\u304D\u63DB\u308F\u308A\u307E\u3059\uFF08\u753B\u9762\u4E0B\u306E\u300C\u21B6 \u623B\u3059\u300D\u3067\u5143\u306B\u623B\u305B\u307E\u3059\uFF09\u3002</p>`;
    for (const b of body.querySelectorAll(".del")) {
      b.addEventListener("click", () => {
        ocrMons.splice(+b.dataset.i, 1);
        renderOcr();
      });
    }
    $("#ocrApply").hidden = false;
    $("#ocrApply").textContent = `\u30C1\u30FC\u30E0${"AB"[t]}\u306B\u5165\u308C\u308B`;
  }
  var OCR_HELP = `<p class="hint">\u8AAD\u307F\u53D6\u308C\u308B\u306E\u306F\u3001\u81EA\u5206\u306E\u30D1\u30FC\u30C6\u30A3\u30FC\u306E\u540D\u524D\u304C\u6587\u5B57\u3067\u4E26\u3093\u3067\u3044\u308B\u753B\u9762\u3067\u3059\uFF08\u4F8B: \u30E9\u30F3\u30AF\u30D0\u30C8\u30EB\u306E\u300C\u9078\u51FA\u753B\u9762\u300D\u306E\u5DE6\u5074\u3001\u30DC\u30C3\u30AF\u30B9\u306E\u300C\u30C1\u30FC\u30E0\u300D\u306E\u5217\uFF09\u3002<br>
	\u753B\u9762\u5168\u4F53\u3092\u305D\u306E\u307E\u307E\u30B9\u30AF\u30B7\u30E7\u3057\u3066\u304F\u3060\u3055\u3044\uFF08\u5207\u308A\u629C\u304F\u3068\u8AAD\u3081\u306A\u3044\u3053\u3068\u304C\u3042\u308A\u307E\u3059\uFF09\u3002</p>`;
  function applyOcr() {
    const t = ocrTeam;
    const mons = ocrMons.slice(0, PARTY_MAX);
    if (!mons.length) return;
    state.teams[t] = mons.map((m) => Object.assign(blankSlot(), { species: m.species, item: L.itemById.has(m.item) ? m.item : "" }));
    state.teams[t].forEach((s, i) => {
      const keep = s.item;
      applyUsage(s, t, i);
      if (keep) s.item = keep;
    });
    state.tab = t;
    ui.open.clear();
    $("#ocrDialog").close();
    renderAll();
    saveState();
    toast(`\u30C1\u30FC\u30E0${"AB"[t]}\u306B${mons.length}\u4F53\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F`);
  }
  var picker = null;
  function openPicker(title, items, onSelect, opts = {}) {
    picker = { items, onSelect, allowEmpty: opts.allowEmpty, grid: !!opts.grid };
    $("#pickTitle").textContent = title;
    $("#pickQ").value = "";
    $("#pickList").classList.toggle("grid", picker.grid);
    $("#picker").hidden = false;
    document.body.style.overflow = "hidden";
    history.pushState({ picker: true }, "");
    renderPickList();
    if (window.matchMedia("(min-width: 900px)").matches) $("#pickQ").focus();
  }
  function closePicker(fromPop) {
    $("#picker").hidden = true;
    document.body.style.overflow = "";
    picker = null;
    if (!fromPop && history.state && history.state.picker) history.back();
  }
  function renderPickList() {
    if (!picker) return;
    const q = norm($("#pickQ").value);
    const list = q ? picker.items.filter((x) => x.key.includes(q)) : picker.items;
    const max = picker.grid ? 400 : 200;
    let html = "";
    if (picker.allowEmpty) html += `<li data-v=""><div class="main"><b>\uFF08\u306A\u3057\uFF09</b></div></li>`;
    for (const x of list.slice(0, max)) {
      if (picker.grid) {
        html += `<li data-v="${esc(x.value)}" class="${x.disabled ? "dis" : ""}" title="${esc(x.label)}">${x.icon}<span class="gname">${esc(x.label)}</span>${x.badge ? `<span class="gbadge">${x.badge}</span>` : ""}</li>`;
      } else {
        html += `<li data-v="${esc(x.value)}"><div class="main"><b>${esc(x.label)}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</div>${x.right || ""}</li>`;
      }
    }
    if (list.length > max) html += `<li class="more">\u307B\u304B ${list.length - max} \u4EF6\uFF08\u540D\u524D\u3067\u7D5E\u308A\u8FBC\u3093\u3067\u304F\u3060\u3055\u3044\uFF09</li>`;
    if (!list.length) html += '<li class="more">\u898B\u3064\u304B\u308A\u307E\u305B\u3093</li>';
    const ul = $("#pickList");
    ul.innerHTML = html;
    ul.scrollTop = 0;
    ul.onclick = (e) => {
      const li = e.target.closest("li[data-v]");
      if (!li || !picker || li.classList.contains("dis")) return;
      const fn = picker.onSelect;
      closePicker();
      fn(li.dataset.v);
    };
  }
  function typeChips(types) {
    return types.map((t) => `<span class="type" style="background:${TYPE_COLOR[t] || "#888"}">${esc(DEX.types[t] || t)}</span>`).join("");
  }
  function speciesGridItems(team) {
    const inTeam = new Set(team.map((s) => s.species));
    const k = modeKey();
    return DEX.species.slice().sort((a, b) => (a.use?.[k]?.rank || 9999) - (b.use?.[k]?.rank || 9999) || a.num - b.num).map((s) => ({
      value: s.id,
      label: s.ja,
      key: s.key,
      icon: iconHTML(s.icon, 1.5),
      badge: s.use?.[k]?.rank && s.use[k].rank <= 30 ? `${s.use[k].rank}\u4F4D` : "",
      disabled: inTeam.has(s.id)
    }));
  }
  function moveItems(sp) {
    const u = usageOf(sp);
    const rate = new Map(u ? u.moves : []);
    return sp.moves.map((id) => DEX.moves[id]).filter(Boolean).sort((a, b) => (rate.get(b.id) || 0) - (rate.get(a.id) || 0) || a.ja.localeCompare(b.ja, "ja")).map((m) => ({
      value: m.id,
      label: m.ja + (rate.get(m.id) ? `\uFF08\u63A1\u7528\u7387${Math.round(rate.get(m.id) * 100)}%\uFF09` : ""),
      key: m.key,
      sub: `${CAT_JA[m.category]} \u5A01\u529B${m.bp || "-"} \u547D\u4E2D${m.acc || "-"}${m.priority ? ` \u512A\u5148\u5EA6${m.priority > 0 ? "+" : ""}${m.priority}` : ""}\u3000${esc(m.desc)}`,
      right: `<span class="type" style="background:${TYPE_COLOR[m.type] || "#888"}">${esc(m.typeJa)}</span>`
    }));
  }
  function itemItems(sp, team, slot) {
    const mine = new Set(sp ? sp.megas.flatMap((m) => m.items) : []);
    const u = usageOf(sp);
    const rate = new Map(u ? u.items : []);
    const used = new Set(team.filter((s) => s !== slot).map((s) => s.item).filter(Boolean));
    const items = DEX.items.filter((i) => !i.megaStone || mine.has(i.id));
    items.sort((a, b) => (rate.get(b.id) || 0) - (rate.get(a.id) || 0) || mine.has(b.id) - mine.has(a.id) || a.ja.localeCompare(b.ja, "ja"));
    return items.map((i) => ({
      value: i.id,
      label: i.ja + (rate.get(i.id) ? `\uFF08\u63A1\u7528\u7387${Math.round(rate.get(i.id) * 100)}%\uFF09` : "") + (used.has(i.id) ? "\uFF08\u4ED6\u306E\u30DD\u30B1\u30E2\u30F3\u304C\u6240\u6301\uFF09" : ""),
      key: i.key,
      sub: esc(i.desc)
    }));
  }
  function renderAll() {
    for (const b of document.querySelectorAll("#modeSeg button")) b.classList.toggle("on", b.dataset.mode === state.mode);
    for (const b of document.querySelectorAll("#pickSeg button")) b.classList.toggle("on", b.dataset.pick === state.pickMode);
    $("#modeHint").textContent = `\u30D1\u30FC\u30C6\u30A3\u30FC\u6700\u5927${PARTY_MAX}\u4F53\u3002\u5BFE\u6226\u3067\u306F${PICK[state.mode]}\u4F53\u3092\u9078\u51FA\uFF08${PICK[state.mode]}\u4F53\u4EE5\u4E0B\u306A\u3089\u5168\u54E1\uFF09`;
    $("#pickHint").textContent = state.pickMode === "manual" ? `\u5404\u30C1\u30FC\u30E0\u306E\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3066${PICK[state.mode]}\u4F53\u3092\u9078\u3073\u307E\u3059\u3002\u9078\u3093\u3060\u9806\u306B\u51FA\u5834\uFF08\u6700\u521D\u304C\u5148\u767A\uFF09` : "\u304A\u4E92\u3044\u306E\u30D1\u30FC\u30C6\u30A3\u30FC\u3092\u898B\u3066\u3001AI\u304C\u6700\u3082\u826F\u3044\u9078\u51FA\u3092\u3057\u307E\u3059";
    const ns = $("#nBattles");
    if (![...ns.options].some((o) => o.value === String(state.n))) state.n = 500;
    ns.value = String(state.n);
    renderTeam(0);
    renderTeam(1);
    renderTabs();
    const info = DEX.usageInfo && DEX.usageInfo[state.mode];
    $("#usageBadge").textContent = info ? `\u63A1\u7528\u7387: ${info.source}` : "\u63A1\u7528\u7387\u30C7\u30FC\u30BF\u306A\u3057";
  }
  function renderTabs() {
    for (const b of document.querySelectorAll("#teamTabs button")) b.classList.toggle("on", +b.dataset.t === state.tab);
    $("#team0").hidden = state.tab !== 0;
    $("#team1").hidden = state.tab !== 1;
  }
  function renderTeam(t) {
    const team = state.teams[t];
    const bar = $(`#team${t} .partybar`);
    const manual = state.pickMode === "manual";
    const need = Math.min(pickCount(), team.length);
    const nPicked = team.filter((s) => s.pick > 0).length;
    const badge = (s) => {
      if (!manual || !s.pick) return "";
      return `<span class="pbadge ${s.pick <= leadCount() ? "lead" : ""}">${s.pick <= leadCount() ? "\u5148\u767A" : s.pick}</span>`;
    };
    const pickHead = !manual ? "" : team.length <= pickCount() ? `<div class="pickhead">\u9078\u51FA: ${team.length}\u4F53\u4EE5\u4E0B\u306A\u306E\u3067\u5168\u54E1\u51FA\u5834\uFF08\u30BF\u30C3\u30D7\u3057\u305F\u9806\u304C\u5148\u306B\u51FA\u307E\u3059\uFF09</div>` : `<div class="pickhead ${nPicked === need ? "ok" : ""}">\u9078\u51FA <b>${nPicked}/${need}</b>\u3000\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3066\u9078\u3076\uFF08\u6700\u521D\u306E${leadCount() === 2 ? "2\u4F53" : "1\u4F53"}\u304C\u5148\u767A\uFF09</div>`;
    bar.innerHTML = `${pickHead}<div class="picons ${manual ? "manual" : ""}">${team.map((s, i) => `<button class="iconpick ${manual ? s.pick ? "picked" : "unpicked" : ""}" data-i="${i}" title="${esc(L.speciesById.get(s.species)?.ja || "")}" aria-pressed="${manual ? !!s.pick : false}">${iconHTML(slotIcon(s))}${badge(s)}</button>`).join("")}${Array.from({ length: PARTY_MAX - team.length }, () => '<span class="iconempty"></span>').join("")}</div>
		<button class="mini ocrBtn">\u{1F4F7} \u30B9\u30AF\u30B7\u30E7\u304B\u3089</button><button class="mini partyBtn">\u4FDD\u5B58\u30FB\u547C\u3073\u51FA\u3057</button>`;
    for (const b of bar.querySelectorAll(".iconpick")) {
      b.addEventListener("click", () => {
        if (manual) {
          togglePick(t, +b.dataset.i);
          renderTeam(t);
          saveState();
          return;
        }
        const key = `${t}-${b.dataset.i}`;
        ui.open.add(key);
        renderTeam(t);
        const el = $(`#team${t} .slot[data-i="${b.dataset.i}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    bar.querySelector(".partyBtn").addEventListener("click", () => openParties(t));
    bar.querySelector(".ocrBtn").addEventListener("click", () => openOcr(t));
    const box = $(`#team${t} .slots`);
    box.innerHTML = "";
    team.forEach((slot, i) => box.appendChild(renderSlot(t, i)));
    if (team.length < PARTY_MAX) {
      const add = document.createElement("button");
      add.className = "addslot";
      add.textContent = `\uFF0B \u30DD\u30B1\u30E2\u30F3\u3092\u8FFD\u52A0\uFF08${team.length}/${PARTY_MAX}\uFF09`;
      add.addEventListener("click", () => {
        openPicker(`\u30C1\u30FC\u30E0${"AB"[t]}\u306B\u8FFD\u52A0\uFF08\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\uFF09`, speciesGridItems(state.teams[t]), (id) => {
          if (!L.speciesById.get(id)) return;
          const ns = blankSlot();
          ns.species = id;
          state.teams[t].push(ns);
          applyUsage(ns, t, state.teams[t].length - 1);
          ui.open.add(`${t}-${state.teams[t].length - 1}`);
          renderTeam(t);
          saveState();
        }, { grid: true });
      });
      box.appendChild(add);
    }
    const probs = teamProblems(team);
    const tw = $(`#team${t} .teamwarn`);
    tw.innerHTML = probs.map((p) => `\u26A0 ${esc(p)}`).join("<br>");
  }
  function natureLabel(n) {
    return n.plus ? `${n.ja}\uFF08${STAT_SHORT[n.plus]}\u2191${STAT_SHORT[n.minus]}\u2193\uFF09` : `${n.ja}\uFF08\u88DC\u6B63\u306A\u3057\uFF09`;
  }
  function calcStats(sp, slot) {
    const nat = DEX.natures.find((n) => n.id === slot.nature) || {};
    const out = {};
    for (const k of STATS) {
      const base = sp.baseStats[k];
      const v = slot.sp[k] | 0;
      if (k === "hp") {
        out[k] = base + v + 75;
        continue;
      }
      let st = base + v + 20;
      if (nat.plus === k) st = Math.floor(st * 110 / 100);
      else if (nat.minus === k) st = Math.floor(st * 90 / 100);
      out[k] = st;
    }
    return out;
  }
  function moveInfo(id) {
    const m = DEX.moves[id];
    if (!m) return "";
    const parts = [`<span class="type" style="background:${TYPE_COLOR[m.type] || "#888"}">${esc(m.typeJa)}</span>`, CAT_JA[m.category]];
    if (m.bp) parts.push(`\u5A01\u529B${m.bp}`);
    if (m.priority) parts.push(`\u512A\u5148${m.priority > 0 ? "+" : ""}${m.priority}`);
    return parts.join(" ");
  }
  function problemsFor(slot) {
    const sp = L.speciesById.get(slot.species);
    if (!sp) return ["\u3053\u306E\u30EC\u30AE\u30E5\u30EC\u30FC\u30B7\u30E7\u30F3\u3067\u4F7F\u3048\u306A\u3044\u30DD\u30B1\u30E2\u30F3\u3067\u3059"];
    const out = [];
    const total = STATS.reduce((a, k) => a + (slot.sp[k] | 0), 0);
    if (total > 66) out.push(`\u80FD\u529B\u30DD\u30A4\u30F3\u30C8\u306E\u5408\u8A08\u304C66\u3092\u8D85\u3048\u3066\u3044\u307E\u3059\uFF08${total}\uFF09`);
    if (!sp.abilities.includes(slot.ability)) out.push("\u3053\u306E\u7279\u6027\u306F\u6301\u3066\u307E\u305B\u3093");
    const moves = slot.moves.filter(Boolean);
    if (!moves.length) out.push("\u6280\u30921\u3064\u4EE5\u4E0A\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044");
    if (new Set(moves).size !== moves.length) out.push("\u540C\u3058\u6280\u304C\u91CD\u8907\u3057\u3066\u3044\u307E\u3059");
    for (const m of moves) if (!sp.moves.includes(m)) out.push(`${DEX.moves[m]?.ja || m} \u306F\u899A\u3048\u3089\u308C\u307E\u305B\u3093`);
    if (slot.item && !L.itemById.has(slot.item)) out.push("\u3053\u306E\u6301\u3061\u7269\u306F\u4F7F\u3048\u307E\u305B\u3093");
    const it = L.itemById.get(slot.item);
    if (it && it.megaStone && !sp.megas.some((mg) => mg.items.includes(it.id))) out.push("\u3053\u306E\u30DD\u30B1\u30E2\u30F3\u306E\u30E1\u30AC\u30B9\u30C8\u30FC\u30F3\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
    return out;
  }
  function teamProblems(team) {
    const out = [];
    const seenSp = /* @__PURE__ */ new Map();
    const seenIt = /* @__PURE__ */ new Map();
    for (const s of team) {
      const sp = L.speciesById.get(s.species);
      if (!sp) continue;
      const base = toID(sp.name.split("-")[0]);
      seenSp.set(base, (seenSp.get(base) || 0) + 1);
      if (s.item) seenIt.set(s.item, (seenIt.get(s.item) || 0) + 1);
    }
    for (const [k, n] of seenSp) if (n > 1) out.push(`\u540C\u3058\u30DD\u30B1\u30E2\u30F3\u304C${n}\u4F53\u3044\u307E\u3059\uFF08\u30EB\u30FC\u30EB\u3067\u306F1\u4F53\u307E\u3067\uFF09`);
    for (const [k, n] of seenIt) if (n > 1) out.push(`\u6301\u3061\u7269\u300C${L.itemById.get(k)?.ja || k}\u300D\u304C${n}\u4F53\u3067\u91CD\u8907\u3057\u3066\u3044\u307E\u3059\uFF08\u30EB\u30FC\u30EB\u3067\u306F1\u3064\u307E\u3067\uFF09`);
    return out;
  }
  function renderSlot(t, i) {
    const slot = state.teams[t][i];
    const sp = L.speciesById.get(slot.species);
    const key = `${t}-${i}`;
    const open = ui.open.has(key);
    const el = document.createElement("div");
    el.className = "slot" + (open ? " open" : "");
    el.dataset.i = i;
    const item = L.itemById.get(slot.item);
    const probs = problemsFor(slot);
    const head = `<div class="slot-head"><span class="num">${i + 1}</span>
			<button class="iconbtn2 toggle" aria-label="${open ? "\u9589\u3058\u308B" : "\u958B\u304F"}">${iconHTML(slotIcon(slot), 1.2)}</button>
			<button class="pickbtn big sp">${esc(sp.ja)}</button>
			<span class="types">${typeChips(sp.types)}</span>
			${i > 0 ? '<button class="iconbtn up" title="\u4E0A\u3078" aria-label="\u4E0A\u3078">\u2191</button>' : ""}
			<button class="iconbtn del" title="\u5916\u3059" aria-label="\u5916\u3059">\u2715</button></div>`;
    if (!open) {
      el.innerHTML = `${head}
			<button class="summary toggle">${esc(item ? item.ja : "\u6301\u3061\u7269\u306A\u3057")}\uFF0F${slot.moves.filter(Boolean).map((m) => esc(DEX.moves[m]?.ja || m)).join("\u30FB") || "\u6280\u306A\u3057"}
			<span class="chev">\u25BC \u7DE8\u96C6</span></button>
			${probs.length ? `<div class="warns">\u26A0 ${probs.length}\u4EF6\u306E\u6CE8\u610F</div>` : ""}`;
    } else {
      const stats = calcStats(sp, slot);
      const total = STATS.reduce((a, k) => a + (slot.sp[k] | 0), 0);
      const nat = DEX.natures.find((n) => n.id === slot.nature) || {};
      const mega = sp.megas.find((mg) => mg.items.includes(slot.item));
      const u = usageOf(sp);
      el.innerHTML = `${head}
			<div class="row2">
				<div class="field"><label>\u7279\u6027</label><select class="ability">${sp.abilities.map((a) => `<option value="${a}" ${a === slot.ability ? "selected" : ""}>${esc(DEX.abilities[a]?.ja || a)}</option>`).join("")}</select></div>
				<div class="field"><label>\u6027\u683C</label><select class="nature">${DEX.natures.map((n) => `<option value="${n.id}" ${n.id === slot.nature ? "selected" : ""}>${esc(natureLabel(n))}</option>`).join("")}</select></div>
				<div class="field full"><label>\u6301\u3061\u7269</label><button class="pickbtn item ${item ? "" : "empty"}">${esc(item ? item.ja : "\u306A\u3057")}</button></div>
			</div>
			<div class="spbox">${STATS.map((k) => `<div class="spcell">
				<span class="lab ${nat.plus === k ? "plus" : nat.minus === k ? "minus" : ""}">${STAT_JA[k]}</span>
				<input type="number" inputmode="numeric" min="0" max="32" data-stat="${k}" value="${slot.sp[k] | 0}" aria-label="${STAT_JA[k]}\u306E\u80FD\u529B\u30DD\u30A4\u30F3\u30C8">
				<span class="val">${stats[k]}</span></div>`).join("")}</div>
			<div class="sprow">\u80FD\u529B\u30DD\u30A4\u30F3\u30C8 <span class="rem ${total > 66 ? "over" : ""}">${total}/66</span>
				<button class="mini preset" data-p="as">\u653B\u6483\u578B</button><button class="mini preset" data-p="hb">\u7269\u7406\u8010\u4E45</button><button class="mini preset" data-p="hd">\u7279\u6B8A\u8010\u4E45</button><button class="mini preset" data-p="zero">0\u306B</button></div>
			<div class="base">\u7A2E\u65CF\u5024 ${STATS.map((k) => STAT_SHORT[k] + sp.baseStats[k]).join(" ")}</div>
			<div class="moves">${[0, 1, 2, 3].map((j) => {
        const m = DEX.moves[slot.moves[j]];
        return `<div class="move"><button class="pickbtn mv ${m ? "" : "empty"}" data-j="${j}">${esc(m ? m.ja : `\u6280${j + 1}`)}</button><span class="info">${moveInfo(slot.moves[j])}</span></div>`;
      }).join("")}</div>
			${mega ? `<div class="mega">\u2605 \u30E1\u30AC\u30B7\u30F3\u30AB \u2192 ${esc(mega.ja)}\uFF08${mega.types.map((x) => DEX.types[x] || x).join("\u30FB")}\uFF0F${esc(DEX.abilities[mega.ability]?.ja || mega.ability)}\uFF0F${STATS.map((k) => STAT_SHORT[k] + mega.baseStats[k]).join(" ")}\uFF09</div>` : sp.megas.length ? `<div class="mega">\u30E1\u30AC\u30B7\u30F3\u30AB\u53EF: ${sp.megas.map((mg) => `${esc(mg.ja)}\uFF08${mg.items.map((x) => esc(L.itemById.get(x)?.ja || x)).join("/")}\uFF09`).join("\u3001")}</div>` : ""}
			<div class="sprow">${u && u.src === "stats" ? `\u63A1\u7528\u7387\u30C7\u30FC\u30BF\u3042\u308A\uFF08\u4F7F\u7528\u7387${pct(u.usage, 1)}\uFF09` : u && u.src === "random" ? "\u63A1\u7528\u7387\u30C7\u30FC\u30BF\u306A\u3057\uFF08Showdown\u306E\u578B\u3067\u5165\u529B\uFF09" : "\u63A1\u7528\u7387\u30C7\u30FC\u30BF\u306A\u3057\uFF08\u7A2E\u65CF\u5024\u304B\u3089\u81EA\u52D5\u3067\u5165\u529B\uFF09"}
				<button class="mini refill">\u63A1\u7528\u7387\u3067\u5165\u529B\u3057\u76F4\u3059</button><button class="mini toggle">\u25B2 \u9589\u3058\u308B</button></div>
			<div class="warns">${probs.map((p) => `\u26A0 ${esc(p)}`).join("<br>")}</div>`;
    }
    const rerender = () => {
      renderTeam(t);
      saveState();
    };
    for (const b of el.querySelectorAll(".toggle")) {
      b.addEventListener("click", () => {
        if (ui.open.has(key)) ui.open.delete(key);
        else ui.open.add(key);
        renderTeam(t);
      });
    }
    $(".sp", el).addEventListener("click", () => {
      openPicker("\u30DD\u30B1\u30E2\u30F3\u3092\u9078\u3076\uFF08\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\uFF09", speciesGridItems(state.teams[t].filter((s) => s !== slot)), (id) => {
        const s = L.speciesById.get(id);
        if (!s || id === slot.species) return;
        slot.species = id;
        applyUsage(slot, t, i);
        ui.open.add(key);
        rerender();
      }, { grid: true });
    });
    $(".del", el).addEventListener("click", () => {
      state.teams[t].splice(i, 1);
      renumberPicks(state.teams[t]);
      ui.open.clear();
      rerender();
    });
    const up = $(".up", el);
    if (up) up.addEventListener("click", () => {
      const a = state.teams[t];
      [a[i - 1], a[i]] = [a[i], a[i - 1]];
      ui.open.clear();
      rerender();
    });
    if (!open) return el;
    $(".ability", el).addEventListener("change", (e) => {
      slot.ability = e.target.value;
      rerender();
    });
    $(".nature", el).addEventListener("change", (e) => {
      slot.nature = e.target.value;
      rerender();
    });
    $(".item", el).addEventListener("click", () => {
      openPicker("\u6301\u3061\u7269\u3092\u9078\u3076", itemItems(sp, state.teams[t], slot), (id) => {
        slot.item = id || "";
        rerender();
      }, { allowEmpty: true });
    });
    $(".refill", el).addEventListener("click", () => {
      applyUsage(slot, t, i);
      rerender();
      toast("\u63A1\u7528\u7387\u306E\u9AD8\u3044\u578B\u3092\u5165\u529B\u3057\u307E\u3057\u305F");
    });
    for (const inp of el.querySelectorAll(".spbox input")) {
      inp.addEventListener("change", (e) => {
        slot.sp[e.target.dataset.stat] = Math.max(0, Math.min(32, parseInt(e.target.value, 10) || 0));
        rerender();
      });
    }
    for (const b of el.querySelectorAll(".preset")) {
      b.addEventListener("click", () => {
        const z = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        const p = b.dataset.p;
        if (p === "as") {
          const atk = sp.baseStats.atk >= sp.baseStats.spa ? "atk" : "spa";
          z[atk] = 32;
          z.spe = 32;
          z.hp = 2;
        }
        if (p === "hb") {
          z.hp = 32;
          z.def = 32;
          z.spd = 2;
        }
        if (p === "hd") {
          z.hp = 32;
          z.spd = 32;
          z.def = 2;
        }
        slot.sp = z;
        rerender();
      });
    }
    for (const b of el.querySelectorAll(".mv")) {
      b.addEventListener("click", () => {
        const j = +b.dataset.j;
        openPicker(`\u6280${j + 1}\u3092\u9078\u3076\uFF08${sp.ja}\uFF09`, moveItems(sp), (id) => {
          slot.moves[j] = id || "";
          rerender();
        }, { allowEmpty: true });
      });
    }
    return el;
  }
  function poolSize() {
    const hc = navigator.hardwareConcurrency || 2;
    return Math.max(1, Math.min(6, hc - 1));
  }
  function payloadSet(s) {
    const sp = L.speciesById.get(s.species);
    return {
      species: sp ? sp.name : s.species,
      ability: DEX.abilities[s.ability]?.name || s.ability,
      item: L.itemById.get(s.item)?.name || "",
      nature: s.nature,
      sp: { ...s.sp },
      moves: s.moves.filter(Boolean).map((m) => DEX.moves[m]?.name || m)
    };
  }
  function startRun() {
    if (run) return;
    const mn = TEAM_MIN[state.mode];
    for (let t = 0; t < 2; t++) {
      const n = state.teams[t].length;
      if (n < mn || n > PARTY_MAX) {
        alert(`\u30C1\u30FC\u30E0${"AB"[t]}\u306E\u30DD\u30B1\u30E2\u30F3\u3092${mn}\u301C${PARTY_MAX}\u4F53\u306B\u3057\u3066\u304F\u3060\u3055\u3044\uFF08\u73FE\u5728${n}\u4F53\uFF09`);
        state.tab = t;
        renderTabs();
        return;
      }
      for (const s of state.teams[t]) {
        if (!s.moves.some(Boolean)) {
          alert(`\u30C1\u30FC\u30E0${"AB"[t]}\u306E${L.speciesById.get(s.species).ja}\u306B\u6280\u3092\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044`);
          state.tab = t;
          renderTabs();
          return;
        }
      }
      if (state.pickMode === "manual" && n > pickCount()) {
        const got = state.teams[t].filter((s) => s.pick > 0).length;
        if (got !== pickCount()) {
          alert(`\u30C1\u30FC\u30E0${"AB"[t]}\u306E\u9078\u51FA\u3092${pickCount()}\u4F53\u9078\u3093\u3067\u304F\u3060\u3055\u3044\uFF08\u73FE\u5728${got}\u4F53\uFF09\u3002\u4E0A\u306E\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\u3059\u308B\u3068\u9078\u3079\u307E\u3059\u3002`);
          state.tab = t;
          renderTabs();
          $(`#team${t} .partybar`).scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
      }
    }
    const seed = parseInt($("#seed").value, 10) || Math.floor(Math.random() * 1e9);
    const cfg = { mode: state.mode, n: state.n, seed, teams: state.teams.map((t) => t.map(payloadSet)) };
    if (state.pickMode === "manual") cfg.picks = state.teams.map(manualPicks);
    const chunk = cfg.mode === "doubles" ? 10 : 25;
    const tasks = [];
    for (let start = 0, id = 1; start < cfg.n; start += chunk, id++) tasks.push({ taskId: id, start, count: Math.min(chunk, cfg.n - start) });
    run = { cfg, tasks, agg: createAgg(cfg), done: 0, pending: tasks.length, log: null, workers: [], startedAt: performance.now(), error: null };
    $("#runBtn").disabled = true;
    $("#cancelBtn").hidden = false;
    $("#results").hidden = true;
    updateProgress();
    const size = Math.min(poolSize(), tasks.length);
    for (let w = 0; w < size; w++) {
      const worker = new Worker(`engine.js${VER}`);
      worker.onmessage = (e) => onWorkerMessage(worker, e.data);
      worker.onerror = (e) => {
        finishRun(`\u8A08\u7B97\u4E2D\u306B\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F: ${e.message || e}`);
      };
      run.workers.push(worker);
      feed(worker);
    }
  }
  function feed(worker) {
    if (!run) return;
    const task = run.tasks.shift();
    if (!task) return;
    worker.busy = task.taskId;
    worker.postMessage({ type: "run", taskId: task.taskId, cfg: run.cfg, start: task.start, count: task.count });
  }
  function onWorkerMessage(worker, msg) {
    if (!run) return;
    if (msg.type === "progress") {
      run.done += msg.done;
      updateProgress();
    } else if (msg.type === "done") {
      mergeAgg(run.agg, msg.agg);
      if (msg.log) run.log = msg.log;
      run.pending--;
      if (run.pending === 0) finishRun();
      else feed(worker);
    } else if (msg.type === "error") {
      finishRun(`\u8A08\u7B97\u4E2D\u306B\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F: ${msg.error}`);
    }
  }
  function updateProgress() {
    if (!run) return;
    const frac = run.cfg.n ? Math.min(1, run.done / run.cfg.n) : 0;
    const el = (performance.now() - run.startedAt) / 1e3;
    const eta = frac > 0.03 ? el / frac - el : null;
    $("#progFill").style.width = pct(frac);
    $("#progText").textContent = `${run.done.toLocaleString()} / ${run.cfg.n.toLocaleString()} \u6226\uFF08${el.toFixed(1)}\u79D2${eta != null ? `\u30FB\u6B8B\u308A\u7D04${Math.ceil(eta)}\u79D2` : ""}\uFF09`;
  }
  function cancelRun() {
    if (run) finishRun(null, true);
  }
  function finishRun(error, cancelled) {
    const r = run;
    run = null;
    for (const w of r.workers) w.terminate();
    $("#runBtn").disabled = false;
    $("#cancelBtn").hidden = true;
    const elapsed = (performance.now() - r.startedAt) / 1e3;
    $("#results").hidden = false;
    if (error) {
      $("#resultBody").innerHTML = `<p class="err">${esc(error)}</p>`;
      $("#progText").textContent = "\u30A8\u30E9\u30FC";
      return;
    }
    const result = finalize(r.agg);
    $("#progFill").style.width = cancelled ? $("#progFill").style.width : "100%";
    $("#progText").textContent = `${result.n.toLocaleString()} \u6226 ${cancelled ? "\uFF08\u4E2D\u6B62\uFF09" : "\u5B8C\u4E86"}\u30FB${elapsed.toFixed(1)}\u79D2`;
    renderResult(result, r.cfg, r.log, elapsed, cancelled);
    $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function jaSpeciesName(name) {
    const s = L.speciesById.get(toID(name));
    return s ? s.ja : name;
  }
  function jaMoveName(name) {
    const m = DEX.moves[toID(name)];
    return m ? m.ja : name === "Struggle" ? "\u308F\u308B\u3042\u304C\u304D" : name;
  }
  function payloadIcon(s) {
    const sp = L.speciesById.get(toID(s.species));
    if (!sp) return 0;
    const mega = sp.megas.find((mg) => mg.items.includes(toID(s.item)));
    return mega && mega.icon != null ? mega.icon : sp.icon;
  }
  function verdict(score) {
    const d = Math.abs(score - 0.5);
    const side = score > 0.5 ? "\u30C1\u30FC\u30E0A" : "\u30C1\u30FC\u30E0B";
    if (d < 0.05) return "\u4E94\u5206\u4E94\u5206\uFF08\u307B\u307C\u4E92\u89D2\uFF09";
    if (d < 0.15) return `${side}\u304C\u3084\u3084\u6709\u5229`;
    if (d < 0.3) return `${side}\u304C\u6709\u5229`;
    return `${side}\u304C\u5927\u304D\u304F\u6709\u5229`;
  }
  function selectionHTML(cfg, picks) {
    if (!picks) return "";
    const doubles = cfg.mode === "doubles";
    const leadN = doubles ? 2 : 1;
    const manual = !!cfg.picks;
    let html = `<h3>${manual ? "\u9078\u51FA\uFF08\u81EA\u5206\u3067\u9078\u3093\u3060\u3082\u306E\uFF09" : "AI\u306E\u9078\u51FA"}</h3><div class="selbox">`;
    for (let t = 0; t < 2; t++) {
      const team = cfg.teams[t];
      const p = picks[t] || [];
      const out = team.map((s, i) => i).filter((i) => !p.includes(i));
      html += `<div class="selrow"><span class="dot ${t ? "b" : "a"}"></span><b>${"AB"[t]}</b>
			<div class="selmons">${p.map((i, k) => `<span class="selmon ${k < leadN ? "lead" : ""}">${iconHTML(payloadIcon(team[i]))}<small>${k < leadN ? "\u5148\u767A" : "\u63A7\u3048"}</small><span>${esc(jaSpeciesName(team[i].species))}</span></span>`).join("")}
			${out.length ? `<span class="selout">\u9078\u51FA\u5916: ${out.map((i) => esc(jaSpeciesName(team[i].species))).join("\u30FB")}</span>` : ""}</div></div>`;
    }
    html += manual ? '</div><p class="hint">\u9078\u3093\u3060\u9806\u306B\u51FA\u5834\u3057\u307E\u3059\uFF08\u5148\u767A\u306E\u3042\u3068\u306F\u3001AI\u304C\u72B6\u6CC1\u306B\u5FDC\u3058\u3066\u4EA4\u4EE3\u5148\u3092\u9078\u3073\u307E\u3059\uFF09\u3002</p>' : '</div><p class="hint">\u9078\u51FA\u306F\u4E21\u30C1\u30FC\u30E0\u306EAI\u304C\u304A\u4E92\u3044\u306E6\u4F53\u3092\u898B\u3066\u6C7A\u3081\u307E\u3059\uFF08\u76F8\u6027\u306E\u7DCF\u5F53\u305F\u308A\u304B\u3089\u3001\u8AAD\u307F\u5408\u3044\u3067\u6700\u3082\u826F\u3044\u7D44\u307F\u5408\u308F\u305B\uFF09\u3002\u540C\u3058\u8A2D\u5B9A\u306A\u3089\u6BCE\u56DE\u540C\u3058\u9078\u51FA\u3067\u3059\u3002</p>';
    return html;
  }
  function renderResult(r, cfg, log, elapsed, cancelled) {
    if (!r.n) {
      $("#resultBody").innerHTML = "<p>\u7D50\u679C\u304C\u3042\u308A\u307E\u305B\u3093\uFF08\u4E2D\u6B62\u3055\u308C\u307E\u3057\u305F\uFF09\u3002</p>";
      return;
    }
    const label = (t) => (r.picks ? r.picks[t].map((i) => cfg.teams[t][i]) : cfg.teams[t]).map((s) => jaSpeciesName(s.species)).join("\u30FB");
    let html = "";
    if (cancelled) html += `<p class="err">\u4E2D\u6B62\u3057\u307E\u3057\u305F\uFF08${r.n}\u6226\u3076\u3093\u306E\u9014\u4E2D\u96C6\u8A08\uFF09\u3002</p>`;
    html += `<div class="verdict">${verdict(r.score)}</div>`;
    html += `<p class="hint">${cfg.mode === "doubles" ? "\u30C0\u30D6\u30EB" : "\u30B7\u30F3\u30B0\u30EB"}\uFF0F${r.n.toLocaleString()}\u6226\uFF0F\u30B7\u30FC\u30C9 ${cfg.seed}\uFF0F${elapsed.toFixed(1)}\u79D2</p>`;
    html += `<div class="headline">
		<div class="stat a"><div class="k">\u30C1\u30FC\u30E0A \u52DD\u7387</div><div class="v">${pct(r.winRate[0])}</div><div class="s">${r.wins[0].toLocaleString()}\u52DD\u30FB95%\u533A\u9593 ${pct(r.ci[0][0])}\u301C${pct(r.ci[0][1])}</div><div class="s">${esc(label(0))}</div></div>
		<div class="stat b"><div class="k">\u30C1\u30FC\u30E0B \u52DD\u7387</div><div class="v">${pct(r.winRate[1])}</div><div class="s">${r.wins[1].toLocaleString()}\u52DD\u30FB95%\u533A\u9593 ${pct(r.ci[1][0])}\u301C${pct(r.ci[1][1])}</div><div class="s">${esc(label(1))}</div></div>
		<div class="stat"><div class="k">\u5F15\u304D\u5206\u3051</div><div class="v">${pct(r.drawRate)}</div><div class="s">${r.draws.toLocaleString()}\u6226</div></div>
		<div class="stat"><div class="k">\u5E73\u5747\u30BF\u30FC\u30F3\u6570</div><div class="v">${r.avgTurns.toFixed(2)}</div><div class="s">\u52DD\u8005\u306E\u6B8B\u308A A:${r.winLeft[0] != null ? r.winLeft[0].toFixed(1) + "\u4F53" : "-"} B:${r.winLeft[1] != null ? r.winLeft[1].toFixed(1) + "\u4F53" : "-"}</div></div>
	</div>`;
    const wA = r.winRate[0] * 100, wD = r.drawRate * 100, wB = r.winRate[1] * 100;
    html += `<div class="winbar" role="img" aria-label="\u52DD\u7387\u306E\u5185\u8A33">
		<div class="a" style="width:${wA}%">${wA >= 12 ? "A " + wA.toFixed(1) + "%" : ""}</div>
		<div class="d" style="width:${wD}%">${wD >= 12 ? "\u5F15\u5206" : ""}</div>
		<div class="b" style="width:${wB}%">${wB >= 12 ? "B " + wB.toFixed(1) + "%" : ""}</div></div>`;
    if (r.errors) html += `<p class="err">${r.errors}\u6226\u3067\u5185\u90E8\u30A8\u30E9\u30FC\u304C\u3042\u308A\u307E\u3057\u305F\uFF08\u4F8B: ${esc(r.firstError)}\uFF09\u3002</p>`;
    html += selectionHTML(cfg, r.picks);
    html += `<h3>\u6C7A\u7740\u30BF\u30FC\u30F3\u6570\u306E\u5206\u5E03</h3>${histogram(r.turnHist, r.n)}`;
    html += '<h3>\u30DD\u30B1\u30E2\u30F3\u5225\u306E\u6210\u7E3E\uFF08\u51FA\u5834\u3057\u305F\u8A66\u5408\u306E\u5E73\u5747\uFF09</h3><div class="moncards">';
    for (let t = 0; t < 2; t++) {
      const order = r.picks ? r.picks[t] : r.mons[t].map((m, i) => i);
      for (const i of order) {
        const m = r.mons[t][i];
        if (!m || !m.played) continue;
        const s = cfg.teams[t][i];
        const item = s.item ? L.itemById.get(toID(s.item))?.ja || s.item : "\u6301\u3061\u7269\u306A\u3057";
        html += `<div class="moncard"><div class="nm"><span class="dot ${t ? "b" : "a"}"></span>${iconHTML(payloadIcon(s))}${"AB"[t]}\u3000${esc(jaSpeciesName(s.species))}</div>
				<div class="it">${esc(item)}${m.megaRate ? `\uFF0F\u30E1\u30AC\u30B7\u30F3\u30AB ${pct(m.megaRate, 0)}` : ""}</div>
				<div class="nums"><div><b>${pct(m.survival, 0)}</b><span>\u751F\u5B58\u7387</span></div><div><b>${pct(m.avgHp, 0)}</b><span>\u7D42\u4E86\u6642HP</span></div>
				<div><b>${pct(m.avgDealt, 0)}</b><span>\u4E0E\u30C0\u30E1\u30FC\u30B8</span></div><div><b>${m.avgKos.toFixed(2)}</b><span>\u6483\u7834\u6570</span></div></div>
				<div class="mv">${m.moves.slice(0, 6).map((x) => `${esc(jaMoveName(x.name))} ${pct(x.rate, 0)}`).join("\u3001") || "-"}</div></div>`;
      }
    }
    html += '</div><p class="hint">\u4E0E\u30C0\u30E1\u30FC\u30B8\u306F\u76F8\u624B\u306EHP\u3092100%\u3068\u3057\u3066\u4F55\u4F53\u5206\u524A\u3063\u305F\u304B\u306E\u5408\u8A08\uFF08150% = 1.5\u4F53\u5206\uFF09\u3002\u6483\u7834\u6570\u306F\u6700\u5F8C\u306B\u30C0\u30E1\u30FC\u30B8\u3092\u4E0E\u3048\u305F\u30DD\u30B1\u30E2\u30F3\u306B\u6570\u3048\u307E\u3059\u3002\u6280\u306E\u5272\u5408\u306F\u305D\u306E\u30DD\u30B1\u30E2\u30F3\u304C\u4F7F\u3063\u305F\u6280\u306E\u5185\u8A33\uFF08\u4EA4\u4EE3\u306F\u542B\u307F\u307E\u305B\u3093\uFF09\u3002</p>';
    if (log && log.length) html += `<h3>\u5BFE\u6226\u30ED\u30B0\u306E\u4F8B\uFF081\u6226\u76EE\uFF09</h3><details><summary>\u8868\u793A\u3059\u308B\uFF08${log.length}\u884C\uFF09</summary><pre class="log">${esc(log.join("\n"))}</pre></details>`;
    $("#resultBody").innerHTML = html;
  }
  function histogram(hist2, n) {
    const W = 600, H = 140, pad = 4;
    const max = Math.max(1, ...hist2);
    const cols = hist2.length - 1;
    const bw = (W - pad * 2) / cols;
    let svg = `<svg class="hist" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="\u6C7A\u7740\u30BF\u30FC\u30F3\u6570\u306E\u5206\u5E03">`;
    for (let tn = 1; tn < hist2.length; tn++) {
      const h = hist2[tn] / max * (H - 24);
      const x = pad + (tn - 1) * bw;
      svg += `<rect x="${x + 1}" y="${H - 16 - h}" width="${Math.max(1, bw - 2)}" height="${h}"><title>${tn === cols ? "31\u30BF\u30FC\u30F3\u4EE5\u4E0A" : tn + "\u30BF\u30FC\u30F3"}: ${hist2[tn]}\u6226\uFF08${pct(hist2[tn] / n)}\uFF09</title></rect>`;
      if (tn === 1 || tn % 5 === 0 || tn === cols) svg += `<text x="${x + bw / 2}" y="${H - 3}" text-anchor="middle">${tn === cols ? "31+" : tn}</text>`;
    }
    return svg + "</svg>";
  }
  function applySample() {
    const k = modeKey();
    const ranked = DEX.species.filter((s) => s.use?.[k]?.rank).sort((a, b) => a.use[k].rank - b.use[k].rank);
    const teams = [[], []];
    const usedBase = /* @__PURE__ */ new Set();
    let t = 0;
    for (const sp of ranked) {
      if (teams[0].length >= PARTY_MAX && teams[1].length >= PARTY_MAX) break;
      const base = toID(sp.name.split("-")[0]);
      if (usedBase.has(base)) continue;
      usedBase.add(base);
      const megaFill = sp.use[k].fill.item && L.itemById.get(sp.use[k].fill.item)?.megaStone;
      let target = t;
      if (teams[target].length >= PARTY_MAX) target = 1 - target;
      if (megaFill && teams[target].some((s2) => L.itemById.get(s2.item)?.megaStone)) {
        target = 1 - target;
        if (teams[target].length >= PARTY_MAX || teams[target].some((s2) => L.itemById.get(s2.item)?.megaStone)) continue;
      }
      const s = blankSlot();
      s.species = sp.id;
      state.teams = teams;
      teams[target].push(s);
      applyUsage(s, target, teams[target].length - 1);
      t = 1 - t;
    }
    state.teams = teams;
    ui.open.clear();
  }
  var STAT_EN = { hp: "HP", atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe" };
  function exportTeam(team) {
    return team.map((s) => {
      const sp = L.speciesById.get(s.species);
      const item = L.itemById.get(s.item);
      const nat = DEX.natures.find((n) => n.id === s.nature);
      const evs = STATS.filter((k) => s.sp[k]).map((k) => `${s.sp[k]} ${STAT_EN[k]}`).join(" / ");
      return [
        `${sp ? sp.name : s.species}${item ? " @ " + item.name : ""}`,
        `Ability: ${DEX.abilities[s.ability]?.name || s.ability}`,
        "Level: 50",
        evs ? `EVs: ${evs}` : null,
        nat ? `${nat.name} Nature` : null,
        ...s.moves.filter(Boolean).map((m) => `- ${DEX.moves[m]?.name || m}`)
      ].filter(Boolean).join("\n");
    }).join("\n\n");
  }
  function importTeam(text) {
    const slots = [];
    const problems = [];
    for (const block of text.split(/\r?\n\s*\r?\n/)) {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) continue;
      const s = blankSlot();
      let head = lines[0];
      let itemName = "";
      if (head.includes(" @ ")) [head, itemName] = head.split(" @ ").map((x) => x.trim());
      head = head.replace(/\((M|F)\)\s*$/, "").trim();
      const nick = /\(([^()]+)\)\s*$/.exec(head);
      const speciesName = nick ? nick[1] : head;
      const sid = L.species.get(speciesName) || L.species.get(speciesName.toLowerCase()) || L.species.get(toID(speciesName));
      if (!sid) {
        problems.push(`\u4E0D\u660E\u306A\u30DD\u30B1\u30E2\u30F3: ${speciesName}`);
        continue;
      }
      s.species = sid;
      s.ability = L.speciesById.get(sid).abilities[0];
      if (itemName) {
        const iid = L.items.get(itemName) || L.items.get(itemName.toLowerCase()) || L.items.get(toID(itemName));
        if (iid) s.item = iid;
        else problems.push(`\u4E0D\u660E\u306A\u6301\u3061\u7269: ${itemName}`);
      }
      let raw = null;
      for (const line of lines.slice(1)) {
        let m;
        if (m = /^Ability:\s*(.+)$/i.exec(line)) s.ability = toID(m[1]);
        else if (m = /^(EVs|SPs):\s*(.+)$/i.exec(line)) {
          raw = {};
          for (const part of m[2].split("/")) {
            const mm = /(\d+)\s*(HP|Atk|Def|SpA|SpD|Spe)/i.exec(part.trim());
            if (mm) raw[Object.keys(STAT_EN).find((k) => STAT_EN[k].toLowerCase() === mm[2].toLowerCase())] = +mm[1];
          }
        } else if (m = /^(\w+) Nature$/i.exec(line)) s.nature = toID(m[1]);
        else if (m = /^[-~]\s*(.+)$/.exec(line)) {
          const mv = m[1].replace(/\s*\[.*\]$/, "");
          const id = L.moves.get(mv) || L.moves.get(mv.toLowerCase()) || L.moves.get(toID(mv));
          const idx = s.moves.indexOf("");
          if (id && idx >= 0) s.moves[idx] = id;
          else if (!id) problems.push(`\u4E0D\u660E\u306A\u6280: ${mv}`);
        }
      }
      if (raw) {
        const isEV = Object.values(raw).some((v) => v > 32);
        for (const k of STATS) {
          const v = raw[k] || 0;
          s.sp[k] = isEV ? Math.min(32, v >= 4 ? 1 + Math.floor((v - 4) / 8) : 0) : Math.min(32, v);
        }
      }
      slots.push(s);
    }
    return { slots, problems };
  }
})();
