/* BC Internal Medicine — map + relocation guide */
(function () {
  "use strict";

  var JOBS = (window.DATA && window.DATA.jobs) || [];
  var COMM = (window.DATA && window.DATA.communities) || {};
  var META = (window.DATA && window.DATA.meta) || {};

  var HA_COLOR = {
    "Fraser Health": "#2563eb",
    "Interior Health": "#ea580c",
    "Island Health": "#059669",
    "Northern Health": "#7c3aed",
    "Vancouver Coastal Health": "#dc2626",
    "Providence Health Care": "#db2777",
    "PHSA": "#64748b"
  };
  var haColor = function (h) { return HA_COLOR[h] || "#64748b"; };

  var NS = function (v) { return !v || v === "Not stated" || v === "Unknown" || v === "" ; };

  /* population strings are long and sourced ("20,499 in the City of Cranbrook and
     27,040 in the census agglomeration") — pull the leading figure for chrome */
  function popShort(c) {
    if (!c) return "";
    if (c.populationNum) return c.populationNum.toLocaleString("en-CA");
    var m = String(c.population || "").match(/[\d][\d,]{2,}/);
    return m ? m[0] : "";
  }

  var state = {
    q: "", ha: "", comm: "", practice: "", sort: "community",
    chips: {}, selected: null, view: "map"
  };

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* ---------- leads = one card per unique posting text ---------- */
  var LEADS = JOBS.filter(function (j) { return j.isGroupLead; });

  /* ================= filtering ================= */

  function matches(j) {
    var c = COMM[j.community] || {};
    if (state.ha && j.healthAuthority !== state.ha) return false;
    if (state.comm && j.community !== state.comm) return false;
    if (state.practice && j.practiceType !== state.practice) return false;

    var ch = state.chips;
    if (ch.icu && NS(j.icu)) return false;
    if (ch.icu && /^no\b/i.test(j.icu)) return false;
    if (ch.nocall && !NS(j.call)) return false;
    if (ch.hospital && j.siteType !== "Hospital") return false;
    if (ch.clinic && j.siteType !== "Clinic") return false;
    if (ch.teaching && NS(j.teaching)) return false;
    if (ch.new && !j.isNew) return false;

    if (state.q) {
      var hay = [j.code, j.community, j.site, j.headline, j.summary, j.description,
                 j.healthAuthority, j.specialInterest, j.practiceType, c.knownFor,
                 (j.groupCodes || []).join(" ")].join(" ").toLowerCase();
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
    }
    return true;
  }

  function filtered() {
    var out = LEADS.filter(matches);
    var pop = function (j) { var c = COMM[j.community]; return (c && c.populationNum) || 0; };
    var home = function (j) { var c = COMM[j.community]; return (c && c.detachedHomePriceNum) || 0; };
    var byC = function (a, b) { return a.community.localeCompare(b.community) || a.code.localeCompare(b.code); };
    var s = state.sort;
    if (s === "ha") out.sort(function (a, b) { return a.healthAuthority.localeCompare(b.healthAuthority) || byC(a, b); });
    else if (s === "pop-desc") out.sort(function (a, b) { return pop(b) - pop(a) || byC(a, b); });
    else if (s === "pop-asc") out.sort(function (a, b) { return (pop(a) || 1e12) - (pop(b) || 1e12) || byC(a, b); });
    else if (s === "home-asc") out.sort(function (a, b) { return (home(a) || 1e12) - (home(b) || 1e12) || byC(a, b); });
    else if (s === "home-desc") out.sort(function (a, b) { return home(b) - home(a) || byC(a, b); });
    else out.sort(byC);
    return out;
  }

  /* ================= sidebar list ================= */

  function jobTags(j) {
    var t = [];
    if (j.isNew) t.push('<span class="tag new">New</span>');
    if (j.groupSize_ > 1) t.push('<span class="tag dup">' + j.groupSize_ + " listings</span>");
    if (j.siteType) t.push('<span class="tag">' + esc(j.siteType) + "</span>");
    if (!NS(j.callSplit)) t.push('<span class="tag">Call ' + esc(j.callSplit) + "</span>");
    else if (!NS(j.call) && /required|yes|shared/i.test(j.call)) t.push('<span class="tag">Call req.</span>');
    if (!NS(j.icu) && !/^no\b/i.test(j.icu)) t.push('<span class="tag icu">ICU</span>');
    return t.join("");
  }

  function renderList() {
    var rows = filtered();
    var list = $("#list");
    $("#countPill").textContent = rows.length + " of " + LEADS.length + " listings";

    if (!rows.length) {
      list.innerHTML = '<div class="empty">No positions match these filters.<br>Try clearing a filter.</div>';
      return;
    }
    var html = "", lastGroup = null;
    var groupKey = function (j) {
      if (state.sort === "ha") return j.healthAuthority;
      if (state.sort.indexOf("pop") === 0 || state.sort.indexOf("home") === 0) return null;
      return j.community;
    };
    rows.forEach(function (j) {
      var g = groupKey(j);
      if (g && g !== lastGroup) {
        var c = COMM[j.community];
        var ps = popShort(c);
        var extra = (state.sort === "community" && ps) ? " · pop. " + esc(ps) : "";
        html += '<div class="group-head">' + esc(g) + (state.sort === "community" ? extra : "") + "</div>";
        lastGroup = g;
      }
      html += '<article class="card' + (state.selected === j.id ? " active" : "") +
        '" data-id="' + j.id + '" style="--ha:' + haColor(j.healthAuthority) + '" tabindex="0">' +
        '<div class="card-top"><span class="card-code">' + esc(j.code) + '</span>' +
        '<span class="tag ha">' + esc(j.healthAuthority.replace(" Health", "").replace(" Care", "")) + "</span></div>" +
        "<h3>" + esc(j.headline || j.subspecialty) + "</h3>" +
        '<div class="where">' + esc(j.community) + (j.site ? " · " + esc(j.site) : "") + "</div>" +
        '<div class="meta">' + jobTags(j) + "</div></article>";
    });
    list.innerHTML = html;
  }

  /* ================= map ================= */

  var map, markerLayer, markers = {}, tileLayer;

  var TILES = {
    light: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    dark: "https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png"
  };
  var TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' +
                  ' contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

  /* ---------- theme ---------- */

  function systemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark" : "light";
  }
  function effectiveTheme() {
    return document.documentElement.getAttribute("data-theme") || systemTheme();
  }

  function paintTiles() {
    if (!map) return;
    var url = TILES[effectiveTheme()] || TILES.light;
    if (tileLayer) {
      if (tileLayer._url === url) return;
      map.removeLayer(tileLayer);
    }
    tileLayer = L.tileLayer(url, { attribution: TILE_ATTR, subdomains: "abcd", maxZoom: 19 });
    tileLayer.addTo(map);
    tileLayer.bringToBack();
  }

  function syncThemeButton() {
    var btn = $("#themeBtn");
    if (!btn) return;
    var dark = effectiveTheme() === "dark";
    // label the ACTION, not the current state
    btn.querySelector(".ico").textContent = dark ? "☀" : "🌙";
    btn.querySelector(".lbl").textContent = dark ? "Light" : "Dark";
    btn.setAttribute("aria-pressed", String(dark));
    btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
  }

  function setTheme(t, remember) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
    if (remember) {
      try { t ? localStorage.setItem("theme", t) : localStorage.removeItem("theme"); } catch (e) {}
    }
    syncThemeButton();
    paintTiles();
  }

  function initMap() {
    map = L.map("map", { zoomControl: true, attributionControl: true, minZoom: 4 })
           .setView([53.2, -124.5], 5);
    paintTiles();
    markerLayer = L.layerGroup().addTo(map);
    renderMap(true);
    buildLegend();
  }

  function renderMap(fit) {
    if (!map) return;
    markerLayer.clearLayers();
    markers = {};

    var rows = filtered();
    var byComm = {};
    rows.forEach(function (j) { (byComm[j.community] = byComm[j.community] || []).push(j); });

    var pts = [];
    Object.keys(byComm).forEach(function (name) {
      var c = COMM[name];
      if (!c || typeof c.lat !== "number" || typeof c.lng !== "number") return;
      var jobs = byComm[name];
      var counts = {};
      jobs.forEach(function (j) { counts[j.healthAuthority] = (counts[j.healthAuthority] || 0) + 1; });
      var dom = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
      var total = jobs.reduce(function (n, j) { return n + (j.groupSize_ || 1); }, 0);
      var big = jobs.length > 3;

      var icon = L.divIcon({
        className: "",
        html: '<div class="pin' + (big ? " big" : "") + (state.selected && jobs.some(function (j) { return j.id === state.selected; }) ? " active" : "") +
              '" style="background:' + haColor(dom) + '"><span>' + jobs.length + "</span></div>",
        iconSize: big ? [38, 38] : [30, 30],
        iconAnchor: big ? [19, 34] : [15, 27]
      });
      var m = L.marker([c.lat, c.lng], { icon: icon, title: name }).addTo(markerLayer);
      pts.push([c.lat, c.lng]);
      markers[name] = m;

      var label = jobs.length === 1 ? "1 listing" : jobs.length + " listings";
      if (total !== jobs.length) label += " (" + total + " postings)";

      /* list the jobs right in the popup so a pin reaches a posting in one
         click — going via the sidebar list is a dead end on a phone, where
         the sidebar is hidden behind the List tab */
      var items = jobs.map(function (j) {
        return '<button class="pop-job" data-job="' + esc(j.id) + '">' +
          '<span class="pj-code">' + esc(j.code) +
          (j.groupSize_ > 1 ? " +" + (j.groupSize_ - 1) + " more" : "") + "</span>" +
          '<span class="pj-head">' + esc(j.headline || j.subspecialty) + "</span>" +
          "</button>";
      }).join("");

      m.bindPopup(
        '<div class="pop"><h4>' + esc(name) + "</h4><p>" + label +
        (popShort(c) ? " · pop. " + esc(popShort(c)) : "") + "</p>" +
        '<div class="pop-jobs">' + items + "</div>" +
        '<button class="pop-comm" data-comm="' + esc(name) + '">Community profile &amp; filter</button></div>',
        { closeButton: true, offset: [0, -22], maxWidth: 320, minWidth: 250 }
      );
      m.on("click", function () { m.openPopup(); });
    });

    if (fit && pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.16));
  }

  function buildLegend() {
    var present = {};
    LEADS.forEach(function (j) { present[j.healthAuthority] = true; });
    var el = $("#legend");
    var html = '<div class="lg-title">Health authority</div>';
    Object.keys(HA_COLOR).forEach(function (h) {
      if (!present[h]) return;
      html += '<div class="lg-row"><i class="dot" style="background:' + HA_COLOR[h] + '"></i>' + esc(h) + "</div>";
    });
    html += '<div class="lg-row" style="margin-top:6px;color:var(--ink-3)">Number = listings in that town</div>';
    el.innerHTML = html;
  }

  /* ================= gallery ================= */

  /* Urls come from the Wikimedia API already correctly sized. Neither build a
     /thumb/ path nor rescale one upward — both return HTTP 400. */
  function thumbUrl(u) { return u; }

  /* single hero photograph (Wikipedia lead image) */
  function heroHTML(c, name) {
    var im = c && c.images && c.images[0];
    if (!im) return "";
    var cred = [im.credit, im.license].filter(Boolean).join(" · ");
    return '<figure class="hero">' +
      // eager: the panel animates in from off-screen, and a lazy image inside a
      // transformed container may never enter the viewport intersection
      '<img loading="eager" decoding="async" src="' + esc(thumbUrl(im.url)) + '" alt="' + esc(name) + '"' +
      ' onerror="this.closest(\'figure\').style.display=\'none\'">' +
      '<figcaption>' + esc(name) + (cred ? '<span class="credit">' + esc(cred) + "</span>" : "") +
      "</figcaption></figure>";
  }

  /* ================= climate chart ================= */

  var MON = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  function climateSVG(c) {
    var t = c.monthlyTempC || [], p = c.monthlyPrecipMm || [], s = c.monthlySunHours || [];
    if (t.length !== 12 && p.length !== 12) return "";
    var W = 560, H = 210, padL = 34, padR = 36, padB = 26, padT = 12;
    var iw = W - padL - padR, ih = H - padT - padB;
    var pmax = p.length === 12 ? Math.max.apply(null, p) : 0;
    var pScale = pmax > 0 ? ih / (pmax * 1.15) : 0;
    var tmin = t.length === 12 ? Math.min.apply(null, t) : 0;
    var tmax = t.length === 12 ? Math.max.apply(null, t) : 0;
    var lo = Math.min(0, Math.floor(tmin / 5) * 5), hi = Math.ceil(tmax / 5) * 5 || 5;
    var ty = function (v) { return padT + ih - ((v - lo) / (hi - lo)) * ih; };
    var bw = iw / 12 * 0.62;
    var out = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Monthly climate">';

    for (var g = 0; g <= 4; g++) {
      var yy = padT + (ih / 4) * g;
      out += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy +
             '" stroke="currentColor" stroke-opacity=".1"/>';
    }
    if (p.length === 12) {
      p.forEach(function (v, i) {
        var x = padL + (iw / 12) * (i + 0.5) - bw / 2;
        var h = Math.max(0, v * pScale);
        out += '<rect x="' + x.toFixed(1) + '" y="' + (padT + ih - h).toFixed(1) + '" width="' + bw.toFixed(1) +
               '" height="' + h.toFixed(1) + '" rx="2" fill="#60a5fa" fill-opacity=".55"><title>' +
               MON[i] + ": " + v + " mm</title></rect>";
      });
    }
    if (t.length === 12) {
      var d = t.map(function (v, i) { return (i ? "L" : "M") + (padL + (iw / 12) * (i + 0.5)).toFixed(1) + " " + ty(v).toFixed(1); }).join(" ");
      out += '<path d="' + d + '" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
      t.forEach(function (v, i) {
        out += '<circle cx="' + (padL + (iw / 12) * (i + 0.5)).toFixed(1) + '" cy="' + ty(v).toFixed(1) +
               '" r="2.6" fill="#ef4444"><title>' + MON[i] + ": " + v + "°C</title></circle>";
      });
      out += '<text x="4" y="' + (ty(hi) + 4) + '" font-size="9" fill="currentColor" fill-opacity=".55">' + hi + "°</text>";
      out += '<text x="4" y="' + (ty(lo) + 4) + '" font-size="9" fill="currentColor" fill-opacity=".55">' + lo + "°</text>";
    }
    if (s.length === 12) {
      var smax = Math.max.apply(null, s) || 1;
      var sd = s.map(function (v, i) {
        return (i ? "L" : "M") + (padL + (iw / 12) * (i + 0.5)).toFixed(1) + " " + (padT + ih - (v / smax) * ih * 0.92).toFixed(1);
      }).join(" ");
      out += '<path d="' + sd + '" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4 3" stroke-linejoin="round"/>';
    }
    if (pmax > 0) {
      out += '<text x="' + (W - padR + 5) + '" y="' + (padT + 8) + '" font-size="9" fill="currentColor" fill-opacity=".55">' + Math.round(pmax) + "mm</text>";
    }
    MON.forEach(function (m, i) {
      out += '<text x="' + (padL + (iw / 12) * (i + 0.5)).toFixed(1) + '" y="' + (H - 8) +
             '" font-size="9.5" text-anchor="middle" fill="currentColor" fill-opacity=".6">' + m + "</text>";
    });
    out += "</svg>";

    var leg = '<div class="cl-legend">';
    if (t.length === 12) leg += '<span><i style="background:#ef4444"></i>Mean temp (°C)</span>';
    if (p.length === 12) leg += '<span><i style="background:#60a5fa"></i>Precipitation (mm)</span>';
    if (s.length === 12) leg += '<span><i style="background:#f59e0b"></i>Sunshine (hrs)</span>';
    leg += "</div>";
    return '<div class="climate">' + out + leg + "</div>";
  }

  /* ================= detail panel ================= */

  var current = { job: null, comm: null, tab: "position" };

  function factRow(label, val) {
    var missing = NS(val);
    return '<div class="fact"><dt>' + esc(label) + '</dt><dd' + (missing ? ' class="muted"' : "") + ">" +
           esc(missing ? "Not stated" : val) + "</dd></div>";
  }

  function sec(title, body) {
    if (!body) return "";
    return '<section class="sec"><h3>' + esc(title) + "</h3>" + body + "</section>";
  }

  function bullets(arr, cls) {
    if (!arr || !arr.length) return "";
    return '<ul class="bullets ' + (cls || "") + '">' + arr.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul>";
  }

  function tabPosition(j) {
    var h = "";
    if (j.headline) h += '<p class="lede">' + esc(j.summary || j.headline) + "</p>";

    if (j.flags && j.flags.length) {
      h += j.flags.map(function (f) { return '<div class="callout warn">⚠ ' + esc(f) + "</div>"; }).join("");
    }
    if (j.groupSize_ > 1) {
      h += '<div class="callout info">This identical posting appears ' + j.groupSize_ +
           " times on the job board under different reference codes." +
           '<div class="dup-codes">' + j.groupCodes.map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</div></div>";
    }

    h += sec("The work", '<div class="facts">' +
      factRow("Call", j.call) + factRow("Call split", j.callSplit) + factRow("ICU / critical care", j.icu) +
      factRow("Practice type", j.practiceType) + factRow("Teaching", j.teaching) + factRow("Group size", j.groupSize) +
      factRow("FTE", j.fte) + factRow("Hours of work", j.hoursOfWork) + factRow("Start date", j.startDate) +
      factRow("Special interest", j.specialInterest) + "</div>");

    h += sec("Position details", '<div class="facts">' +
      factRow("Site", j.site) + factRow("Site type", j.siteType) + factRow("Type", j.positionType) +
      factRow("Status", j.status) + factRow("Health authority", j.healthAuthority) + factRow("Subspecialty", j.subspecialty) +
      "</div>" + (j.postingComments ? '<div class="callout info" style="margin-top:9px">' + esc(j.postingComments) + "</div>" : ""));

    var incent = "";
    if (j.incentives && Object.keys(j.incentives).length) {
      incent = Object.keys(j.incentives).map(function (k) {
        var v = j.incentives[k];
        return v ? "<li><strong>" + esc(k) + ":</strong> " + esc(v) + "</li>" : "<li>" + esc(k) + "</li>";
      }).join("");
      incent = '<ul class="bullets" style="margin-top:9px">' + incent + "</ul>";
    }
    h += sec("Compensation", '<div class="facts">' +
      factRow("Type", j.compensationType) + factRow("Estimated remuneration", j.remuneration) +
      factRow("Overhead", j.overhead) + factRow("Billing split", j.billingSplit) + factRow("Vacation", j.vacation) +
      "</div>" + incent);

    if (j.highlights && j.highlights.length) h += sec("Highlights", bullets(j.highlights, "pro"));
    if (j.requisites) h += sec("Requisites", '<div class="prose">' + esc(j.requisites) + "</div>");
    if (j.description) {
      h += sec("Full posting text",
        '<details class="raw" open><summary>The complete posting, as published</summary><div class="prose">' +
        esc(j.description) + "</div></details>");
    }
    h += '<a class="apply" href="' + esc(j.url) + '" target="_blank" rel="noopener">Open on Health Match BC ↗</a>';
    return h;
  }

  function tabCommunity(c, name) {
    if (!c) return '<div class="empty">No community profile available for ' + esc(name) + ".</div>";
    var h = heroHTML(c, name);
    if (c.knownFor) h += '<p class="lede">' + esc(c.knownFor) + "</p>";
    if (c.vibe) h += '<div class="prose" style="margin-bottom:16px">' + esc(c.vibe) + "</div>";

    h += sec("At a glance", '<div class="facts">' +
      factRow("Population", c.population) + factRow("Region", c.region) +
      factRow("Health authority", c.healthAuthority) + factRow("Nearest tertiary centre", c.nearestTertiary) +
      factRow("To Vancouver", c.distanceToVancouver) + factRow("Nearest major city", c.nearestMajorCity) +
      factRow("Airport", c.airport) + "</div>");

    h += sec("Cost of living & housing", '<div class="facts">' +
      factRow("Detached home", c.detachedHomePrice) + factRow("Rent (2-bed)", c.rent) +
      factRow("Cost of living", c.costOfLiving) + factRow("Commute", c.commute) + "</div>");

    h += sec("Schools", '<div class="facts">' +
      factRow("Public schools", c.schoolQuality) + factRow("Private schools", c.privateSchools) +
      factRow("Catholic schools", c.catholicSchools) + "</div>");

    h += sec("Safety", '<div class="prose">' + esc(c.safety || "Unknown") + "</div>");

    if (c.clinicFeasibility) {
      h += sec("Starting an outpatient IM clinic",
        (c.clinicFeasibilityRating ? '<div style="margin-bottom:8px"><span class="rating ' +
          esc(c.clinicFeasibilityRating) + '">' + esc(c.clinicFeasibilityRating) + "</span></div>" : "") +
        '<div class="prose">' + esc(c.clinicFeasibility) + "</div>");
    }

    if ((c.familyPros || []).length || (c.familyCons || []).length) {
      h += sec("For a family",
        (c.familyPros && c.familyPros.length ? "<p style='margin:0 0 5px;font-weight:600;font-size:12.5px'>Works well</p>" + bullets(c.familyPros, "pro") : "") +
        (c.familyCons && c.familyCons.length ? "<p style='margin:13px 0 5px;font-weight:600;font-size:12.5px'>Harder</p>" + bullets(c.familyCons, "con") : ""));
    }
    if ((c.reasonsToMove || []).length || (c.reasonsNotToMove || []).length) {
      h += sec("The case for and against",
        (c.reasonsToMove && c.reasonsToMove.length ? "<p style='margin:0 0 5px;font-weight:600;font-size:12.5px'>Reasons to go</p>" + bullets(c.reasonsToMove, "pro") : "") +
        (c.reasonsNotToMove && c.reasonsNotToMove.length ? "<p style='margin:13px 0 5px;font-weight:600;font-size:12.5px'>Reasons to think twice</p>" + bullets(c.reasonsNotToMove, "con") : ""));
    }
    return h;
  }

  /* every listing in this community, so opening a community profile is not a
     dead end — the sidebar list is hidden behind the List tab on a phone */
  function tabPositions(name) {
    var rows = LEADS.filter(function (x) { return x.community === name; });
    if (!rows.length) return '<div class="empty">No listings in ' + esc(name) + ".</div>";
    var html = rows.map(function (j) {
      return '<article class="card' + (current.job && current.job.id === j.id ? " active" : "") +
        '" data-job="' + esc(j.id) + '" style="--ha:' + haColor(j.healthAuthority) + '" tabindex="0">' +
        '<div class="card-top"><span class="card-code">' + esc(j.code) + "</span>" +
        '<span class="tag ha">' + esc(j.healthAuthority.replace(" Health", "").replace(" Care", "")) +
        "</span></div><h3>" + esc(j.headline || j.subspecialty) + "</h3>" +
        (j.site ? '<div class="where">' + esc(j.site) + "</div>" : "") +
        '<div class="meta">' + jobTags(j) + "</div></article>";
    }).join("");
    return sec(rows.length === 1 ? "1 listing in " + name
                                 : rows.length + " listings in " + name, html);
  }

  function tabClimate(c) {
    if (!c) return "";
    var chart = climateSVG(c);
    var h = "";
    if (c.climateSummary) h += '<p class="lede">' + esc(c.climateSummary) + "</p>";
    if (chart) h += sec("Monthly normals", chart +
      (c.climateStation ? '<div class="note">Station: ' + esc(c.climateStation) + "</div>" : ""));
    else h += '<div class="callout info">Monthly climate normals were not available for this community.</div>';
    return h;
  }

  function tabSources(c, j) {
    var h = "";
    h += sec("This posting", '<ul class="src-list"><li>Health Match BC — <a href="' + esc(j ? j.url : "#") +
      '" target="_blank" rel="noopener">' + esc(j ? j.code : "") + "</a></li></ul>");
    if (c && c.sources && c.sources.length) {
      h += sec("Community data", '<ul class="src-list">' + c.sources.map(function (s) {
        var m = String(s).match(/(https?:\/\/\S+)/);
        return "<li>" + (m ? esc(s.replace(m[1], "")) + '<a href="' + esc(m[1]) + '" target="_blank" rel="noopener">' + esc(m[1]) + "</a>" : esc(s)) + "</li>";
      }).join("") + "</ul>");
    }
    h += '<div class="note">Community figures were compiled from public sources and carry the vintage shown. Verify anything decision-critical before acting on it — prices and rankings move.</div>';
    return h;
  }

  function renderDetail() {
    var j = current.job, name = current.comm, c = COMM[name];
    var nHere = LEADS.filter(function (x) { return x.community === name; }).length;
    var tabs = [];
    if (j) tabs.push(["position", "Position"]);
    if (!j || nHere > 1) tabs.push(["positions", nHere > 1 ? "Positions (" + nHere + ")" : "Positions"]);
    tabs.push(["community", "Community"], ["climate", "Climate"], ["sources", "Sources"]);

    // the tab set changes with context; never leave a stale one selected
    if (!tabs.some(function (t) { return t[0] === current.tab; })) current.tab = tabs[0][0];

    $("#dTabs").innerHTML = tabs.map(function (t) {
      return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (current.tab === t[0]) + '">' + t[1] + "</button>";
    }).join("");

    $("#dWhere").textContent = j ? (j.code + " · " + j.healthAuthority) : (c && c.region ? c.region : "Community profile");
    $("#dTitle").textContent = j ? (j.headline || j.subspecialty) : name;
    $("#dTags").innerHTML = j ? jobTags(j)
      : ((popShort(c) ? '<span class="tag">pop. ' + esc(popShort(c)) + "</span>" : "") +
         '<span class="tag">' + (LEADS.filter(function (x) { return x.community === name; }).length) + " listings</span>");

    var body;
    if (current.tab === "position" && j) body = tabPosition(j);
    else if (current.tab === "positions") body = tabPositions(name);
    else if (current.tab === "climate") body = tabClimate(c);
    else if (current.tab === "sources") body = tabSources(c, j);
    else body = tabCommunity(c, name);

    $("#dBody").innerHTML = body;
    $("#dBody").scrollTop = 0;
  }

  function openDetail(job, commName, tab) {
    current.job = job || null;
    current.comm = commName || (job && job.community);
    current.tab = tab || (job ? "position" : "community");
    state.selected = job ? job.id : null;
    renderDetail();
    $("#detail").classList.add("open");
    $("#detail").setAttribute("aria-hidden", "false");
    $("#scrim").classList.add("on");
    renderList();
    renderMap(false);
  }

  function closeDetail() {
    $("#detail").classList.remove("open");
    $("#detail").setAttribute("aria-hidden", "true");
    $("#scrim").classList.remove("on");
    state.selected = null;
    renderList();
    renderMap(false);
  }

  /* ================= compare table ================= */

  var CMP_COLS = [
    ["community", "Community", function (j, c) { return j.community; }, "txt"],
    ["listings", "Listings", function (j, c) { return LEADS.filter(function (x) { return x.community === j.community; }).length; }, "num"],
    ["pop", "Population", function (j, c) { return c ? c.populationNum : 0; }, "num"],
    ["home", "Detached home", function (j, c) { return c ? c.detachedHomePriceNum : 0; }, "num"],
    ["ha", "Authority", function (j, c) { return j.healthAuthority; }, "txt"],
    ["site", "Setting", function (j, c) { return j.siteType; }, "txt"],
    ["practice", "Practice", function (j, c) { return j.practiceType; }, "txt"],
    ["call", "Call", function (j, c) { return NS(j.callSplit) ? (NS(j.call) ? "—" : j.call) : j.callSplit; }, "txt"],
    ["icu", "ICU", function (j, c) { return NS(j.icu) ? "—" : j.icu; }, "txt"],
    ["tert", "Nearest tertiary", function (j, c) { return c ? c.nearestTertiary : ""; }, "txt"],
    ["van", "To Vancouver", function (j, c) { return c ? c.distanceToVancouver : ""; }, "txt"],
    ["clinic", "IM clinic viability", function (j, c) { return c ? c.clinicFeasibilityRating : ""; }, "txt"],
    ["code", "Code", function (j, c) { return j.code; }, "txt"]
  ];
  var cmpSort = { key: "community", dir: 1 };

  function money(n) { return n ? "$" + (n / 1000).toFixed(0) + "k" : "—"; }
  function num(n) { return n ? n.toLocaleString("en-CA") : "—"; }

  function renderCompare() {
    var rows = filtered().map(function (j) { return { j: j, c: COMM[j.community] }; });
    var col = CMP_COLS.filter(function (c) { return c[0] === cmpSort.key; })[0] || CMP_COLS[0];
    rows.sort(function (a, b) {
      var va = col[2](a.j, a.c), vb = col[2](b.j, b.c);
      if (col[3] === "num") return ((va || 0) - (vb || 0)) * cmpSort.dir;
      return String(va || "").localeCompare(String(vb || "")) * cmpSort.dir;
    });
    var head = "<thead><tr>" + CMP_COLS.map(function (c) {
      return "<th data-k='" + c[0] + "'>" + esc(c[1]) +
        (cmpSort.key === c[0] ? ' <span class="sort-ind">' + (cmpSort.dir > 0 ? "▲" : "▼") + "</span>" : "") + "</th>";
    }).join("") + "</tr></thead>";
    var body = "<tbody>" + rows.map(function (r) {
      var tds = CMP_COLS.map(function (c, i) {
        var v = c[2](r.j, r.c);
        if (c[0] === "pop") v = num(v);
        else if (c[0] === "home") v = money(v);
        else if (c[3] === "txt" && (v === "" || v == null)) v = "—";
        var cls = c[3] === "num" ? ' class="num"' : "";
        if (i === 0) return "<th data-id='" + r.j.id + "'>" + esc(v) + "</th>";
        return "<td" + cls + ">" + esc(String(v).length > 46 ? String(v).slice(0, 45) + "…" : v) + "</td>";
      }).join("");
      return "<tr data-id='" + r.j.id + "'>" + tds + "</tr>";
    }).join("") + "</tbody>";
    $("#compareWrap").innerHTML = "<table class='cmp'>" + head + body + "</table>";
  }

  function setView(v) {
    state.view = v;
    $("#vwMap").setAttribute("aria-pressed", String(v === "map"));
    $("#vwCompare").setAttribute("aria-pressed", String(v === "compare"));
    $("#mapwrap").style.display = v === "map" ? "" : "none";
    $("#compareWrap").style.display = v === "compare" ? "" : "none";
    if (v === "compare") renderCompare();
    else if (map) setTimeout(function () { map.invalidateSize(); }, 30);
  }

  /* ================= wiring ================= */

  function fillSelects() {
    var has = {}, comms = {}, prac = {};
    LEADS.forEach(function (j) {
      has[j.healthAuthority] = true;
      comms[j.community] = (comms[j.community] || 0) + 1;
      if (j.practiceType) prac[j.practiceType] = true;
    });
    $("#fHA").innerHTML = '<option value="">All health authorities</option>' +
      Object.keys(has).sort().map(function (h) { return '<option value="' + esc(h) + '">' + esc(h) + "</option>"; }).join("");
    $("#fComm").innerHTML = '<option value="">All communities</option>' +
      Object.keys(comms).sort().map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + " (" + comms[c] + ")</option>"; }).join("");
    $("#fPractice").innerHTML = '<option value="">Any practice type</option>' +
      Object.keys(prac).sort().map(function (p) { return '<option value="' + esc(p) + '">' + esc(p) + "</option>"; }).join("");
  }

  function refresh() {
    renderList();
    if (state.view === "map") renderMap(false); else renderCompare();
  }

  function wire() {
    $("#q").addEventListener("input", function (e) { state.q = e.target.value.trim(); refresh(); });
    $("#fHA").addEventListener("change", function (e) { state.ha = e.target.value; refresh(); });
    $("#fComm").addEventListener("change", function (e) {
      state.comm = e.target.value; refresh();
      if (state.comm && COMM[state.comm] && map) map.flyTo([COMM[state.comm].lat, COMM[state.comm].lng], 9, { duration: .7 });
      if (!state.comm && map) renderMap(true);
    });
    $("#fPractice").addEventListener("change", function (e) { state.practice = e.target.value; refresh(); });
    $("#fSort").addEventListener("change", function (e) { state.sort = e.target.value; refresh(); });

    $("#chips").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      var k = b.dataset.f, on = b.getAttribute("aria-pressed") === "true";
      b.setAttribute("aria-pressed", String(!on));
      state.chips[k] = !on;
      if (k === "hospital" && !on) { state.chips.clinic = false; var o = $('.chip[data-f="clinic"]'); if (o) o.setAttribute("aria-pressed", "false"); }
      if (k === "clinic" && !on) { state.chips.hospital = false; var o2 = $('.chip[data-f="hospital"]'); if (o2) o2.setAttribute("aria-pressed", "false"); }
      refresh();
    });

    $("#reset").addEventListener("click", function () {
      state.q = ""; state.ha = ""; state.comm = ""; state.practice = ""; state.chips = {};
      $("#q").value = ""; $("#fHA").value = ""; $("#fComm").value = ""; $("#fPractice").value = "";
      Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) { c.setAttribute("aria-pressed", "false"); });
      refresh(); if (map) renderMap(true);
    });

    $("#list").addEventListener("click", function (e) {
      var card = e.target.closest(".card"); if (!card) return;
      var j = JOBS.filter(function (x) { return x.id === card.dataset.id; })[0];
      if (j) openDetail(j);
    });
    $("#list").addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var card = e.target.closest(".card"); if (!card) return;
      var j = JOBS.filter(function (x) { return x.id === card.dataset.id; })[0];
      if (j) openDetail(j);
    });

    document.addEventListener("click", function (e) {
      /* checked first: the popup's own community button also carries data-comm */
      var jb = e.target.closest("[data-job]");
      if (jb) {
        var pj = JOBS.filter(function (x) { return x.id === jb.dataset.job; })[0];
        if (pj) { openDetail(pj); if (map) map.closePopup(); }
        return;
      }
      var b = e.target.closest("[data-comm]");
      if (b) {
        var name = b.dataset.comm;
        state.comm = name; $("#fComm").value = name;
        refresh(); openDetail(null, name, "community");
        if (map) map.closePopup();
        return;
      }
      var th = e.target.closest("table.cmp thead th");
      if (th) {
        var k = th.dataset.k;
        if (cmpSort.key === k) cmpSort.dir *= -1; else { cmpSort.key = k; cmpSort.dir = 1; }
        renderCompare(); return;
      }
      var tr = e.target.closest("table.cmp tbody tr");
      if (tr) {
        var jj = JOBS.filter(function (x) { return x.id === tr.dataset.id; })[0];
        if (jj) openDetail(jj);
      }
    });

    $("#dTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tab]"); if (!b) return;
      current.tab = b.dataset.tab; renderDetail();
    });
    $("#dClose").addEventListener("click", closeDetail);
    $("#scrim").addEventListener("click", closeDetail);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDetail(); });

    $("#themeBtn").addEventListener("click", function () {
      setTheme(effectiveTheme() === "dark" ? "light" : "dark", true);
    });
    // with no explicit choice stored, keep following the OS if it changes
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onSys = function () {
        var saved = null;
        try { saved = localStorage.getItem("theme"); } catch (e) {}
        if (!saved) setTheme(null, false);
      };
      if (mq.addEventListener) mq.addEventListener("change", onSys);
      else if (mq.addListener) mq.addListener(onSys);
    }

    $("#vwMap").addEventListener("click", function () { setView("map"); });
    $("#vwCompare").addEventListener("click", function () { setView("compare"); });
    /* phone header has room for one control, so List/Map/Table share a group */
    function mobileView(which) {
      document.body.dataset.mobile = which === "list" ? "list" : "map";
      ["mbList", "mbMap", "mbCompare"].forEach(function (id) {
        $("#" + id).setAttribute("aria-pressed", String(id === "mb" +
          which.charAt(0).toUpperCase() + which.slice(1)));
      });
      setView(which === "compare" ? "compare" : "map");
      if (which === "map" && map) setTimeout(function () { map.invalidateSize(); }, 30);
    }
    $("#mbList").addEventListener("click", function () { mobileView("list"); });
    $("#mbMap").addEventListener("click", function () { mobileView("map"); });
    $("#mbCompare").addEventListener("click", function () { mobileView("compare"); });
  }

  fillSelects();
  wire();
  syncThemeButton();
  renderList();
  initMap();
  if (META.subtitle) { var s = document.querySelector(".brand .sub"); if (s) s.textContent = META.subtitle; }
})();
