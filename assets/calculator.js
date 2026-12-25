/* AICostLab — AI subscription vs API cost calculator.
   All arithmetic is local; nothing leaves the browser. */
(function () {
  'use strict';

  // Per-million-token list rates, USD, checked 15 Dec 2026.
  var RATES = {
    budget:   { in: 0.10, out: 0.50, name: 'Budget' },
    balanced: { in: 2.00, out: 10.00, name: 'Balanced' },
    frontier: { in: 8.00, out: 40.00, name: 'Frontier' }
  };

  // Workload units: tokens per unit and units per month.
  var UNITS = {
    q: { inTok: 1000,  outTok: 700, perMonth: 365 / 12 },   // one short question
    h: { inTok: 30000, outTok: 5000, perMonth: 365 / 84 },  // one long session (weekly input)
    f: { inTok: 8000,  outTok: 700, perMonth: 365 / 12 }    // one uploaded file
  };

  function $(id) { return document.getElementById(id); }
  function money(v, decimals) {
    if (!isFinite(v)) v = 0;
    var d = (decimals === undefined) ? (v < 10 ? 2 : 0) : decimals;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function num(v) { return Math.round(v).toLocaleString('en-US'); }

  var els = {
    q: $('q'), h: $('h'), f: $('f'), tier: $('tier'), custom: $('custom'),
    qVal: $('q-val'), hVal: $('h-val'), fVal: $('f-val'),
    subMonth: $('sub-month'), subYear: $('sub-year'),
    apiMonth: $('api-month'), apiYear: $('api-year'),
    diffYear: $('diff-year'), diffLabel: $('diff-label'), diffHint: $('diff-hint'),
    verdict: $('verdict'),
    barSub: $('bar-sub'), barApi: $('bar-api'),
    breakEven: $('breakeven-line'),
    bdQTok: $('bd-q-tok'), bdQCost: $('bd-q-cost'),
    bdHTok: $('bd-h-tok'), bdHCost: $('bd-h-cost'),
    bdFTok: $('bd-f-tok'), bdFCost: $('bd-f-cost'),
    bdTTok: $('bd-t-tok'), bdTCost: $('bd-t-cost'),
    recs: $('recs'), copyBtn: $('copy-btn'), shareBtn: $('share-btn'), copyNote: $('copy-note')
  };
  if (!els.q || !els.recs) return;

  var state = {};
  var DEFAULTS = { q: 25, h: 5, f: 3, tier: 'balanced' };

  function picked() {
    return Array.prototype.slice.call(document.querySelectorAll('input[name="sub"]:checked')).map(function (el) {
      return { name: el.value, price: parseFloat(el.dataset.price), group: el.dataset.group };
    });
  }

  function costOf(tokensIn, tokensOut, rate) {
    return (tokensIn / 1e6) * rate.in + (tokensOut / 1e6) * rate.out;
  }

  function compute() {
    var rate = RATES[els.tier.value] || RATES.balanced;
    var q = +els.q.value, h = +els.h.value, f = +els.f.value;
    var custom = Math.max(0, parseFloat(els.custom.value) || 0);
    var subs = picked();
    var customOnly = custom > 0 ? [{ name: 'Other tools', price: custom, group: 'other' }] : [];
    var allSubs = subs.concat(customOnly);

    var subMonthly = allSubs.reduce(function (s, x) { return s + x.price; }, 0);

    var qIn = q * UNITS.q.perMonth * UNITS.q.inTok, qOut = q * UNITS.q.perMonth * UNITS.q.outTok;
    var hIn = h * UNITS.h.perMonth * UNITS.h.inTok, hOut = h * UNITS.h.perMonth * UNITS.h.outTok;
    var fIn = f * UNITS.f.perMonth * UNITS.f.inTok, fOut = f * UNITS.f.perMonth * UNITS.f.outTok;

    var cQ = costOf(qIn, qOut, rate);
    var cH = costOf(hIn, hOut, rate);
    var cF = costOf(fIn, fOut, rate);
    var apiMonthly = cQ + cH + cF;

    var perSession = costOf(UNITS.h.inTok, UNITS.h.outTok, rate);
    var fixed = cQ + cF;

    state = {
      rate: rate, q: q, h: h, f: f, custom: custom, subs: allSubs,
      subMonthly: subMonthly, subAnnual: subMonthly * 12,
      apiMonthly: apiMonthly, apiAnnual: apiMonthly * 12,
      cQ: cQ, cH: cH, cF: cF, perSession: perSession, fixed: fixed,
      tokens: { q: qIn + qOut, h: hIn + hOut, f: fIn + fOut }
    };
    return state;
  }

  function render() {
    var s = compute();
    var diff = s.subAnnual - s.apiAnnual;

    els.qVal.textContent = s.q;
    els.hVal.textContent = s.h;
    els.fVal.textContent = s.f;

    els.subMonth.textContent = money(s.subMonthly);
    els.subYear.textContent = money(s.subAnnual, 0) + ' per year';
    els.apiMonth.textContent = money(s.apiMonthly);
    els.apiYear.textContent = money(s.apiAnnual, 0) + ' per year';

    // Difference
    if (s.subMonthly === 0) {
      els.diffLabel.textContent = 'Difference per year';
      els.diffYear.textContent = '—';
      els.diffHint.textContent = 'Tick the plans you pay for.';
    } else if (diff >= 0) {
      els.diffLabel.textContent = 'API route saves you, per year';
      els.diffYear.textContent = money(diff, 0);
      els.diffHint.textContent = 'Subscription spend minus the estimated API cost.';
    } else {
      els.diffLabel.textContent = 'Subscriptions save you, per year';
      els.diffYear.textContent = money(-diff, 0);
      els.diffHint.textContent = 'Your flat fees are cheaper than the meter at this volume.';
    }

    // Verdict
    els.verdict.className = 'verdict';
    if (s.subMonthly === 0) {
      els.verdict.classList.add('warn');
      els.verdict.textContent = 'Tick a plan to see your yearly spend.';
    } else if (s.apiMonthly <= 0) {
      els.verdict.classList.add('warn');
      els.verdict.textContent = 'No usage entered — at zero usage every subscription is pure cost.';
    } else if (diff > s.subAnnual * 0.2) {
      els.verdict.classList.add('good');
      els.verdict.textContent = 'At this volume the API route is clearly cheaper: about ' + money(diff, 0) + ' a year less.';
    } else if (diff > -s.subAnnual * 0.2) {
      els.verdict.classList.add('warn');
      els.verdict.textContent = 'Roughly a wash — the two routes land within 20% of each other.';
    } else {
      els.verdict.classList.add('bad');
      els.verdict.textContent = 'Your subscriptions are the cheaper option at this volume, by about ' + money(-diff, 0) + ' a year.';
    }

    // Bars
    var max = Math.max(s.subMonthly, s.apiMonthly, 1);
    els.barSub.style.width = Math.max(2, (s.subMonthly / max) * 100) + '%';
    els.barApi.style.width = Math.max(2, (s.apiMonthly / max) * 100) + '%';

    // Breakdown table
    els.bdQTok.textContent = num(s.tokens.q);
    els.bdQCost.textContent = money(s.cQ, 2);
    els.bdHTok.textContent = num(s.tokens.h);
    els.bdHCost.textContent = money(s.cH, 2);
    els.bdFTok.textContent = num(s.tokens.f);
    els.bdFCost.textContent = money(s.cF, 2);
    els.bdTTok.textContent = num(s.tokens.q + s.tokens.h + s.tokens.f);
    els.bdTCost.textContent = money(s.apiMonthly, 2);

    // Break-even
    els.breakEven.textContent = breakEvenText(s);

    // Recommendations
    els.recs.innerHTML = recs(s);

    syncUrl();
  }

  function breakEvenText(s) {
    if (s.subMonthly === 0) return 'Break-even appears here once you select a plan and some usage.';
    if (s.perSession <= 0) return 'Break-even needs a usage estimate — move the sliders.';
    var star = (s.subMonthly - s.fixed) / s.perSession;   // long sessions per month
    if (star <= 0) {
      return 'Even with zero long sessions, the API estimate (' + money(s.fixed, 2) + '/mo for your questions and uploads) already costs more than your subscriptions. Flat fees win at any volume here.';
    }
    var perWeek = star / (365 / 84);
    var yours = s.h;
    var cmp = yours < perWeek
      ? 'You are below it, so the meter is cheaper at your volume.'
      : 'You are above it, so your flat fee is doing its job.';
    return 'Break-even: about ' + Math.round(star) + ' long sessions a month (≈' + Math.round(perWeek) + ' a week). ' + cmp;
  }

  function recs(s) {
    var out = [];
    var subs = s.subs;
    if (!subs.length) {
      return '<li>Nothing selected yet. Start with the plan you opened most recently.</li>';
    }

    var chat = subs.filter(function (x) { return x.group === 'chat'; });
    var code = subs.filter(function (x) { return x.group === 'code'; });
    var search = subs.filter(function (x) { return x.group === 'search'; });

    if (chat.length >= 2) {
      var priciest = chat.slice().sort(function (a, b) { return b.price - a.price; })[0];
      out.push('You pay for ' + chat.length + ' general assistants (' + chat.map(function (x) { return x.name; }).join(', ') +
        '). Most people open one of them on a normal day. Dropping <strong>' + priciest.name +
        '</strong> alone would return ' + money(priciest.price * 12, 0) + ' a year.');
    }

    var cursor = subs.filter(function (x) { return /Cursor/.test(x.name); })[0];
    var copilot = subs.filter(function (x) { return /Copilot/.test(x.name); })[0];
    if (cursor && copilot) {
      out.push('Cursor Premium ($30) and Copilot Pro ($10) overlap on code completion. If you mostly want inline suggestions and chat in the editor, Copilot Pro covers it for ' +
        money((cursor.price - copilot.price) * 12, 0) + ' a year less.');
    }

    var big = subs.filter(function (x) { return x.price >= 100; });
    if (big.length && s.h < 8) {
      out.push('A $100 tier is built for near-daily long sessions; you estimated ' + s.h +
        ' a week. The $20 tier of the same vendor usually covers that volume, and downgrading is reversible — ' +
        money((big[0].price - 20) * 12, 0) + ' a year stays in your pocket if it holds.');
    }

    if (s.q <= 30 && s.h <= 4 && s.f <= 3) {
      out.push('Your workload fits inside free tiers: ChatGPT Free allows 3 uploads a day, Claude Free takes 500 MB files and 1,000-page PDFs, and Gemini Free accepts 10 files per prompt. ' +
        '<a href="free-ai-limits.html">Check the limits sheet</a> before renewing anything.');
    }

    var claudePro = subs.filter(function (x) { return x.name === 'Claude Pro'; })[0];
    if (claudePro) {
      out.push('Claude Pro is $17/month on annual billing ($200 up front) instead of $20 — ' + money(36, 0) +
        ' a year, if you are sure you will keep it twelve months.');
    }
    var pplx = subs.filter(function (x) { return /Perplexity/.test(x.name); })[0];
    if (pplx && pplx.price === 20) {
      out.push('Perplexity Pro is $200 billed yearly instead of $240 monthly — ' + money(40, 0) + ' a year, same trade-off.');
    }

    if (search.length && chat.length) {
      out.push('Search plans and chat plans overlap: most assistants now search the web inside a normal chat. Keep Perplexity only if you actually use its citations and research reports.');
    }

    if (s.subMonthly > 0 && s.apiMonthly > 0) {
      out.push('The API figure (' + money(s.apiMonthly, 2) + '/month) prices tokens only. It excludes an interface, file parsing, image generation, voice and support — so a saving of a few dollars a month is not worth switching for.');
    }

    out = out.slice(0, 4);
    return out.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  // --- Shareable URL state -------------------------------------------------
  // Inputs are mirrored into the address bar (?sub=&q=&h=&f=&tier=) with
  // replaceState, so a copied link restores the same calculation without
  // touching the fixed canonical tag that search engines index.
  function buildShareUrl() {
    var parts = [];
    var subs = picked().map(function (x) { return x.name; });
    var q = +els.q.value, h = +els.h.value, f = +els.f.value;
    var tier = els.tier.value;
    var custom = Math.max(0, parseFloat(els.custom.value) || 0);
    var changed = subs.length || q !== DEFAULTS.q || h !== DEFAULTS.h || f !== DEFAULTS.f || tier !== DEFAULTS.tier || custom > 0;
    if (changed) {
      if (subs.length) parts.push('sub=' + subs.map(encodeURIComponent).join(','));
      parts.push('q=' + q, 'h=' + h, 'f=' + f, 'tier=' + encodeURIComponent(tier));
      if (custom > 0) parts.push('custom=' + custom);
    }
    var base = location.href.split(/[?#]/)[0];
    return base + (parts.length ? '?' + parts.join('&') : '');
  }

  function syncUrl() {
    try {
      var url = buildShareUrl() + location.hash;
      if (location.href !== url) history.replaceState(null, '', url);
    } catch (e) {}
  }

  function restoreFromUrl() {
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { return; }
    if (!params.toString()) return;

    var subParam = params.get('sub');
    if (subParam) {
      var wanted = subParam.split(',');
      Array.prototype.forEach.call(document.querySelectorAll('input[name="sub"]'), function (el) {
        if (wanted.indexOf(el.value) !== -1) el.checked = true;
      });
    }

    function setField(el, key) {
      if (!el) return;
      var raw = params.get(key);
      if (raw === null || raw === '') return;
      var v = parseFloat(raw);
      if (!isFinite(v)) return;
      var min = parseFloat(el.min), max = parseFloat(el.max);
      var lo = isFinite(min) ? min : 0;
      if (isFinite(max)) v = Math.min(max, v);
      v = Math.max(lo, v);
      if (el.type === 'range' && el.step && el.step !== 'any') {
        var step = parseFloat(el.step);
        if (step > 0) v = lo + Math.round((v - lo) / step) * step;
      }
      el.value = String(v);
    }
    setField(els.q, 'q');
    setField(els.h, 'h');
    setField(els.f, 'f');
    setField(els.custom, 'custom');

    var tier = params.get('tier');
    if (tier && RATES[tier]) els.tier.value = tier;
  }

  // --- Copy and share ------------------------------------------------------
  function shareText() {
    var s = state;
    var url = buildShareUrl();
    if (!s.subMonthly) return 'AICostLab — AI subscription cost check\nNo plans selected yet.\n' + url;
    var lines = [
      'AICostLab — AI subscription cost check (' + new Date().toISOString().slice(0, 10) + ')',
      'Plans: ' + s.subs.map(function (x) { return x.name + ' ' + money(x.price, 2); }).join(', '),
      'Subscriptions: ' + money(s.subMonthly, 2) + '/mo = ' + money(s.subAnnual, 0) + '/yr',
      'Same usage on an API (' + s.rate.name + '): ' + money(s.apiMonthly, 2) + '/mo = ' + money(s.apiAnnual, 0) + '/yr',
      'Usage: ' + s.q + ' questions/day, ' + s.h + ' long sessions/week, ' + s.f + ' files/day',
      'Difference: ' + (s.subAnnual >= s.apiAnnual ? money(s.subAnnual - s.apiAnnual, 0) + '/yr cheaper on the API'
        : money(s.apiAnnual - s.subAnnual, 0) + '/yr cheaper with subscriptions'),
      url
    ];
    return lines.join('\n');
  }

  var noteTimer = null;
  function note(msg) {
    if (!els.copyNote) return;
    els.copyNote.textContent = msg;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { els.copyNote.textContent = ''; }, 3500);
  }

  function writeClipboard(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  }

  function copy() {
    writeClipboard(shareText(), function (ok) {
      note(ok ? 'Copied to clipboard.' : 'Copy failed — select the text manually.');
    });
  }

  function shareLink() {
    var url = buildShareUrl();
    var payload = {
      title: 'AICostLab — AI subscription cost check',
      text: state.subMonthly
        ? 'My AI subscriptions: ' + money(state.subMonthly, 2) + '/mo vs ' + money(state.apiMonthly, 2) + '/mo on the API (' + state.rate.name + ').'
        : 'Check what your AI subscriptions really cost.',
      url: url
    };
    var copied = function (ok) {
      note(ok ? 'Link copied to clipboard.' : 'Sharing is not available — copy the address bar URL.');
    };
    if (navigator.share) {
      navigator.share(payload).then(function () {
        note('Shared.');
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        writeClipboard(url, copied);
      });
    } else {
      writeClipboard(url, copied);
    }
  }

  function fallback(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(ok);
    } catch (e) { done(false); }
  }

  ['input', 'change'].forEach(function (evt) {
    document.addEventListener(evt, function (e) {
      if (e.target.closest && e.target.closest('#calculator')) render();
    });
  });
  if (els.copyBtn) els.copyBtn.addEventListener('click', copy);
  if (els.shareBtn) els.shareBtn.addEventListener('click', shareLink);

  restoreFromUrl();
  render();

  // Expose a tiny hook so the live check can read the computed numbers.
  window.aicostlab = { compute: compute, render: render, shareUrl: buildShareUrl };
})();
