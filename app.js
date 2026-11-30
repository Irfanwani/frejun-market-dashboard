(function () {
  "use strict";

  const D = DATA;
  const companies = D.companies.slice();
  const byId = new Map(companies.map(function (c) { return [c.id, c]; }));
  const CATS = D.categories;
  const FEATURES = D.featureLabels;
  const FEATURE_KEYS = Object.keys(FEATURES);
  const FEATURE_SHORT = {
    transcription: "Transcr.",
    summaries: "Summaries",
    qa: "QA",
    assist: "Assist",
    agents: "Agents",
    models: "Models"
  };

  const state = {
    search: "",
    category: "all",
    segment: "all",
    pricing: "all",
    sortKey: "threatScore",
    sortDir: "desc",
    aiView: "top"
  };

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  const nfInt = new Intl.NumberFormat("en-IN");

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function fmtInt(n) { return nfInt.format(n); }
  function fmtPrice(n) { return n == null ? "—" : "₹" + fmtInt(n); }
  function fmtRevenue(n) { return n == null ? "—" : "₹" + nf.format(n) + " Cr"; }
  function fmtUSD(b) {
    if (b < 1) return "$" + Math.round(b * 1000) + "M";
    var v = b < 10 ? b.toFixed(2) : b.toFixed(1);
    return "$" + v.replace(/0+$/, "").replace(/\.$/, "") + "B";
  }
  function pct(value, max) { return Math.max(0, Math.min(100, (value / max) * 100)); }
  function median(values) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    if (!sorted.length) return 0;
    var mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }
  function truncate(text, n) {
    var s = String(text == null ? "" : text);
    return s.length > n ? s.slice(0, n - 1).trim() + "…" : s;
  }
  function catColor(cat) { return (CATS[cat] && CATS[cat].color) || "#94a3b8"; }
  function threatClass(threat) {
    var t = String(threat || "").toLowerCase();
    if (t === "high") return "threat-high";
    if (t === "medium") return "threat-medium";
    if (t === "low") return "threat-low";
    return "threat-none";
  }
  function confidenceClass(value) {
    return "conf-" + String(value || "medium").toLowerCase();
  }
  function markHTML(c) {
    return '<span class="company-mark" style="--cat:' + catColor(c.category) + '" aria-hidden="true">' + esc(c.mark) + "</span>";
  }
  function scoreCell(value) {
    return '<div class="score-cell"><span>' + Number(value).toFixed(1) + '</span><span class="mini-bar"><i style="width:' + (value * 10) + '%"></i></span></div>';
  }
  function fundingValue(c) {
    if (c.funding === 0) return "Bootstrapped";
    if (typeof c.funding === "number") return "$" + fmtInt(c.funding) + "M";
    return "—";
  }
  function fundingSub(c) {
    if (c.funding === 0) return "No institutional capital";
    if (typeof c.funding === "number") return c.valuation && c.valuation !== "—" ? c.valuation : "raised";
    return c.fundingLabel;
  }
  function revenueMeta(c) {
    var l = String(c.revenueLabel || "").toLowerCase();
    if (l.indexOf("fy25") !== -1) return "FY25";
    if (l.indexOf("arr") !== -1) return "ARR";
    if (l.indexOf("est.") !== -1) return "estimate";
    if (l.indexOf("2024") !== -1) return "2024";
    return "reported";
  }

  /* ---------- KPI + market context ---------- */

  function renderKPIs() {
    var kpis = [
      { label: "Competitors mapped", value: "25", sub: "26 companies across <strong>6</strong> strategic categories", accent: "blue" },
      { label: "Revenue gap", value: "200×", sub: "<strong>Exotel ₹490.5 Cr</strong> vs FreJun ₹2.45 Cr*", accent: "rose" },
      { label: "FreJun G2", value: "4.7★", sub: "91 reviews · highest among 50+ review peers", accent: "teal" },
      { label: "Entry seat price", value: "₹1,349", sub: "+2% vs the <strong>₹1,325</strong> published-peer median", accent: "amber" },
      { label: "AI cost wedge", value: "1.5–3×", sub: "AI vs human, per connected minute in India", accent: "violet" },
      { label: "India CPaaS CAGR", value: "23.1%", sub: "$1.12B (2025) → <strong>$3.9B</strong> (2031)", accent: "green" }
    ];
    $("#kpiStrip").innerHTML = kpis.map(function (k) {
      return '<article class="kpi-card" data-accent="' + k.accent + '"><div class="kpi-label">' + k.label + "</div>" +
        '<div class="kpi-value">' + k.value + "</div>" +
        '<div class="kpi-sub">' + k.sub + "</div></article>";
    }).join("");
  }

  function renderMarket() {
    var markets = [
      { m: D.market.cpaas, year: "2031" },
      { m: D.market.ucaas, year: "2032" },
      { m: D.market.convai, year: "2031" }
    ];
    var max = Math.max.apply(null, markets.map(function (x) { return x.m.value2031 || x.m.value2032; }));
    $("#marketCards").innerHTML = markets.map(function (x) {
      var m = x.m;
      var target = m.value2031 || m.value2032;
      return '<div class="market-row">' +
        '<div class="market-row-head"><span>' + esc(m.label) + '</span><span class="cagr">+' + m.cagr + '% CAGR</span></div>' +
        '<div class="market-values"><strong>' + fmtUSD(m.value2025) + '</strong><span>2025</span><span class="to">→</span><strong class="target">' + fmtUSD(target) + '</strong><span>' + x.year + '</span></div>' +
        '<div class="market-bar" aria-hidden="true"><span class="market-fill" style="width:' + pct(target, max) + '%"></span><span class="market-now" style="left:' + pct(m.value2025, max) + '%"></span></div>' +
        '<div class="market-source">' + esc(m.source) + '</div></div>';
    }).join("");

    var h = D.market.humanCostPerMin;
    var a = D.market.aiCostPerMin;
    var axisMax = 8;
    function rangeHTML(lo, hi, cls) {
      return '<div class="range-track"><span class="range-fill ' + cls + '" style="left:' + pct(lo, axisMax) + '%;width:' + pct(hi - lo, axisMax) + '%"></span></div>';
    }
    $("#unitEconomics").innerHTML =
      '<div class="cost-block">' +
        '<div class="cost-row"><div class="cost-head"><span>Human telecaller · all-in</span><span>₹' + h[0] + "–" + h[1] + ' / min</span></div>' + rangeHTML(h[0], h[1], "human") + "</div>" +
        '<div class="cost-row"><div class="cost-head"><span>AI voice agent · blended</span><span>₹' + a[0] + "–" + a[1] + ' / min</span></div>' + rangeHTML(a[0], a[1], "ai") + "</div>" +
        '<div class="cost-axis"><span>₹0</span><span>₹2</span><span>₹4</span><span>₹6</span><span>₹8</span></div>' +
        '<div class="cost-badge">AI is 1.5–3× cheaper — not 10×</div>' +
      "</div>";

    var surge = (D.market.voiceFunding.y2026 / D.market.voiceFunding.y2025);
    $("#demandReality").innerHTML =
      '<div><strong>' + D.market.vendorCount + '</strong><span>voice-AI vendors</span></div>' +
      '<div><strong>' + esc(D.market.buyerCount) + '</strong><span>enterprise buyers</span></div>' +
      '<div><strong>' + surge.toFixed(1) + '×</strong><span>funding surge</span></div>';
    $("#demandNote").textContent = "$" + D.market.voiceFunding.y2026 + "M raised " + D.market.voiceFunding.period + " 2026 vs $" + D.market.voiceFunding.y2025 + "M in 2025. ~$" + D.market.cumulativeFunding + "M cumulative across ~" + D.market.vendorCount + " vendors.";

    $("#marketNotes").innerHTML = D.market.notes.map(function (n) {
      return '<div class="note-card">' + esc(n) + "</div>";
    }).join("");
  }

  /* ---------- Comparison table ---------- */

  function populateFilters() {
    $("#categoryFilter").innerHTML = '<option value="all">All categories</option>' + Object.keys(CATS).map(function (cat) {
      return '<option value="' + esc(cat) + '">' + esc(cat) + "</option>";
    }).join("");
    var segments = [];
    companies.forEach(function (c) { if (segments.indexOf(c.segment) === -1) segments.push(c.segment); });
    segments.sort();
    $("#segmentFilter").innerHTML = '<option value="all">All segments</option>' + segments.map(function (seg) {
      return '<option value="' + esc(seg) + '">' + esc(seg) + "</option>";
    }).join("");
  }

  function getFiltered() {
    var rows = companies.filter(function (c) {
      var hay = [c.name, c.category, c.segment, c.hq, c.differentiator, c.crm, c.channels.join(" ")].join(" ").toLowerCase();
      if (state.search && hay.indexOf(state.search) === -1) return false;
      if (state.category !== "all" && c.category !== state.category) return false;
      if (state.segment !== "all" && c.segment !== state.segment) return false;
      if (state.pricing === "published" && typeof c.price !== "number") return false;
      if (state.pricing === "custom" && typeof c.price === "number") return false;
      return true;
    });
    var dir = state.sortDir === "asc" ? 1 : -1;
    rows.sort(function (a, b) {
      var va = a[state.sortKey];
      var vb = b[state.sortKey];
      if (va == null && vb == null) return a.name.localeCompare(b.name);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "string") return va.localeCompare(vb) * dir;
      return (va - vb) * dir;
    });
    return rows;
  }

  function updateSortUI() {
    $$("#comparisonTable thead th").forEach(function (th) {
      var key = th.getAttribute("data-key");
      var active = key === state.sortKey;
      var arrow = th.querySelector(".sort-arrow");
      th.classList.toggle("sorted", active);
      th.setAttribute("aria-sort", active ? (state.sortDir === "asc" ? "ascending" : "descending") : "none");
      if (arrow) arrow.textContent = active ? (state.sortDir === "asc" ? "↑" : "↓") : "";
    });
  }

  function renderActiveFilters() {
    var chips = [];
    if (state.search) chips.push({ key: "search", label: 'Search: "' + state.search + '"' });
    if (state.category !== "all") chips.push({ key: "category", label: state.category });
    if (state.segment !== "all") chips.push({ key: "segment", label: state.segment });
    if (state.pricing !== "all") chips.push({ key: "pricing", label: state.pricing === "published" ? "Published price" : "Custom / usage" });
    if (!chips.length) { $("#activeFilters").innerHTML = ""; return; }
    $("#activeFilters").innerHTML = chips.map(function (chip) {
      return '<span class="filter-chip">' + esc(chip.label) + '<button type="button" data-clear="' + chip.key + '" aria-label="Remove ' + esc(chip.label) + ' filter">×</button></span>';
    }).join("") + '<button class="reset-btn" type="button" data-clear="all">Clear all</button>';
  }

  function rowHTML(c) {
    var price = typeof c.price === "number" ? fmtPrice(c.price) : '<span class="muted">Custom</span>';
    var rev = c.revenue == null ? "—" : fmtRevenue(c.revenue);
    var g2 = c.g2 == null ? "—" : '<span class="g2-cell"><span class="star">★</span>' + c.g2.toFixed(1) + "</span>";
    var g2Sub = c.g2 == null ? "No G2 sample" : c.reviews + (c.reviews === 1 ? " review" : " reviews") + (c.reviews > 0 && c.reviews < 30 ? " · small" : "");
    return '<tr class="company-row' + (c.id === "frejun" ? " is-frejun" : "") + '" data-id="' + c.id + '" tabindex="0" aria-label="Open profile for ' + esc(c.name) + '">' +
      '<td><div class="company-cell">' + markHTML(c) + '<div><div class="company-name">' + esc(c.name) + (c.id === "frejun" ? '<span class="you-tag">YOU</span>' : "") + '</div><div class="company-hq">' + esc(c.hq) + " · " + c.founded + "</div></div></div></td>" +
      '<td><span class="cat-chip" style="--cat:' + catColor(c.category) + '">' + esc(c.category) + "</span></td>" +
      '<td><span class="segment-tag">' + esc(c.segment) + "</span></td>" +
      '<td><div class="price-cell"><strong>' + price + '</strong><span class="cell-sub" title="' + esc(c.priceLabel) + '">' + esc(c.priceLabel) + "</span></div></td>" +
      "<td>" + scoreCell(c.ai) + "</td>" +
      "<td>" + scoreCell(c.india) + "</td>" +
      '<td><div class="price-cell"><strong title="' + esc(c.revenueLabel + ". " + c.revenueNote) + '">' + rev + '</strong><span class="cell-sub">' + esc(revenueMeta(c)) + "</span></div></td>" +
      '<td><div class="price-cell"><strong>' + esc(fundingValue(c)) + '</strong><span class="cell-sub" title="' + esc(c.fundingLabel) + '">' + esc(fundingSub(c)) + "</span></div></td>" +
      '<td><div class="price-cell"><strong>' + g2 + '</strong><span class="cell-sub" title="' + esc(c.g2Note) + '">' + esc(g2Sub) + "</span></div></td>" +
      '<td><span class="threat-pill ' + threatClass(c.threat) + '">' + esc(c.threat) + '</span><span class="cell-sub">' + (c.id === "frejun" ? "reference" : c.threatScore.toFixed(1) + "/10") + "</span></td>" +
      "</tr>";
  }

  function renderTable() {
    var rows = getFiltered();
    $("#rowCount").innerHTML = "Showing <strong>" + rows.length + "</strong> of " + companies.length;
    updateSortUI();
    renderActiveFilters();
    var tbody = $("#tableBody");
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="10"><div class="table-empty"><strong>No companies match those filters.</strong>Try a broader search or reset the filters.</div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(rowHTML).join("");
  }

  /* ---------- CSV export ---------- */

  var CSV_COLUMNS = [
    { h: "Data as of", v: function () { return "2026-11-30"; } },
    { h: "Company", v: function (c) { return c.name; } },
    { h: "Category", v: function (c) { return c.category; } },
    { h: "Segment", v: function (c) { return c.segment; } },
    { h: "Founded", v: function (c) { return c.founded; } },
    { h: "HQ", v: function (c) { return c.hq; } },
    { h: "Entry price (INR/user/mo)", v: function (c) { return c.price == null ? "" : c.price; } },
    { h: "Price detail", v: function (c) { return c.priceLabel; } },
    { h: "Pricing model", v: function (c) { return c.pricingModel; } },
    { h: "Trial", v: function (c) { return c.trial; } },
    { h: "AI depth (0-10)", v: function (c) { return c.ai; } },
    { h: "India fit (0-10)", v: function (c) { return c.india; } },
    { h: "Revenue (INR Cr)", v: function (c) { return c.revenue == null ? "" : c.revenue; } },
    { h: "Revenue detail", v: function (c) { return c.revenueLabel; } },
    { h: "Revenue note", v: function (c) { return c.revenueNote; } },
    { h: "Funding (USD M)", v: function (c) { return c.funding == null ? "" : c.funding; } },
    { h: "Funding detail", v: function (c) { return c.fundingLabel; } },
    { h: "Valuation", v: function (c) { return c.valuation; } },
    { h: "Employees", v: function (c) { return c.employees == null ? "" : c.employees; } },
    { h: "Customers", v: function (c) { return c.customers; } },
    { h: "G2 rating", v: function (c) { return c.g2 == null ? "" : c.g2; } },
    { h: "G2 reviews", v: function (c) { return c.reviews; } },
    { h: "Threat level", v: function (c) { return c.threat; } },
    { h: "Threat score (0-10)", v: function (c) { return c.threatScore; } },
    { h: "Channels", v: function (c) { return c.channels.join("; "); } },
    { h: "CRM integrations", v: function (c) { return c.crm; } },
    { h: "Differentiator", v: function (c) { return c.differentiator; } },
    { h: "Why it matters", v: function (c) { return c.why; } },
    { h: "Strengths", v: function (c) { return c.strengths.join("; "); } },
    { h: "Watchouts", v: function (c) { return c.watchouts.join("; "); } },
    { h: "Pricing notes", v: function (c) { return c.pricingNotes; } },
    { h: "Feature depth", v: function (c) { return FEATURE_KEYS.map(function (k) { return FEATURES[k] + ": " + c.features[k]; }).join("; "); } },
    { h: "Confidence", v: function (c) { return c.confidence; } },
    { h: "Sources", v: function (c) { return c.sources.map(function (s) { return s.label + " — " + s.url; }).join(" | "); } }
  ];

  function csvCell(value) {
    var s = value == null ? "" : String(value);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCSV(rows, mode) {
    if (!rows.length) { showToast("No rows to export"); return; }
    var header = CSV_COLUMNS.map(function (col) { return csvCell(col.h); }).join(",");
    var lines = rows.map(function (c) {
      return CSV_COLUMNS.map(function (col) { return csvCell(col.v(c)); }).join(",");
    });
    var csv = "\uFEFF" + [header].concat(lines).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "frejun-competitive-landscape_2026-11-30_" + mode + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    showToast("Exported " + rows.length + " companies as CSV");
  }

  /* ---------- Core events ---------- */

  function bindCoreEvents() {
    $("#searchInput").addEventListener("input", function (e) {
      state.search = e.target.value.trim().toLowerCase();
      renderTable();
    });
    $("#categoryFilter").addEventListener("change", function (e) {
      state.category = e.target.value;
      renderTable();
    });
    $("#segmentFilter").addEventListener("change", function (e) {
      state.segment = e.target.value;
      renderTable();
    });
    $("#pricingFilter").addEventListener("change", function (e) {
      state.pricing = e.target.value;
      renderTable();
    });
    $("#resetFilters").addEventListener("click", resetFilters);
    $("#activeFilters").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-clear]");
      if (!btn) return;
      var key = btn.getAttribute("data-clear");
      if (key === "all") { resetFilters(); return; }
      if (key === "search") { state.search = ""; $("#searchInput").value = ""; }
      if (key === "category") { state.category = "all"; $("#categoryFilter").value = "all"; }
      if (key === "segment") { state.segment = "all"; $("#segmentFilter").value = "all"; }
      if (key === "pricing") { state.pricing = "all"; $("#pricingFilter").value = "all"; }
      renderTable();
    });
    $$("#comparisonTable thead .sort-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-sort");
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = (key === "name" || key === "category" || key === "segment") ? "asc" : "desc";
        }
        renderTable();
      });
    });
    $("#tableBody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) openDrawer(tr.getAttribute("data-id"));
    });
    $("#tableBody").addEventListener("keydown", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openDrawer(tr.getAttribute("data-id"));
      }
    });
    $("#exportAllBtn").addEventListener("click", function () {
      exportCSV(companies.slice().sort(function (a, b) { return b.threatScore - a.threatScore; }), "all");
    });
    $("#exportViewBtn").addEventListener("click", function () {
      exportCSV(getFiltered(), "view");
    });
  }

  function resetFilters() {
    state.search = "";
    state.category = "all";
    state.segment = "all";
    state.pricing = "all";
    $("#searchInput").value = "";
    $("#categoryFilter").value = "all";
    $("#segmentFilter").value = "all";
    $("#pricingFilter").value = "all";
    renderTable();
  }

  /* ---------- Chart helpers ---------- */

  function bindChartClicks(selector) {
    var root = $(selector);
    if (!root || root.getAttribute("data-bound") === "1") return;
    root.setAttribute("data-bound", "1");
    root.addEventListener("click", function (e) {
      var hit = e.target.closest("[data-id]");
      if (hit) openDrawer(hit.getAttribute("data-id"));
    });
  }

  function svgOpen(w, h, label) {
    return '<svg viewBox="0 0 ' + w + " " + h + '" style="--chart-w:' + w + 'px" role="img" aria-label="' + esc(label) + '" preserveAspectRatio="xMidYMid meet">';
  }

  function placePointLabels(items, bounds) {
    var candidates = [
      { anchor: "start", dx: 10, dy: -7 },
      { anchor: "end", dx: -10, dy: -7 },
      { anchor: "start", dx: 10, dy: 14 },
      { anchor: "end", dx: -10, dy: 14 },
      { anchor: "middle", dx: 0, dy: -14 },
      { anchor: "middle", dx: 0, dy: 21 },
      { anchor: "start", dx: 18, dy: -22 },
      { anchor: "end", dx: -18, dy: -22 },
      { anchor: "start", dx: 18, dy: 29 },
      { anchor: "end", dx: -18, dy: 29 }
    ];
    var placed = [];
    items.forEach(function (item) {
      var textW = item.name.length * 5.4 + 2;
      var chosen = null;
      candidates.forEach(function (cand) {
        if (chosen) return;
        var x = item.cx + cand.dx;
        var y = item.cy + cand.dy;
        var left = cand.anchor === "end" ? x - textW : cand.anchor === "middle" ? x - textW / 2 : x;
        var right = left + textW;
        var top = y - 8;
        var bottom = y + 3;
        if (left < bounds.left || right > bounds.right || top < bounds.top || bottom > bounds.bottom) return;
        var collides = placed.some(function (rect) {
          return !(right < rect.left - 3 || left > rect.right + 3 || bottom < rect.top - 3 || top > rect.bottom + 3);
        });
        if (!collides) chosen = { x: x, y: y, anchor: cand.anchor, left: left, right: right, top: top, bottom: bottom };
      });
      if (!chosen) {
        var fallback = candidates[0];
        var fx = item.cx + fallback.dx;
        var fy = item.cy + fallback.dy;
        var fleft = fx;
        chosen = { x: fx, y: fy, anchor: fallback.anchor, left: fleft, right: fleft + textW, top: fy - 8, bottom: fy + 3 };
      }
      placed.push(chosen);
      item.label = chosen;
    });
    return items;
  }

  /* ---------- Price ladder ---------- */

  function renderPriceChart() {
    var rows = companies.filter(function (c) { return typeof c.price === "number"; }).sort(function (a, b) { return a.price - b.price; });
    var W = 860;
    var rowH = 35;
    var top = 64;
    var left = 148;
    var right = 96;
    var H = top + rows.length * rowH + 42;
    var barW = W - left - right;
    var axisMax = 3000;
    var x = function (v) { return left + (v / axisMax) * barW; };
    var med = median(rows.map(function (c) { return c.price; }));
    var ticks = [0, 500, 1000, 1500, 2000, 2500, 3000];
    var svg = svgOpen(W, H, "Published entry price per user per month");
    svg += '<text x="' + left + '" y="17" class="chart-axis-title">Entry list price · ₹ / user / month · annual billing</text>';

    ticks.forEach(function (t) {
      var tx = x(t);
      svg += '<line x1="' + tx + '" y1="' + (top - 14) + '" x2="' + tx + '" y2="' + (H - 36) + '" class="chart-grid vertical"></line>';
      svg += '<text x="' + tx + '" y="34" text-anchor="middle" class="chart-axis">₹' + fmtInt(t) + "</text>";
    });

    var medX = x(med);
    svg += '<line x1="' + medX + '" y1="' + (top - 18) + '" x2="' + medX + '" y2="' + (H - 34) + '" class="median-line"></line>';
    var medLabelX = Math.max(left + 28, Math.min(W - right - 10, medX));
    svg += '<text x="' + medLabelX + '" y="' + (top - 18) + '" text-anchor="middle" class="median-label">MEDIAN ₹' + fmtInt(Math.round(med)) + "</text>";

    rows.forEach(function (c, i) {
      var y = top + i * rowH;
      var color = c.id === "frejun" ? "#5eead4" : catColor(c.category);
      var opacity = c.id === "frejun" ? 1 : 0.72;
      var tip = c.name + "\n" + c.priceLabel + "\n" + c.category + " · " + c.segment;
      svg += '<g class="chart-hit' + (c.id === "frejun" ? " is-you" : "") + '" data-id="' + c.id + '" data-tip="' + esc(tip) + '">';
      svg += '<title>' + esc(tip) + "</title>";
      svg += '<text x="' + (left - 12) + '" y="' + (y + 14) + '" text-anchor="end" class="chart-label">' + esc(c.name) + "</text>";
      svg += '<rect x="' + left + '" y="' + y + '" width="' + barW + '" height="19" rx="4" class="bar-track"></rect>';
      svg += '<rect x="' + left + '" y="' + y + '" width="' + Math.max(3, x(c.price) - left) + '" height="19" rx="4" fill="' + color + '" opacity="' + opacity + '"' + (c.id === "frejun" ? ' stroke="#b9fff5" stroke-width="0.8"' : "") + "></rect>";
      svg += '<text x="' + (x(c.price) + 8) + '" y="' + (y + 13.5) + '" class="chart-value">' + fmtPrice(c.price) + "</text>";
      svg += '<text x="' + (left + 7) + '" y="' + (y + 13.5) + '" class="chart-value chart-value-inline">' + fmtPrice(c.price) + "</text>";
      svg += "</g>";
    });

    svg += '<text x="' + left + '" y="' + (H - 12) + '" class="chart-axis-title">14 vendors with published per-seat pricing · custom/usage vendors excluded</text>';
    svg += "</svg>";
    $("#priceChart").innerHTML = svg;
    bindChartClicks("#priceChart");
    renderPriceNotes();
  }

  function renderPriceNotes() {
    var published = companies.filter(function (c) { return typeof c.price === "number"; });
    var custom = companies.filter(function (c) { return typeof c.price !== "number"; });
    var frejun = byId.get("frejun");
    var justcall = byId.get("justcall");
    var medianPrice = Math.round(median(published.map(function (c) { return c.price; })));
    $("#priceNotes").innerHTML =
      '<div class="price-note"><div class="price-note-kicker">The median trap</div><h4>FreJun is priced at the market median</h4><p>₹' + fmtInt(frejun.price) + " vs a ₹" + fmtInt(medianPrice) + " median. It is ~45% below JustCall's ₹" + fmtInt(justcall.price) + " entry, but 2.3× TeleCMI's ₹587 and 35% above Acefone's ₹999. The headline price is not the moat.</p></div>" +
      '<div class="price-note"><div class="price-note-kicker">The bundle gap</div><h4>AI-included is the real price advantage</h4><p>JustCall gates AI coaching and QA at $89/user/mo. Acefone prices AI voice agents at ₹1–2/min. FreJun bundles AI insights at ₹0.85/min, so the effective comparison is better than the sticker comparison — if sales can prove it.</p></div>' +
      '<div class="price-note"><div class="price-note-kicker">The hidden battlefield</div><h4>Twelve vendors hide behind custom pricing</h4><p>Exotel, Gupshup, Observe, Gnani and others quote per deal. Their entry price is not a number; it is a procurement process. FreJun should publish a mid-market tier before those vendors define the category price.</p></div>';
    $("#customPriceList").innerHTML = custom.map(function (c) {
      return "<span>" + esc(c.name) + "</span>";
    }).join("");
  }

  /* ---------- AI heatmap ---------- */

  function renderHeatmap() {
    var rows = companies.slice().sort(function (a, b) {
      return (b.ai - a.ai) || (b.threatScore - a.threatScore);
    });
    var view = state.aiView === "all" ? rows : rows.slice(0, 15);
    var head = "<thead><tr><th>Company</th>" + FEATURE_KEYS.map(function (k) {
      return '<th title="' + esc(FEATURES[k]) + '">' + esc(FEATURE_SHORT[k]) + "</th>";
    }).join("") + "<th>AI score</th></tr></thead>";
    var body = "<tbody>" + view.map(function (c) {
      return '<tr class="heat-row' + (c.id === "frejun" ? " is-you" : "") + '" data-id="' + c.id + '">' +
        '<td><div class="heat-company">' + markHTML(c) + '<div><span class="heat-company-name">' + esc(c.name) + '</span><span class="heat-company-cat">' + esc(c.category) + "</span></div></div></td>" +
        FEATURE_KEYS.map(function (k) {
          var v = c.features[k];
          var word = v === 2 ? "Strong / native" : v === 1 ? "Partial / add-on" : "None / not disclosed";
          return '<td><span class="heat-dot l' + v + '" title="' + esc(FEATURES[k] + ": " + word) + '">' + (v === 2 ? "●" : v === 1 ? "◐" : "·") + "</span></td>";
        }).join("") +
        '<td><span class="heat-score">' + c.ai.toFixed(1) + '<span class="mini-bar"><i style="width:' + (c.ai * 10) + '%"></i></span></span></td>' +
        "</tr>";
    }).join("") + "</tbody>";
    $("#aiHeatmap").innerHTML = '<table class="heat-table">' + head + body + "</table>";

    if ($("#aiHeatmap").getAttribute("data-bound") !== "1") {
      $("#aiHeatmap").setAttribute("data-bound", "1");
      $("#aiHeatmap").addEventListener("click", function (e) {
        var row = e.target.closest("tr[data-id]");
        if (row) openDrawer(row.getAttribute("data-id"));
      });
    }

    if ($("#aiViewToggle").getAttribute("data-bound") !== "1") {
      $("#aiViewToggle").setAttribute("data-bound", "1");
      $("#aiViewToggle").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-view]");
        if (!btn) return;
        state.aiView = btn.getAttribute("data-view");
        $$("#aiViewToggle .seg-btn").forEach(function (b) { b.classList.toggle("active", b === btn); });
        renderHeatmap();
      });
    }

    var frejun = byId.get("frejun");
    var aiMedian = median(companies.map(function (c) { return c.ai; }));
    var agentCount = companies.filter(function (c) { return c.features.agents >= 1; }).length;
    var modelCount = companies.filter(function (c) { return c.features.models >= 2; }).length;
    $("#aiCallouts").innerHTML =
      '<div class="ai-callout"><div class="label">FreJun position</div><strong>' + frejun.ai.toFixed(1) + ' / 10</strong><p>Peer median is ' + aiMedian.toFixed(1) + '. FreJun is credible but not differentiated by AI depth alone; its edge is bundling AI into the seat and the CRM workflow.</p></div>' +
      '<div class="ai-callout"><div class="label">Bundled, not gated</div><strong>₹0.85 / min</strong><p>FreJun prices AI insights per minute and includes them in paid plans. JustCall gates AI coaching at $89/user/mo; Acefone charges ₹1–2/min for AI voice agents.</p></div>' +
      '<div class="ai-callout"><div class="label">The model gap</div><strong>' + modelCount + ' / ' + companies.length + '</strong><p>Only Gnani, Dialpad and Convin score full marks for proprietary speech/LLM depth. ' + agentCount + ' of ' + companies.length + ' ship some agent capability. Teler should orchestrate models, not build one.</p></div>';
  }

  /* ---------- Capital vs revenue ---------- */

  function renderCapitalChart() {
    var rows = companies.filter(function (c) { return typeof c.funding === "number" && typeof c.revenue === "number"; });
    var W = 900;
    var H = 560;
    var m = { l: 80, r: 30, t: 44, b: 64 };
    var xMax = Math.log10(450 + 1);
    var yMax = Math.log10(40000);
    var sx = function (v) { return m.l + (Math.log10(v + 1) / xMax) * (W - m.l - m.r); };
    var sy = function (v) { return H - m.b - (Math.log10(Math.max(v, 1)) / yMax) * (H - m.t - m.b); };
    var svg = svgOpen(W, H, "Funding raised versus revenue, log scales");
    svg += '<text x="' + m.l + '" y="18" class="chart-axis-title">Revenue · ₹ crore · log scale</text>';
    svg += '<text x="' + (W - m.r) + '" y="' + (H - 12) + '" text-anchor="end" class="chart-axis-title">Capital raised · USD million · log scale</text>';

    var yTicks = [1, 10, 100, 1000, 10000, 40000];
    yTicks.forEach(function (t) {
      var y = sy(t);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" class="chart-grid"></line>';
      svg += '<text x="' + (m.l - 10) + '" y="' + (y + 3) + '" text-anchor="end" class="chart-axis">' + (t === 1 ? "₹1 Cr" : "₹" + fmtInt(t) + " Cr") + "</text>";
    });

    var xTicks = [0, 1, 10, 50, 100, 250, 400];
    xTicks.forEach(function (t) {
      var x = sx(t);
      svg += '<line x1="' + x + '" y1="' + m.t + '" x2="' + x + '" y2="' + (H - m.b) + '" class="chart-grid vertical"></line>';
      svg += '<text x="' + x + '" y="' + (H - m.b + 18) + '" text-anchor="middle" class="chart-axis">' + (t === 0 ? "$0" : "$" + fmtInt(t) + "M") + "</text>";
    });

    var qx = sx(50);
    var qy = sy(200);
    svg += '<line x1="' + qx + '" y1="' + m.t + '" x2="' + qx + '" y2="' + (H - m.b) + '" class="quad-line"></line>';
    svg += '<line x1="' + m.l + '" y1="' + qy + '" x2="' + (W - m.r) + '" y2="' + qy + '" class="quad-line"></line>';
    svg += '<text x="' + (m.l + 8) + '" y="' + (m.t + 15) + '" class="quad-label">EFFICIENT AT SCALE</text>';
    svg += '<text x="' + (W - m.r - 8) + '" y="' + (m.t + 15) + '" text-anchor="end" class="quad-label">FUNDED SCALE</text>';
    svg += '<text x="' + (m.l + 8) + '" y="' + (H - m.b - 9) + '" class="quad-label">SUB-SCALE</text>';
    svg += '<text x="' + (W - m.r - 8) + '" y="' + (H - m.b - 9) + '" text-anchor="end" class="quad-label">FUNDED CHALLENGERS</text>';

    var capitalLabelIds = ["frejun", "bolna", "exotel", "sarv", "justcall", "gupshup", "dialpad", "aircall", "gnani", "yellow", "acefone"];
    var capitalLabels = rows.filter(function (c) {
      return capitalLabelIds.indexOf(c.id) !== -1;
    }).map(function (c) {
      return { name: c.name, cx: sx(c.funding), cy: sy(c.revenue) };
    });
    placePointLabels(capitalLabels, { left: m.l + 2, right: W - m.r - 2, top: m.t + 8, bottom: H - m.b - 2 });

    rows.forEach(function (c) {
      var cx = sx(c.funding);
      var cy = sy(c.revenue);
      var r = 5 + Math.sqrt(Math.min(c.employees || 50, 5000) / 5000) * 10;
      var color = catColor(c.category);
      var tip = c.name + "\nFunding: " + c.fundingLabel + "\nRevenue: " + c.revenueLabel + "\n" + c.category + " · " + c.segment;
      svg += '<g class="point-group" data-id="' + c.id + '" data-tip="' + esc(tip) + '">';
      svg += '<title>' + esc(tip) + "</title>";
      if (c.id === "frejun") svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 5) + '" class="you-ring"></circle>';
      svg += '<circle class="point" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '" fill-opacity="0.72" stroke="#07101e" stroke-width="1.8"></circle>';
      svg += "</g>";
    });

    capitalLabels.forEach(function (item) {
      svg += '<text class="point-label" x="' + item.label.x + '" y="' + item.label.y + '" text-anchor="' + item.label.anchor + '">' + esc(item.name) + "</text>";
    });

    svg += "</svg>";
    $("#capitalChart").innerHTML = svg;
    bindChartClicks("#capitalChart");

    var cats = [];
    rows.forEach(function (c) { if (cats.indexOf(c.category) === -1) cats.push(c.category); });
    $("#capitalLegend").innerHTML = cats.map(function (cat) {
      return '<span class="legend-item"><span class="legend-swatch" style="--sw:' + catColor(cat) + '"></span>' + esc(cat) + "</span>";
    }).join("") + '<span class="legend-note">Bubble = employees · n = ' + rows.length + "</span>";

    $("#capitalReadout").innerHTML =
      '<div class="readout-item"><strong>FreJun</strong><span>Zero institutional funding and ₹2.45 Cr disclosed revenue. High capital efficiency, but the least room for error in the set.</span></div>' +
      '<div class="readout-item"><strong>Efficient scale</strong><span>Exotel (₹490.5 Cr), Sarv (₹227 Cr) and Acefone (₹139 Cr) show India voice can reach scale without mega-rounds. Their constraint is growth, not survival.</span></div>' +
      '<div class="readout-item"><strong>Funded growth</strong><span>Gupshup, Dialpad, Aircall and Yellow.ai bought scale with $100M+ raises. Teler cannot match that spend; it needs a focused wedge and channel leverage.</span></div>';
  }

  /* ---------- Threat map ---------- */

  function threatColor(threat) {
    var t = String(threat || "").toLowerCase();
    if (t === "high") return "#fb7185";
    if (t === "medium") return "#fbbf24";
    return "#60a5fa";
  }

  function renderThreatChart() {
    var rows = companies.filter(function (c) { return c.id !== "frejun"; });
    var W = 680;
    var H = 500;
    var m = { l: 48, r: 26, t: 42, b: 56 };
    var xMin = 5, xMax = 10, yMin = 4, yMax = 10;
    var sx = function (v) { return m.l + ((v - xMin) / (xMax - xMin)) * (W - m.l - m.r); };
    var sy = function (v) { return H - m.b - ((v - yMin) / (yMax - yMin)) * (H - m.t - m.b); };
    var svg = svgOpen(W, H, "Threat map: India fit versus threat score");
    svg += '<text x="' + m.l + '" y="18" class="chart-axis-title">Threat to FreJun · 0–10 analyst score</text>';
    svg += '<text x="' + (W - m.r) + '" y="' + (H - 12) + '" text-anchor="end" class="chart-axis-title">India fit · 0–10</text>';

    for (var yv = 4; yv <= 10; yv++) {
      var y = sy(yv);
      svg += '<line x1="' + m.l + '" y1="' + y + '" x2="' + (W - m.r) + '" y2="' + y + '" class="chart-grid"></line>';
      svg += '<text x="' + (m.l - 9) + '" y="' + (y + 3) + '" text-anchor="end" class="chart-axis">' + yv + "</text>";
    }
    for (var xv = 5; xv <= 10; xv++) {
      var x = sx(xv);
      svg += '<line x1="' + x + '" y1="' + m.t + '" x2="' + x + '" y2="' + (H - m.b) + '" class="chart-grid vertical"></line>';
      svg += '<text x="' + x + '" y="' + (H - m.b + 17) + '" text-anchor="middle" class="chart-axis">' + xv + "</text>";
    }

    var qx = sx(8.5);
    var qy = sy(7.5);
    svg += '<line x1="' + qx + '" y1="' + m.t + '" x2="' + qx + '" y2="' + (H - m.b) + '" class="quad-line"></line>';
    svg += '<line x1="' + m.l + '" y1="' + qy + '" x2="' + (W - m.r) + '" y2="' + qy + '" class="quad-line"></line>';
    svg += '<text x="' + (m.l + 8) + '" y="' + (m.t + 14) + '" class="quad-label">GLOBAL PRESSURE</text>';
    svg += '<text x="' + (W - m.r - 8) + '" y="' + (m.t + 14) + '" text-anchor="end" class="quad-label">DIRECT THREAT</text>';
    svg += '<text x="' + (m.l + 8) + '" y="' + (H - m.b - 8) + '" class="quad-label">WATCH</text>';
    svg += '<text x="' + (W - m.r - 8) + '" y="' + (H - m.b - 8) + '" text-anchor="end" class="quad-label">ADJACENT</text>';

    var threatLabelIds = ["exotel", "ozonetel", "myoperator", "sarv", "justcall", "acefone", "bolna", "squadstack", "callhippo"];
    var threatLabels = rows.filter(function (c) {
      return threatLabelIds.indexOf(c.id) !== -1;
    }).map(function (c) {
      return { name: c.name, cx: sx(c.india), cy: sy(c.threatScore) };
    });
    placePointLabels(threatLabels, { left: m.l + 2, right: W - m.r - 2, top: m.t + 26, bottom: H - m.b - 2 });

    rows.forEach(function (c) {
      var cx = sx(c.india);
      var cy = sy(c.threatScore);
      var r = 5 + ((c.ai - 4) / 6) * 7;
      var color = threatColor(c.threat);
      var tip = c.name + "\nThreat: " + c.threatScore.toFixed(1) + "/10 · India fit: " + c.india.toFixed(1) + "/10\n" + c.category;
      svg += '<g class="point-group" data-id="' + c.id + '" data-tip="' + esc(tip) + '">';
      svg += '<title>' + esc(tip) + "</title>";
      svg += '<circle class="point" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '" fill-opacity="0.7" stroke="#07101e" stroke-width="1.8"></circle>';
      svg += "</g>";
    });

    threatLabels.forEach(function (item) {
      svg += '<text class="point-label" x="' + item.label.x + '" y="' + item.label.y + '" text-anchor="' + item.label.anchor + '">' + esc(item.name) + "</text>";
    });

    svg += "</svg>";
    $("#threatChart").innerHTML = svg;
    bindChartClicks("#threatChart");

    var top = companies.filter(function (c) { return c.id !== "frejun"; }).sort(function (a, b) { return b.threatScore - a.threatScore; }).slice(0, 8);
    $("#threatList").innerHTML = top.map(function (c, i) {
      return '<div class="threat-row" data-id="' + c.id + '" role="button" tabindex="0">' +
        '<div class="threat-rank">' + String(i + 1).padStart(2, "0") + "</div>" +
        '<div class="threat-main"><div class="threat-name"><span class="cat-dot" style="--cat:' + catColor(c.category) + '"></span>' + esc(c.name) + '</div><div class="threat-why">' + esc(truncate(c.why, 96)) + "</div></div>" +
        '<div class="threat-score-wrap"><div class="threat-score-num">' + c.threatScore.toFixed(1) + '</div><div class="threat-score-bar"><i style="width:' + (c.threatScore * 10) + '%"></i></div></div>' +
        "</div>";
    }).join("");

    if ($("#threatList").getAttribute("data-bound") !== "1") {
      $("#threatList").setAttribute("data-bound", "1");
      $("#threatList").addEventListener("click", function (e) {
        var row = e.target.closest("[data-id]");
        if (row) openDrawer(row.getAttribute("data-id"));
      });
      $("#threatList").addEventListener("keydown", function (e) {
        var row = e.target.closest("[data-id]");
        if (row && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openDrawer(row.getAttribute("data-id"));
        }
      });
    }
  }



  /* ---------- Insights, plan, watchlist, sources ---------- */

  function renderInsights() {
    $("#insightGrid").innerHTML = D.insights.map(function (item) {
      return '<article class="insight-card" data-tone="' + esc(item.tone) + '">' +
        '<div class="insight-top"><span class="insight-num">' + esc(item.n) + '</span><span class="insight-kicker">' + esc(item.kicker) + "</span></div>" +
        "<h3>" + esc(item.title) + "</h3>" +
        '<div class="insight-stat"><strong>' + esc(item.stat) + "</strong><span>" + esc(item.statLabel) + "</span></div>" +
        '<p class="insight-body">' + esc(item.body) + "</p>" +
        '<div class="insight-action"><strong>Move</strong>' + esc(item.action) + "</div>" +
        "</article>";
    }).join("");
  }

  function renderActionPlan() {
    $("#actionGrid").innerHTML = D.actionPlan.map(function (phase) {
      return '<div class="action-card"><span class="action-horizon">' + esc(phase.horizon) + "</span>" +
        "<h4>" + esc(phase.title) + "</h4>" +
        '<ul class="action-list">' + phase.moves.map(function (move) { return "<li>" + esc(move) + "</li>"; }).join("") + "</ul></div>";
    }).join("");
  }

  function renderWatchlist() {
    $("#watchlistGrid").innerHTML = D.watchlist.map(function (w) {
      return '<article class="watch-card"><div class="watch-head"><div><div class="watch-name">' + esc(w.name) + '</div><div class="watch-type">' + esc(w.type) + '</div></div><span class="threat-pill ' + threatClass(w.threat) + '">' + esc(w.threat) + "</span></div>" +
        '<p class="watch-signal">' + esc(w.signal) + "</p>" +
        '<p class="watch-why"><strong>Why watch:</strong> ' + esc(w.why) + "</p></article>";
    }).join("");
  }

  function renderSources() {
    $("#methodology").innerHTML = D.methodology.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("");
    $("#sourceGroups").innerHTML = D.sources.map(function (group) {
      return '<div class="source-group"><h4>' + esc(group.group) + "</h4><ul>" +
        group.items.map(function (item) {
          return '<li><a href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">' + esc(item.label) + "</a></li>";
        }).join("") + "</ul></div>";
    }).join("");
    $("#disclaimer").innerHTML = "<strong>Disclaimer.</strong> " + esc(D.disclaimer);
  }

  /* ---------- Navigation ---------- */

  function addPanHint(afterEl, text) {
    if (!afterEl) return;
    var next = afterEl.nextElementSibling;
    if (next && next.classList && next.classList.contains("pan-hint")) {
      next.textContent = text;
      return;
    }
    var hint = document.createElement("p");
    hint.className = "pan-hint";
    hint.textContent = text;
    afterEl.insertAdjacentElement("afterend", hint);
  }

  function setupPanHints() {
    $$(".chart-wrap").forEach(function (wrap) {
      addPanHint(wrap, "Swipe horizontally to explore the full chart →");
    });
    addPanHint($("#aiHeatmap"), "Swipe horizontally to compare all six AI capabilities →");
    addPanHint($(".table-scroll"), "Swipe horizontally · tap any row for the full profile");
  }

  function setupNav() {
    var links = $$(".nav-link");
    var sections = $$("main section[id]");
    if (!sections.length) return;
    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.getAttribute("id");
          links.forEach(function (link) {
            link.classList.toggle("active", link.getAttribute("href") === "#" + id);
          });
        });
      }, { rootMargin: "-18% 0px -72% 0px", threshold: 0 });
      sections.forEach(function (section) { observer.observe(section); });
    }
  }

  /* ---------- Drawer ---------- */

  var lastFocused = null;

  function snapCell(label, value, small) {
    return '<div class="snap-cell"><div class="snap-label">' + esc(label) + '</div><div class="snap-value' + (small ? " small" : "") + '">' + esc(value) + "</div></div>";
  }

  function renderDrawer(c) {
    $("#drawerMark").setAttribute("style", "--cat:" + catColor(c.category));
    $("#drawerMark").textContent = c.mark;
    $("#drawerCategory").textContent = c.category + " · " + c.segment;
    $("#drawerTitle").textContent = c.name;
    $("#drawerHq").textContent = c.hq + " · founded " + c.founded;

    var threatBadge = c.id === "frejun"
      ? '<span class="threat-pill threat-none">Reference company</span>'
      : '<span class="threat-pill ' + threatClass(c.threat) + '">' + esc(c.threat) + " threat · " + c.threatScore.toFixed(1) + "/10</span>";
    var g2Value = c.g2 == null ? "—" : c.g2.toFixed(1) + " / 5";
    var g2Small = c.g2 == null ? "No G2 sample" : c.reviews + (c.reviews === 1 ? " review" : " reviews") + (c.reviews > 0 && c.reviews < 30 ? " · small sample" : "");

    var snapshot = '<div class="drawer-snapshot">' +
      snapCell("Entry price", typeof c.price === "number" ? fmtPrice(c.price) + " / user / mo" : c.priceLabel) +
      snapCell("Revenue", c.revenue == null ? "Not disclosed" : fmtRevenue(c.revenue), true) +
      snapCell("Funding", fundingValue(c), true) +
      snapCell("Valuation", c.valuation || "—", true) +
      snapCell("Employees", c.employees == null ? "—" : fmtInt(c.employees)) +
      snapCell("Customers", c.customers || "—", true) +
      snapCell("G2 rating", g2Value, true) +
      snapCell("Threat", c.id === "frejun" ? "Reference" : c.threat + " · " + c.threatScore.toFixed(1) + "/10") +
      "</div>";

    var features = FEATURE_KEYS.map(function (key) {
      var v = c.features[key];
      var pips = [0, 1].map(function (i) {
        return '<i class="' + (i < v ? (v === 2 ? "on" : "partial") : "") + '"></i>';
      }).join("");
      var level = v === 2 ? "Strong" : v === 1 ? "Partial" : "None";
      return '<div class="feature-row"><span>' + esc(FEATURES[key]) + '</span><span class="feature-pips">' + pips + '</span><span class="feature-level">' + level + "</span></div>";
    }).join("");

    var sources = c.sources.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + "</a></li>";
    }).join("");

    $("#drawerBody").innerHTML =
      '<div class="drawer-badges">' + threatBadge +
        '<span class="conf-badge ' + confidenceClass(c.confidence) + '">' + esc(c.confidence) + " confidence</span>" +
        '<span class="conf-badge">' + esc(c.pricingModel) + "</span>" +
        '<span class="conf-badge">' + esc(c.trial) + "</span>" +
      "</div>" +
      snapshot +
      (c.revenueNote ? '<div class="drawer-caveat"><strong>Revenue note.</strong> ' + esc(c.revenueNote) + "</div>" : "") +
      (c.g2Note ? '<div class="drawer-caveat"><strong>G2 note.</strong> ' + esc(c.g2Note) + "</div>" : "") +
      '<div class="drawer-section"><h4>Why it matters</h4><p>' + esc(c.why) + "</p></div>" +
      '<div class="drawer-section"><h4>Positioning</h4><p>' + esc(c.differentiator) + "</p></div>" +
      '<div class="drawer-cols">' +
        '<div class="drawer-section"><h4>Strengths</h4><ul class="bullet-list">' + c.strengths.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul></div>" +
        '<div class="drawer-section"><h4>Watchouts</h4><ul class="bullet-list neg">' + c.watchouts.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul></div>" +
      "</div>" +
      '<div class="drawer-section"><h4>Pricing detail</h4><p>' + esc(c.pricingNotes) + "</p></div>" +
      '<div class="drawer-section"><h4>Capability depth</h4><div class="feature-list">' + features + "</div></div>" +
      '<div class="drawer-section"><h4>Channels &amp; integrations</h4><div class="tag-row">' + c.channels.map(function (ch) { return '<span class="tag">' + esc(ch) + "</span>"; }).join("") + "</div><p><strong>CRM:</strong> " + esc(c.crm) + "</p></div>" +
      '<div class="drawer-section"><h4>Sources</h4><ul class="drawer-source-list">' + sources + "</ul></div>";
  }

  function openDrawer(id) {
    var c = byId.get(id);
    if (!c) return;
    lastFocused = document.activeElement;
    renderDrawer(c);
    $("#drawer").classList.add("open");
    $("#drawer").setAttribute("aria-hidden", "false");
    $("#drawerOverlay").classList.add("show");
    $("#drawerOverlay").setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    setTimeout(function () { $("#drawerClose").focus(); }, 60);
  }

  function closeDrawer() {
    $("#drawer").classList.remove("open");
    $("#drawer").setAttribute("aria-hidden", "true");
    $("#drawerOverlay").classList.remove("show");
    $("#drawerOverlay").setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function setupDrawer() {
    $("#drawerOverlay").addEventListener("click", closeDrawer);
    $("#drawerClose").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("#drawer").classList.contains("open")) closeDrawer();
    });
    setupTooltip();
  }

  /* ---------- Tooltip & toast ---------- */

  function setupTooltip() {
    var tooltip = $("#tooltip");
    function position(e) {
      var pad = 14;
      var w = tooltip.offsetWidth;
      var h = tooltip.offsetHeight;
      var x = e.clientX + pad;
      var y = e.clientY + pad;
      if (x + w > window.innerWidth - 8) x = e.clientX - w - pad;
      if (y + h > window.innerHeight - 8) y = e.clientY - h - pad;
      tooltip.style.left = Math.max(8, x) + "px";
      tooltip.style.top = Math.max(8, y) + "px";
    }
    function hide() {
      tooltip.classList.remove("show");
      tooltip.setAttribute("aria-hidden", "true");
    }
    document.addEventListener("pointerover", function (e) {
      var el = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (!el) return;
      tooltip.textContent = el.getAttribute("data-tip");
      tooltip.classList.add("show");
      tooltip.setAttribute("aria-hidden", "false");
      position(e);
    });
    document.addEventListener("pointermove", function (e) {
      if (tooltip.classList.contains("show")) position(e);
    });
    document.addEventListener("pointerout", function (e) {
      var el = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (el && !el.contains(e.relatedTarget)) hide();
    });
    window.addEventListener("scroll", hide, { passive: true });
  }

  var toastTimer = null;
  function showToast(message) {
    var el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }



  function init() {
    populateFilters();
    bindCoreEvents();
    renderKPIs();
    renderMarket();
    renderTable();
    renderPriceChart();
    renderHeatmap();
    renderCapitalChart();
    renderThreatChart();
    renderInsights();
    renderActionPlan();
    renderWatchlist();
    renderSources();
    setupPanHints();
    setupNav();
    setupDrawer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
