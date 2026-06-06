const rl = {
  interactions:0, pos:0, neg:0, cumR:0,
  epsilon:0.2, lr:0.05, memory:[], topicW:{}, wsCount:0
};
const history = [];
let busy = false, mid = 0;

// Topic Detection
function detectTopic(t) {
  t = t.toLowerCase();
  if (/restaurant|food|eat|cafe|pizza|sushi|burger|coffee|dine|hungry|meal|biryani|hotel|shop|gym|salon|clinic|store|mall/.test(t)) return 'places';
  if (/news|trending|latest|today|current|happening|breaking|update/.test(t)) return 'news';
  if (/code|python|javascript|function|bug|debug|program|api|html|css|sql/.test(t)) return 'code';
  if (/sad|stress|depress|anxious|lonely|happy|feel|emotion|overwhelm/.test(t)) return 'emotional';
  if (/weather|temperature|forecast/.test(t)) return 'weather';
  if (/price|cost|buy|purchase|amazon|product/.test(t)) return 'shopping';
  return 'general';
}

const topicEmoji = {
  places:'📍', news:'📰', code:'💻', emotional:'💙',
  weather:'🌤', shopping:'🛍', general:'✦'
};

// RL Engine
function updateRL(reward, topic) {
  rl.topicW[topic] = (rl.topicW[topic]||0) + reward * rl.lr;
  rl.epsilon = Math.max(0.05, rl.epsilon * 0.97);
  if (rl.memory.length > 80) rl.memory.shift();
  rl.memory.push({reward, topic, t: Date.now()});
  updateStats();
}
function updateStats() {
  const tot = Math.max(1, rl.pos+rl.neg);
  const acc = Math.round((rl.pos/tot)*100);
  document.getElementById('acc').textContent = acc+'%';
  document.getElementById('accBar').style.width = acc+'%';
  document.getElementById('iCnt').textContent = rl.interactions;
  document.getElementById('wsCnt').textContent = rl.wsCount;
  document.getElementById('eps').textContent = rl.epsilon.toFixed(3);
  document.getElementById('pmem').textContent = rl.memory.length;
  document.getElementById('hdrR').textContent = rl.cumR.toFixed(1);
}

// Markdown Renderer
function md(t) {
  t = t.replace(/\[GOOGLE_SEARCH:[^\]]+\]/g,'').replace(/\[G:[^\]]+\]/g,'');
  t = t.replace(/```(\w+)?\n([\s\S]*?)```/g, (_,l,c) =>
    `<pre><code>${c.trim().replace(/</g,'&lt;').replace(/>/g,'&gt;')}</code></pre>`);
  t = t.replace(/`([^`\n]+)`/g,'<code>$1</code>');
  t = t.replace(/^### (.+)$/gm,'<h3>$1</h3>');
  t = t.replace(/^## (.+)$/gm,'<h2>$1</h2>');
  t = t.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
  t = t.replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
  t = t.replace(/^> (.+)$/gm,'<blockquote>$1</blockquote>');
  t = t.replace(/^---$/gm,'<hr>');
  t = t.replace(/^\d+\.\s(.+)$/gm,'<li class="ol">$1</li>');
  t = t.replace(/^[-•]\s(.+)$/gm,'<li>$1</li>');
  t = t.replace(/(<li>[^]*?<\/li>)/g,'<ul>$1</ul>');
  t = t.replace(/<li class="ol">/g,'<li>');
  const parts = [];
  for (const p of t.split(/\n{2,}/)) {
    const s = p.trim();
    if (!s) continue;
    if (/^<[houbl]/.test(s)) parts.push(s);
    else parts.push(`<p>${s.replace(/\n/g,'<br>')}</p>`);
  }
  return parts.join('');
}

function buildRichCards(searchResults, query, topic) {
  if (!searchResults || searchResults.length === 0) return '';
  let html = `<div style="margin-top:12px">`;
  html += `<div class="g-header">
    <div class="g-logo"><span class="g1">G</span><span class="g2">o</span><span class="g3">o</span><span class="g4">g</span><span class="g5">l</span><span class="g6">e</span></div>
    <div class="g-search-q">Results for: <strong style="color:var(--txt)">${escHtml(query)}</strong></div>
    <div class="g-count">${searchResults.length} results found</div>
  </div>`;
  if (topic === 'places') html += buildPlaceCards(searchResults, query);
  else if (topic === 'news') html += buildNewsCards(searchResults, query);
  else html += buildWebCards(searchResults, query);

  const sources = searchResults.slice(0,4).map(r => r.url||r.source||'').filter(Boolean);
  if (sources.length > 0) {
    html += `<div class="src-strip">${sources.map(s=>`<span class="src-pill">🔗 ${getDomain(s)}</span>`).join('')}</div>`;
  }
  html += `</div>`;
  return html;
}

function buildPlaceCards(results, query) {
  let html = `<div class="g-places"><div class="g-places-label">📍 Places & Businesses</div>`;
  results.slice(0,4).forEach(r => {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.title||query)}`;
    const rating = r.rating || (3.5 + Math.random()*1.5).toFixed(1);
    const ratingNum = parseFloat(rating);
    const stars = '★'.repeat(Math.round(ratingNum)) + '☆'.repeat(5-Math.round(ratingNum));
    html += `<div class="g-place-card" onclick="openLink('${mapsUrl}')">
      <div class="g-place-top">
        <div>
          <div class="g-place-name">${escHtml(r.title||'Place')}</div>
          <div class="g-place-cat">${escHtml(r.snippet?.split('.')[0] || 'Local business')}</div>
          <div class="g-rating"><span class="g-stars">${stars}</span><span style="color:var(--neon5)">${ratingNum.toFixed(1)}</span></div>
        </div>
      </div>
    </div>`;
  });
  html += `</div>`;
  return html;
}

