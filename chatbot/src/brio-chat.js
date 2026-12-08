/* BRIO site chat widget. No dependencies. */
(function () {
  'use strict';
  var cfg = window.BRIO_CHAT || {};
  if (!cfg.endpoint || document.getElementById('brio-chat')) return;

  var STORE = 'brioChat.v1';
  var INTRO = 'Hi, I can answer questions about BRIO, our services, and how we work. What can I help you with?';
  var CHIPS = ['What does BRIO do?', 'Do you work with Litify?', 'How do engagements work?'];
  var NOTE = 'AI answers can be wrong. Please don’t share sensitive information.';

  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>';

  var state = load() || { id: '', open: false, msgs: [] };
  var busy = false;

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)); } catch (e) { return null; }
  }
  function save() {
    try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }

  // ---- Markdown subset: paragraphs, "- " lists, **bold**, and [links](https://...) ----
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function inline(s) {
    s = esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (m, text, url) {
      var internal = false;
      try { internal = new URL(url.replace(/&amp;/g, '&')).host === location.host; } catch (e) { return text; }
      return '<a href="' + url + '"' + (internal ? '' : ' target="_blank" rel="noopener"') + '>' + text + '</a>';
    });
    return s;
  }
  function md(text) {
    var out = [], list = null;
    text.split(/\n/).forEach(function (line) {
      var item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
      if (item) {
        if (!list) { list = []; }
        list.push('<li>' + inline(item[1]) + '</li>');
        return;
      }
      if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; }
      if (line.trim()) out.push('<p>' + inline(line.replace(/^#+\s*/, '')) + '</p>');
    });
    if (list) out.push('<ul>' + list.join('') + '</ul>');
    return out.join('');
  }

  // ---- DOM ----
  var root = document.createElement('div');
  root.id = 'brio-chat';
  root.innerHTML =
    '<button type="button" class="bc-launcher" aria-haspopup="dialog" aria-expanded="false">' + ICON_CHAT + '<span>Ask BRIO</span></button>' +
    '<section class="bc-panel" role="dialog" aria-modal="false" aria-labelledby="bc-title">' +
      '<header class="bc-header"><div><h2 class="bc-title" id="bc-title">Ask BRIO</h2><p class="bc-sub">Answers from gobrio.com</p></div>' +
      '<button type="button" class="bc-close" aria-label="Close chat">' + ICON_CLOSE + '</button></header>' +
      '<div class="bc-log" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '<form class="bc-form" novalidate>' +
        '<label class="bc-hp" aria-hidden="true">Website<input name="bc_extra" tabindex="-1" autocomplete="off"></label>' +
        '<label for="bc-input" class="bc-hp">Your question</label>' +
        '<textarea id="bc-input" class="bc-input" rows="1" maxlength="1500" placeholder="Ask a question"></textarea>' +
        '<button type="submit" class="bc-send" aria-label="Send">' + ICON_SEND + '</button>' +
      '</form>' +
      '<p class="bc-note">' + NOTE + '</p>' +
    '</section>';
  document.body.appendChild(root);

  var launcher = root.querySelector('.bc-launcher');
  var closeBtn = root.querySelector('.bc-close');
  var log = root.querySelector('.bc-log');
  var form = root.querySelector('.bc-form');
  var input = root.querySelector('.bc-input');
  var send = root.querySelector('.bc-send');
  var honeypot = form.querySelector('input[name="bc_extra"]');

  function bubble(role, text, extraClass) {
    var el = document.createElement('div');
    el.className = 'bc-msg ' + (role === 'user' ? 'bc-user' : 'bc-bot') + (extraClass ? ' ' + extraClass : '');
    if (role === 'user') el.textContent = text; else el.innerHTML = md(text);
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function renderChips() {
    var wrap = document.createElement('div');
    wrap.className = 'bc-chips';
    CHIPS.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bc-chip';
      b.textContent = q;
      b.addEventListener('click', function () { wrap.remove(); ask(q); });
      wrap.appendChild(b);
    });
    log.appendChild(wrap);
  }

  function renderAll() {
    log.innerHTML = '';
    bubble('bot', INTRO);
    state.msgs.forEach(function (m) { bubble(m.role, m.text, m.error ? 'bc-error' : ''); });
    if (!state.msgs.length) renderChips();
  }

  function setOpen(open, quiet) {
    state.open = open;
    root.classList.toggle('bc-open', open);
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    save();
    if (quiet) {
      log.scrollTop = log.scrollHeight;
    } else if (open) {
      setTimeout(function () { input.focus(); log.scrollTop = log.scrollHeight; }, 0);
    } else {
      launcher.focus();
    }
  }

  function setBusy(b) {
    busy = b;
    send.disabled = b;
    input.setAttribute('aria-busy', b ? 'true' : 'false');
  }

  function typing() {
    var el = document.createElement('div');
    el.className = 'bc-msg bc-bot bc-typing';
    el.setAttribute('aria-label', 'BRIO is typing');
    el.innerHTML = '<span></span><span></span><span></span>';
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function ask(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    var chips = log.querySelector('.bc-chips');
    if (chips) chips.remove();
    state.msgs.push({ role: 'user', text: text });
    bubble('user', text);
    save();
    setBusy(true);
    var dots = typing();
    track('brio_chat_message');

    var headers = { 'Content-Type': 'application/json' };
    if (cfg.nonce) headers['X-WP-Nonce'] = cfg.nonce;
    fetch(cfg.endpoint, {
      method: 'POST',
      headers: headers,
      credentials: 'same-origin',
      body: JSON.stringify({
        message: text,
        conversation_id: state.id || '',
        page_url: location.href.split('#')[0],
        website: honeypot.value
      })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        dots.remove();
        var j = res.j || {};
        if (j.conversation_id) state.id = j.conversation_id;
        var reply = j.reply || j.error || 'Sorry, something went wrong.';
        var isErr = !res.ok || !j.reply;
        state.msgs.push({ role: 'bot', text: reply, error: isErr });
        bubble('bot', reply, isErr ? 'bc-error' : '');
        if (j.lead_captured) track('brio_chat_lead');
        save();
      })
      .catch(function () {
        dots.remove();
        var msg = 'Sorry, I couldn’t reach the server. Please try again, or use our [contact page](' + (cfg.contactUrl || '/contact/') + ').';
        bubble('bot', msg, 'bc-error');
      })
      .then(function () { setBusy(false); input.focus(); });
  }

  launcher.addEventListener('click', function () { setOpen(true); track('brio_chat_open'); });
  closeBtn.addEventListener('click', function () { setOpen(false); });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.open) setOpen(false);
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value;
    input.value = '';
    input.style.height = '';
    ask(v);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
  });
  input.addEventListener('input', function () {
    input.style.height = '';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  });

  renderAll();
  // Reopen on the next page only on wider screens; on phones the panel is full screen.
  if (state.open && window.matchMedia('(min-width: 521px)').matches) setOpen(true, true);
  else if (state.open) setOpen(false, true);
})();
