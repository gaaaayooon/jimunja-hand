/* 화면 연결: 입력 → 자모 → 3D 재생 → 블루투스 전송, 그리고 개발 도구 */
{
  const JM = window.JM;
  const $ = id => document.getElementById(id);
  const { SUP, CH, REST, store, save } = JM;
  if (!store.ble) store.ble = {};
  const sendMode = () => store.ble.mode || 'angles';

  /* ---------- 화면 전환 ---------- */
  function route() {
    const tools = location.hash === '#tools';
    $('home').hidden = tools; $('tools').hidden = !tools;
    $('navHome').classList.toggle('cur', !tools); $('navTools').classList.toggle('cur', tools);
    if (tools) editTo(ej); else { hand.highlight(null); showStep(idx); }
  }

  /* ---------- 3D ---------- */
  let hand, handT;
  try { hand = JM.Hand($('hand3d')); handT = JM.Hand($('hand3dT')); }
  catch (e) {
    const s = { setTarget() { }, snap() { }, highlight() { }, info: () => ({ dir: '-', pal: '-' }), home() { } };
    hand = handT = s;
    $('hand3d').textContent = '이 브라우저에서는 3D를 그릴 수 없어요 (WebGL 꺼짐).';
  }

  /* ---------- 재생 ---------- */
  let seq = [], idx = 0, playing = false, timer = 0;
  function sendPose(p, j) {
    if (!JM.BLE.connected()) return;
    if (sendMode() === 'index') JM.BLE.send(j == null || j < 0 ? 'R' : 'J:' + j);
    else JM.BLE.send('A:' + JM.angles(p).join(','));
  }
  function readout() {
    const r = hand.info();
    $('read').innerHTML = `손끝 <strong>${r.dir}</strong><br>손바닥 <strong>${r.pal}</strong>`;
  }
  function showStep(i) {
    idx = Math.max(0, Math.min(seq.length - 1, i));
    const s = seq[idx];
    let p = REST;
    if (!s) { $('nowJ').textContent = '·'; $('nowPos').textContent = '전할 말을 입력하세요'; }
    else if (s.j < 0) { $('nowJ').textContent = '␣'; $('nowPos').textContent = `${idx + 1} / ${seq.length} · 띄어쓰기`; }
    else {
      p = JM.pose(s.j);
      $('nowJ').textContent = SUP[s.j];
      $('nowPos').textContent = `${idx + 1} / ${seq.length}` + (s.from ? ` · ${s.from}을(를) 풀어 씀` : '');
    }
    hand.setTarget(p);
    sendPose(p, s ? s.j : null);
    drawSeq();
    clearTimeout(showStep.t); showStep.t = setTimeout(readout, 700);
  }
  const holdMs = () => +$('hold').value * 1000;
  function tick() {
    clearTimeout(timer);
    if (!playing) return;
    timer = setTimeout(() => {
      if (idx >= seq.length - 1) { setPlay(false); return; }
      showStep(idx + 1); tick();
    }, holdMs());
  }
  function setPlay(on) {
    playing = on && seq.length > 0;
    $('play').textContent = playing ? '일시정지' : '재생';
    if (playing) { if (idx >= seq.length - 1) showStep(0); tick(); } else clearTimeout(timer);
  }
  function drawSeq() {
    $('seq').innerHTML = seq.map((s, i) => s.j < 0
      ? `<button class="sp${i === idx ? ' cur' : ''}" data-i="${i}" aria-label="띄어쓰기">_</button>`
      : `<button class="${i === idx ? 'cur ' : ''}${s.from ? 'fb' : ''}" data-i="${i}"${s.from ? ` title="${s.from}을(를) 풀어 씀"` : ''}>${SUP[s.j]}</button>`).join('');
    const n = seq.filter(s => s.j >= 0).length;
    $('cnt').textContent = n ? `${n}개 자세` : '';
  }
  function update() { seq = JM.decompose($('txt').value); setPlay(false); showStep(0); }

  /* ---------- 음성 입력 ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false;
  if (!SR) { $('mic').title = '이 브라우저는 음성 입력을 지원하지 않아요. 크롬에서 열어 주세요.'; }
  $('mic').addEventListener('click', () => {
    if (!SR) { msgState('이 브라우저는 음성 입력을 지원하지 않아요. 크롬이나 사파리에서 열어 주세요.'); return; }
    if (listening) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = false;
    rec.onstart = () => { listening = true; $('mic').textContent = '듣는 중 · 멈추기'; $('mic').classList.add('on'); };
    rec.onend = () => { listening = false; $('mic').textContent = '말로 입력'; $('mic').classList.remove('on'); $('interim').textContent = ''; };
    rec.onerror = e => msgState(e.error === 'not-allowed' ? '마이크 권한이 꺼져 있어요. 주소창 옆 설정에서 허용해 주세요.' : '음성을 듣지 못했어요. 다시 눌러 주세요.');
    rec.onresult = e => {
      let fin = '', mid = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (mid += e.results[i][0].transcript));
      $('interim').textContent = mid;
      if (fin) { $('txt').value = fin.trim(); update(); setPlay(true); }
    };
    try { rec.start(); } catch (e) { msgState('음성 입력을 시작하지 못했어요.'); }
  });
  function msgState(t) { $('state').textContent = t; }

  /* ---------- 블루투스 ---------- */
  JM.BLE.on('status', s => {
    $('bleDot').className = 'dot' + (s === 'on' ? ' on' : s === 'connecting' ? ' wait' : '');
    $('bleTxt').textContent = s === 'on' ? '로봇손 연결됨' : s === 'connecting' ? '연결 중' : '로봇손 연결';
    msgState(s === 'on' ? '로봇손이 화면과 같이 움직입니다.' : '로봇손 없이 화면 시뮬레이션으로 동작 중입니다.');
    if (s === 'on') sendPose(seq[idx] && seq[idx].j >= 0 ? JM.pose(seq[idx].j) : REST, seq[idx] ? seq[idx].j : null);
  });
  JM.BLE.on('log', t => { const l = $('log'); l.textContent = (new Date().toLocaleTimeString() + '  ' + t + '\n' + l.textContent).slice(0, 4000); });
  $('bleBtn').addEventListener('click', async () => {
    if (JM.BLE.connected()) { JM.BLE.disconnect(); return; }
    if (!JM.BLE.supported) {
      msgState('블루투스 연결은 안드로이드·PC의 크롬이나 엣지에서, https 주소로 열었을 때 됩니다. 아이폰은 지원하지 않아요.');
      $('log').textContent = '이 브라우저는 Web Bluetooth를 지원하지 않아요.\n' + $('log').textContent; return;
    }
    try { await JM.BLE.connect(); }
    catch (e) { $('bleDot').className = 'dot'; $('bleTxt').textContent = '로봇손 연결'; if (e.name !== 'NotFoundError') msgState('연결하지 못했어요: ' + e.message); }
  });

  /* ---------- 개발 도구: 자세 편집 ---------- */
  let ej = 0;
  function drawGrid() {
    $('jgrid').innerHTML = SUP.map((c, i) => `<button data-j="${i}" class="${i === ej ? 'on ' : ''}${store.ok[c] ? 'ok' : ''}" aria-label="${c}${store.ok[c] ? ' 확인함' : ''}">${c}</button>`).join('');
  }
  function drawSliders() {
    const p = JM.pose(ej);
    $('edJ').textContent = SUP[ej];
    $('okChk').checked = !!store.ok[SUP[ej]];
    $('sliders').innerHTML = CH.map((c, i) => (c.g ? `<div class="g">${c.g}</div>` : '') +
      `<label for="s${i}" title="${c.hint || ''}">${c.n}</label><input id="s${i}" data-c="${i}" type="range" min="${c.lo}" max="${c.hi}" step="5" value="${p[i]}"><output id="o${i}">${p[i]}${c.u}</output>`).join('');
  }
  function editTo(j) { ej = j; drawGrid(); drawSliders(); handT.setTarget(JM.pose(j)); }
  let liveT = 0;
  $('sliders').addEventListener('input', e => {
    const i = +e.target.dataset.c; if (isNaN(i)) return;
    const p = JM.pose(ej); p[i] = +e.target.value; store.poses[SUP[ej]] = p; save();
    $('o' + i).textContent = p[i] + CH[i].u; handT.setTarget(p); handT.highlight(i); drawCode();
    if ($('live').checked && JM.BLE.connected()) { clearTimeout(liveT); liveT = setTimeout(() => JM.BLE.send('A:' + JM.angles(p).join(',')), 80); }
  });
  $('sliders').addEventListener('focusin', e => { const i = +e.target.dataset.c; if (!isNaN(i)) handT.highlight(i); });
  $('sliders').addEventListener('pointerleave', () => handT.highlight(null));
  $('jgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) editTo(+b.dataset.j); });
  $('okChk').addEventListener('change', e => { store.ok[SUP[ej]] = e.target.checked; save(); drawGrid(); drawCode(); });
  $('resetOne').addEventListener('click', () => { delete store.poses[SUP[ej]]; save(); editTo(ej); drawCode(); msg(SUP[ej] + ' 자세를 초안으로 되돌렸어요.'); });

  /* ---------- 서보 하나씩 시험 ---------- */
  $('tCh').innerHTML = CH.map((c, i) => `<option value="${i}">${i} · ${c.n}</option>`).join('');
  $('tAng').addEventListener('input', () => { $('tAngV').textContent = $('tAng').value + '°'; });
  const needBle = () => { if (JM.BLE.connected()) return true; msg('먼저 위쪽 "로봇손 연결"로 STM32에 연결하세요.'); return false; };
  $('tSend').addEventListener('click', () => { if (needBle()) JM.BLE.send(`S:${$('tCh').value},${$('tAng').value}`); });
  $('tRest').addEventListener('click', () => { if (needBle()) JM.BLE.send('A:' + JM.angles(REST).join(',')); });

  /* ---------- 보정 ---------- */
  function drawCal() {
    const k = JM.cal();
    $('cal').innerHTML = '<thead><tr><th>채널</th><th>관절</th><th>시뮬레이터 범위</th><th>최소일 때 각도</th><th>최대일 때 각도</th></tr></thead><tbody>' +
      CH.map((c, i) => `<tr><td>${i}</td><td>${c.n}</td><td>${c.lo} ~ ${c.hi}${c.u}</td>` +
        `<td><input type="number" min="0" max="180" data-c="${i}" data-e="0" value="${k[i][0]}" aria-label="${c.n} 최소 각도"></td>` +
        `<td><input type="number" min="0" max="180" data-c="${i}" data-e="1" value="${k[i][1]}" aria-label="${c.n} 최대 각도"></td></tr>`).join('') + '</tbody>';
  }
  $('cal').addEventListener('input', e => {
    const t = e.target; if (!t.dataset.c) return;
    const k = JM.cal(); k[+t.dataset.c][+t.dataset.e] = Math.max(0, Math.min(180, Math.round(+t.value || 0)));
    store.cal = k; save(); drawCode();
  });

  /* ---------- 블루투스 설정 ---------- */
  const bleFields = [['uSvc', 'service'], ['uW', 'write'], ['uN', 'notify'], ['uC', 'chunk']];
  bleFields.forEach(([id, k]) => {
    $(id).value = store.ble[k] || JM.BLE.DEFAULT[k];
    $(id).addEventListener('change', () => {
      const v = $(id).value.trim().toLowerCase();
      if (k === 'chunk') store.ble.chunk = Math.max(2, Math.min(244, +v || 20)); else store.ble[k] = v || JM.BLE.DEFAULT[k];
      save(); msg('저장했어요. 다시 연결하면 적용됩니다.');
    });
  });
  $('mode').value = sendMode();
  $('mode').addEventListener('change', () => { store.ble.mode = $('mode').value; save(); });

  /* ---------- 내보내기 ---------- */
  function drawCode() { $('code').textContent = JM.cCode(); }
  function msg(t) { $('msg').textContent = t; clearTimeout(msg.t); msg.t = setTimeout(() => { $('msg').textContent = ''; }, 4000); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); msg('복사했어요.'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); msg('자동 복사가 막혔어요. 선택된 코드를 Ctrl+C로 복사하세요.'); }
  }
  $('copyC').addEventListener('click', () => copy(JM.cCode()));
  $('copyJ').addEventListener('click', () => copy(JSON.stringify({ poses: store.poses, ok: store.ok, cal: store.cal })));
  $('dlC').addEventListener('click', () => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JM.cCode()], { type: 'text/plain' }));
      a.download = 'jamo_pose.h'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { msg('파일로 받지 못했어요. 코드 복사를 써 주세요.'); }
  });
  $('doImp').addEventListener('click', () => {
    try {
      const d = JSON.parse($('imp').value); if (!d || typeof d !== 'object') throw 0;
      const poses = {}; for (const c of SUP) { const p = d.poses && d.poses[c]; if (Array.isArray(p) && p.length === 11 && p.every(x => typeof x === 'number')) poses[c] = p; }
      store.poses = poses; store.ok = {}; for (const c of SUP) if (d.ok && d.ok[c]) store.ok[c] = true;
      if (Array.isArray(d.cal) && d.cal.length === 11) store.cal = d.cal.map(r => [+r[0] || 0, +r[1] || 0]);
      save(); editTo(ej); drawCal(); drawCode(); update(); msg('불러왔어요.');
    } catch (e) { msg('JSON 형식이 맞지 않아요. "자세 JSON 복사"로 받은 내용을 그대로 붙여 넣어 주세요.'); }
  });
  $('resetAll').addEventListener('click', () => { store.poses = {}; store.ok = {}; save(); editTo(ej); drawCode(); update(); msg('모든 자세를 초안으로 되돌렸어요.'); });

  /* ---------- 시연 화면 버튼 ---------- */
  let deb = 0;
  $('txt').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(update, 250); });
  document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => { $('txt').value = b.dataset.ex; update(); setPlay(true); }));
  $('play').addEventListener('click', () => setPlay(!playing));
  $('prev').addEventListener('click', () => { setPlay(false); showStep(idx - 1); });
  $('next').addEventListener('click', () => { setPlay(false); showStep(idx + 1); });
  $('hold').addEventListener('input', () => { $('holdV').textContent = (+$('hold').value).toFixed(1) + '초'; });
  $('seq').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setPlay(false); showStep(+b.dataset.i); } });
  $('viewHome').addEventListener('click', () => hand.home());
  $('showMode').addEventListener('click', () => {
    const on = document.body.classList.toggle('show');
    $('showMode').textContent = on ? '발표 모드 끄기' : '발표 모드';
    try { if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (e) { }
  });
  document.addEventListener('keydown', e => {
    if (e.target.closest('textarea,input,select') || !$('tools').hidden) return;
    if (e.key === 'ArrowLeft') { setPlay(false); showStep(idx - 1); }
    if (e.key === 'ArrowRight') { setPlay(false); showStep(idx + 1); }
    if (e.key === ' ') { e.preventDefault(); setPlay(!playing); }
  });
  window.addEventListener('hashchange', route);

  /* ---------- 시작 ---------- */
  drawCal(); drawCode(); drawGrid(); drawSliders();
  seq = JM.decompose($('txt').value);
  msgState('로봇손 없이 화면 시뮬레이션으로 동작 중입니다.');
  route();
}