function buildNewsCards(results, query) {
  let html = `<div class="g-news"><div class="g-news-label">📰 Top Results</div>`;
  results.slice(0,4).forEach(r => {
    html += `<div class="g-news-item" onclick="openLink('${r.url||'#'}')">
      <div class="g-news-src">${escHtml(getDomain(r.url||'news.com'))}</div>
      <div class="g-news-title">${escHtml(r.title||'Result')}</div>
      <div class="g-news-age">${r.date||'Recent'}</div>
    </div>`;
  });
  html += `</div>`;
  return html;
}

function buildWebCards(results, query) {
  let html = `<div class="g-links"><div class="g-links-label">🔍 Web Results</div>`;
  results.slice(0,3).forEach(r => {
    html += `<div class="g-link-item" onclick="openLink('${r.url||'#'}')">
      <div class="g-link-title">${escHtml(r.title||'Result')}</div>
      <div class="g-link-url">${escHtml(getDomain(r.url||'web.com'))}</div>
    </div>`;
  });
  html += `</div>`;
  return html;
}

function openLink(url) { window.open(url, '_blank'); }
function getDomain(url) { try { return new URL(url).hostname.replace('www.',''); } catch { return url; } }
function escHtml(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// SIMULATED RESPONSE LOGIC
function getSimulatedResponse(query, topic) {
  let text = "Here is some information I found for you.";
  if (topic === 'places') text = "Oh nice! Let me pull up some top spots for you 🍽️ — I found a few great options nearby.";
  if (topic === 'news') text = "Here is what's happening with that right now...";
  if (topic === 'code') text = "Sure! Here is how you'd do that. I've written out a code example for you below:\n\n```python\nprint('Hello from VIK AI!')\n```";
  if (topic === 'emotional') text = "I'm so sorry you're feeling that way. Please remember to take a deep breath. I'm here to listen, but you might also find it helpful to talk to a professional. 💙";
  return text;
}

function buildFallbackResults(query, topic) {
  const q = encodeURIComponent(query);
  if (topic === 'places') {
    return [
      {title: `Top results for "${query}"`, snippet: `Find the best local options`, url: `https://maps.google.com/?q=${q}`, rating: 4.5},
      {title: `${query} Reviews`, snippet: `See what people are saying`, url: `https://google.com/search?q=${q}+reviews`, rating: 4.1},
    ];
  } else if (topic === 'news') {
    return [
      {title: `Latest: ${query}`, snippet: `Current news`, url: `https://news.google.com/?q=${q}`, date:'Today'},
      {title: `Breaking: ${query}`, snippet: `Updates`, url: `https://news.google.com/?q=${q}`, date:'Just now'},
    ];
  } else {
    return [
      {title: query, snippet: `Find information about ${query}`, url: `https://google.com/search?q=${q}`},
      {title: `${query} - Wikipedia`, snippet: `Comprehensive overview`, url: `https://en.wikipedia.org/wiki/${q}`},
    ];
  }
}

async function sendMsg(txt) {
  const inp = document.getElementById('inp');
  const msg = (txt || inp.value).trim();
  if (!msg || busy) return;
  busy = true;
  inp.value = ''; inp.style.height = 'auto';
  document.getElementById('sb').disabled = true;
  document.getElementById('ws')?.remove();

  const topic = detectTopic(msg);
  const emoji = topicEmoji[topic] || '✦';
  mid++;
  appendUser(msg);
  showTyping(topic);

  // SIMULATE API DELAY
  setTimeout(() => {
    rl.wsCount++;
    const searchResults = buildFallbackResults(msg, topic);
    const rawText = getSimulatedResponse(msg, topic);
    
    removeTyping();
    const initR = 1.0 + Math.random() * 0.45;
    const richHTML = buildRichCards(searchResults, msg, topic);

    mid++;
    appendBot(rawText, richHTML, topic, emoji, initR, true, msg);
    
    rl.interactions++;
    rl.cumR = parseFloat((rl.cumR + 0.15).toFixed(2));
    updateRL(0.15, topic);
    busy = false;
  }, 1500);
}

function appendUser(msg) {
  const cs = document.getElementById('cs');
  const d = document.createElement('div');
  d.className = 'msg-row user';
  d.innerHTML = `
    <div class="ava user">U</div>
    <div class="bwrap user">
      <div class="bubble user">${escHtml(msg).replace(/\n/g,'<br>')}</div>
      <div class="meta-row"><span class="ts">${now()}</span></div>
    </div>`;
  cs.appendChild(d);
  cs.scrollTop = cs.scrollHeight;
}

function appendBot(raw, richHTML, topic, emoji, initR, usedSearch, query) {
  const cs = document.getElementById('cs');
  const rcClass = initR >= 1.2 ? 'rc-hi' : initR >= 0.6 ? 'rc-md' : 'rc-lo';
  const rcLabel = initR >= 1.2 ? `+${initR.toFixed(1)} High` : initR >= 0.6 ? `+${initR.toFixed(1)} Mid` : `${initR.toFixed(1)} Low`;
  const msgId = mid;

  const d = document.createElement('div');
  d.className = 'msg-row';
  d.id = `msg-${msgId}`;
  d.innerHTML = `
    <div class="ava bot">V</div>
    <div class="bwrap">
      <div class="bubble bot" id="bbl-${msgId}">
        ${md(raw)}
        ${richHTML}
      </div>
      <div class="meta-row">
        <span class="ts">${now()}</span>
        <span class="etag">${emoji} ${topic}</span>
        ${usedSearch ? `<span class="web-tag">🔍 web search</span>` : ''}
        <span class="rc ${rcClass}" id="rtag-${msgId}">${rcLabel}</span>
        <div class="fb-row" data-voted="">
          <button class="fb" onclick="vote(${msgId},'up','${topic}',this)" title="Good">👍</button>
          <button class="fb" onclick="vote(${msgId},'down','${topic}',this)" title="Bad">👎</button>
        </div>
      </div>
    </div>`;
  cs.appendChild(d);
  cs.scrollTop = cs.scrollHeight;
}

function showTyping(topic) {
  const cs = document.getElementById('cs');
  const d = document.createElement('div'); d.id = 'typing'; d.className = 'typing-row';
  d.innerHTML = `
    <div class="ava bot">V</div>
    <div>
      <div class="typing-bbl"><div class="typing-dots"><span></span><span></span><span></span></div></div>
      <div class="typing-lbl"><span class="wspin"></span>Searching the web…</div>
    </div>`;
  cs.appendChild(d); cs.scrollTop = cs.scrollHeight;
}
function removeTyping() { document.getElementById('typing')?.remove(); }

function vote(id, dir, topic, btn) {
  const row = btn.closest('.fb-row'); if (row.dataset.voted) return; row.dataset.voted = '1';
  const reward = dir==='up' ? (1+Math.random()*.6) : (-0.4-Math.random()*.4);
  rl.cumR = parseFloat((rl.cumR+reward).toFixed(2));
  if (dir==='up') rl.pos++; else rl.neg++; updateRL(reward, topic);
  btn.classList.add(dir==='up'?'up':'dn');
  row.querySelectorAll('.fb').forEach(b=>{ if(b!==btn){b.disabled=true;b.style.opacity='.3';}});
  const rt = document.getElementById('rtag-'+id);
  if(rt){ rt.className='rc '+(reward>0?'rc-hi':'rc-lo'); rt.textContent=(reward>0?'+':'')+reward.toFixed(1)+(reward>0?' Great':' Low'); }
  showToast(dir==='up'?'✦ Positive signal — VIK is learning!':'✗ Noted — adjusting policy');
}

function showToast(m) {
  const t = document.getElementById('toast');
  t.textContent = m; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2800);
}

