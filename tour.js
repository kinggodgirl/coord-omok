/* =========================================================
   tour.js — 화면 안내(둘러보기) 말풍선: 학생 화면·교사 화면이 함께 씀
   Tour.start(steps, {onEnd})
     step = { el: '선택자' 또는 () => 요소, title, html, before: () => (Promise|void), pad }
     · el 이 없거나 화면에 안 보이면 말풍선만 가운데에 띄움 (skipMissing: true 면 그 단계를 건너뜀)
   ← → 키 · Esc 로도 넘기고 닫을 수 있음
========================================================= */
window.Tour = (function () {
  let steps = [], i = 0, opts = {}, root = null, spot = null, bub = null, active = false, posT = null;
  const css = `
#tourRoot{position:fixed;inset:0;z-index:9000}
#tourRoot .tblock{position:absolute;inset:0}
#tourSpot{position:fixed;border-radius:14px;box-shadow:0 0 0 9999px rgba(20,22,28,.58);border:3px solid #ffd54a;transition:all .25s ease;pointer-events:none}
#tourSpot.none{box-shadow:0 0 0 9999px rgba(20,22,28,.58);border:0;width:0!important;height:0!important;left:50%!important;top:50%!important}
#tourBub{position:fixed;width:min(440px,calc(100vw - 24px));background:#fff;color:#16181c;border-radius:18px;padding:18px 20px 14px;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:17px;line-height:1.55;transition:top .25s ease,left .25s ease}
#tourBub .tt{font-weight:900;font-size:20px;margin-bottom:6px;padding-right:30px}
#tourBub .tb b{color:#d0451b}
#tourBub .tf{display:flex;gap:8px;align-items:center;margin-top:14px}
#tourBub .tf .n{color:#8a8f99;font-size:14px;margin-right:auto}
#tourBub button{font:inherit;font-size:16px;font-weight:700;border-radius:12px;border:2px solid #16181c;background:#fff;padding:9px 16px;cursor:pointer;min-height:44px}
#tourBub button.go{background:#16181c;color:#fff}
#tourBub .tx{position:absolute;right:10px;top:8px;border:0;background:none;font-size:22px;padding:4px 8px;min-height:0;color:#8a8f99}
#tourBub .tbar{height:4px;background:#eee;border-radius:2px;margin:-4px 0 12px;overflow:hidden}
#tourBub .tbar i{display:block;height:100%;background:#ffd54a}`;
  function ensure() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'tourRoot'; root.className = 'hidden';
    root.innerHTML = '<div class="tblock"></div><div id="tourSpot"></div><div id="tourBub"></div>';
    document.body.appendChild(root);
    spot = root.querySelector('#tourSpot'); bub = root.querySelector('#tourBub');
    root.querySelector('.tblock').addEventListener('click', () => { bub.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 250 }); });
    window.addEventListener('resize', () => { if (active) place(); });
    window.addEventListener('scroll', () => { if (active) { clearTimeout(posT); posT = setTimeout(place, 60); } }, true);
    document.addEventListener('keydown', e => {
      if (!active) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); prev(); }
      else if (e.key === 'Escape') { e.preventDefault(); stop(); }
    }, true);
  }
  function target(s) {
    let el = typeof s.el === 'function' ? s.el() : (s.el ? document.querySelector(s.el) : null);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || el.closest('.hidden')) return null;
    return el;
  }
  function place() {
    const s = steps[i]; if (!s) return;
    const el = target(s), vw = window.innerWidth, vh = window.innerHeight, bw = bub.offsetWidth, bh = bub.offsetHeight, gap = 14;
    if (!el) {
      spot.classList.add('none');
      bub.style.left = Math.max(12, (vw - bw) / 2) + 'px'; bub.style.top = Math.max(12, (vh - bh) / 2) + 'px';
      return;
    }
    spot.classList.remove('none');
    const r = el.getBoundingClientRect(), p = s.pad == null ? 8 : s.pad;
    const L = Math.max(4, r.left - p), T = Math.max(4, r.top - p), R = Math.min(vw - 4, r.right + p), B = Math.min(vh - 4, r.bottom + p);
    Object.assign(spot.style, { left: L + 'px', top: T + 'px', width: Math.max(0, R - L) + 'px', height: Math.max(0, B - T) + 'px' });
    let top, left = Math.min(Math.max(12, r.left + r.width / 2 - bw / 2), vw - bw - 12);
    if (B + gap + bh <= vh - 8) top = B + gap;                 // 아래
    else if (T - gap - bh >= 8) top = T - gap - bh;             // 위
    else if (R + gap + bw <= vw - 8) { left = R + gap; top = Math.min(Math.max(12, r.top), vh - bh - 12); }   // 오른쪽
    else if (L - gap - bw >= 8) { left = L - gap - bw; top = Math.min(Math.max(12, r.top), vh - bh - 12); }    // 왼쪽
    else top = vh - bh - 12;                                     // 겹치더라도 아래쪽에
    bub.style.left = left + 'px'; bub.style.top = top + 'px';
  }
  async function show(k, dir) {
    if (!active) return;
    if (k < 0) k = 0;
    if (k >= steps.length) return stop(true);
    i = k;
    const s = steps[i];
    if (s.before) { try { await s.before(); } catch (e) { console.error(e); } }
    if (!active || i !== k) return;
    if (s.skipMissing && !target(s)) return show(k + (dir || 1), dir);
    const n = steps.length, last = i === n - 1;
    bub.innerHTML = `<button class="tx" data-t="x" title="안내 닫기">✕</button><div class="tbar"><i style="width:${Math.round(100 * (i + 1) / n)}%"></i></div>`
      + `<div class="tt">${s.title || ''}</div><div class="tb">${s.html || ''}</div>`
      + `<div class="tf"><span class="n">${i + 1} / ${n}</span>${i ? '<button data-t="p">◀ 이전</button>' : ''}<button class="go" data-t="n">${last ? (opts.endLabel || '시작하기') : '다음 ▶'}</button></div>`;
    bub.querySelector('[data-t="x"]').onclick = () => stop();
    const pb = bub.querySelector('[data-t="p"]'); if (pb) pb.onclick = prev;
    bub.querySelector('[data-t="n"]').onclick = next;
    const el = target(s);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 20) el.scrollIntoView({ block: r.height > window.innerHeight * 0.6 ? 'start' : 'center', behavior: 'instant' });
    }
    place(); requestAnimationFrame(place); setTimeout(place, 120);
  }
  function next() { show(i + 1, 1); }
  function prev() { show(i - 1, -1); }
  function start(st, o) {
    ensure(); steps = st.filter(Boolean); opts = o || {}; active = true;
    root.classList.remove('hidden'); root.style.display = '';
    show(0, 1);
  }
  function stop(done) {
    if (!active) return;
    active = false; root.style.display = 'none';
    if (opts.onEnd) { try { opts.onEnd(!!done); } catch (e) { console.error(e); } }
  }
  return { start, stop, next, prev, get active() { return active; }, get index() { return i; } };
})();