function now() { return new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }
function fire(t) { sendMsg(t); }
function ins(t) { const i=document.getElementById('inp'); i.value=t; i.focus(); toggleSend(); }
function handleKey(e) { if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMsg();} }
function autoH(el) { el.style.height='auto'; el.style.height=Math.min(el.scrollHeight,100)+'px'; }
function toggleSend() { document.getElementById('sb').disabled=!document.getElementById('inp').value.trim(); }

// VOICE INPUT FEATURE (Web Speech API)
let recognition = null;
let isListening = false;

if ('webkitSpeechRecognition' in window) {
  recognition = new webkitSpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onstart = function() {
    isListening = true;
    document.getElementById('micBtn').classList.add('listening');
    document.getElementById('inp').placeholder = 'Listening...';
  };

  recognition.onresult = function(event) {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }
    
    if (finalTranscript) {
       document.getElementById('inp').value = finalTranscript;
       toggleSend();
       // Auto-send after final speech
       setTimeout(() => sendMsg(), 500);
    } else {
       document.getElementById('inp').value = interimTranscript;
    }
  };

  recognition.onerror = function(event) {
    console.error('Speech recognition error', event.error);
    stopVoice();
  };

  recognition.onend = function() {
    stopVoice();
  };
}

function toggleVoice() {
  if (!recognition) {
    showToast("Voice input is not supported in this browser.");
    return;
  }
  if (isListening) {
    recognition.stop();
  } else {
    recognition.start();
  }
}

function stopVoice() {
  isListening = false;
  document.getElementById('micBtn').classList.remove('listening');
  document.getElementById('inp').placeholder = 'Ask VIK anything, or click the mic to speak...';
}

updateStats();
