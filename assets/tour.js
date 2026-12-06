/* First-visit walkthrough. Steps come from <script type="application/json" id="wz-tour">{"slug","name","steps":[[title, body, tip?],..]}</script>
   (source of truth: scripts/tour-steps.json, applied by scripts/apply-tours.py). Shown once per page, ever; [data-tour=open] shows it again. */
(() => {
  const src = document.getElementById('wz-tour'); if (!src) return;
  let cfg; try { cfg = JSON.parse(src.textContent); } catch { return; }
  const steps = cfg.steps || [], k = 'wz-tour2-' + cfg.slug; if (!steps.length) return;
  const css = document.createElement('style');
  css.textContent = `.wz-tour{border:1px solid var(--line,#ddd);border-radius:20px;padding:0;max-width:520px;width:calc(100% - 28px);background:var(--bg,#fff);color:var(--ink,#111);box-shadow:0 30px 80px rgba(0,0,0,.28);overflow:hidden}
.wz-tour::backdrop{background:rgba(10,10,10,.45);backdrop-filter:blur(2px)}
.wz-tour-bar{height:4px;background:var(--line,#ddd)}.wz-tour-bar i{display:block;height:100%;background:var(--accent,#bd1f29);transition:width .25s}
.wz-tour-in{padding:26px 30px 22px}
.wz-tour-top{display:flex;justify-content:space-between;align-items:center;gap:12px}
.wz-tour small{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:var(--accent,#bd1f29)}
.wz-tour-x{border:0;background:none;color:var(--ink-soft,#666);font-size:13px;cursor:pointer;padding:4px}
.wz-tour-n{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--accent,#bd1f29);color:#fff;font:600 15px Inter,system-ui,sans-serif;margin:18px 0 10px}
.wz-tour h2{font:400 32px/1.1 "Instrument Serif",Georgia,serif;margin:0 0 10px;letter-spacing:-.01em}
.wz-tour p{color:var(--ink-soft,#555);line-height:1.65;margin:0;font-size:15.5px}
.wz-tour p code{font-size:.9em}
.wz-tour-tip{margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--surface,#f4f4f4);border:1px solid var(--line,#ddd);font-size:14px;color:var(--ink,#111)}
.wz-tour-tip b{color:var(--accent,#bd1f29);font-weight:600;margin-right:4px}
.wz-tour-b{display:flex;align-items:center;gap:8px;margin-top:24px}
.wz-tour-d{display:flex;gap:6px;margin-right:auto}.wz-tour-d i{width:7px;height:7px;border-radius:50%;background:var(--line,#ddd);transition:background .2s,width .2s}.wz-tour-d i.on{background:var(--accent,#bd1f29);width:18px;border-radius:4px}
.wz-tour-s{animation:wzt .22s ease}@keyframes wzt{from{opacity:0;transform:translateY(6px)}}
@media (prefers-reduced-motion:reduce){.wz-tour-s{animation:none}}`;
  document.head.append(css);
  const d = document.createElement('dialog'); d.className = 'wz-tour'; d.setAttribute('aria-labelledby', 'wz-tour-h');
  d.innerHTML = '<div class="wz-tour-bar"><i></i></div><div class="wz-tour-in"><div class="wz-tour-top"><small></small><button class="wz-tour-x" type="button" data-x="skip">Skip tour</button></div><div class="wz-tour-s"><span class="wz-tour-n"></span><h2 id="wz-tour-h"></h2><p></p><div class="wz-tour-tip" hidden><b>Tip</b><span></span></div></div><div class="wz-tour-b"><span class="wz-tour-d">' + steps.map(() => '<i></i>').join('') + '</span><button class="btn btn-quiet" type="button" data-x="back">Back</button><button class="btn" type="button" data-x="next">Continue</button></div></div>';
  document.body.append(d); if (!d.showModal) return;
  const $ = s => d.querySelector(s); let i = 0;
  const show = n => {
    i = n; const [t, b, tip] = steps[n];
    $('small').textContent = (cfg.name ? 'How ' + cfg.name + ' works · ' : '') + (n + 1) + ' of ' + steps.length;
    $('.wz-tour-n').textContent = n + 1; $('h2').textContent = t; $('p').innerHTML = b;
    $('.wz-tour-tip').hidden = !tip; $('.wz-tour-tip span').innerHTML = tip || '';
    $('.wz-tour-bar i').style.width = ((n + 1) / steps.length * 100) + '%';
    d.querySelectorAll('.wz-tour-d i').forEach((x, j) => x.classList.toggle('on', j === n));
    $('[data-x=back]').hidden = n === 0; $('[data-x=next]').textContent = n === steps.length - 1 ? 'Get started' : 'Continue';
    const s = $('.wz-tour-s'); s.style.animation = 'none'; void s.offsetWidth; s.style.animation = '';
  };
  const done = () => { try { localStorage.setItem(k, '1'); } catch {} if (d.open) d.close(); };
  $('[data-x=next]').onclick = () => (i < steps.length - 1 ? show(i + 1) : done());
  $('[data-x=back]').onclick = () => i > 0 && show(i - 1);
  $('[data-x=skip]').onclick = done;
  d.addEventListener('cancel', done); d.addEventListener('click', e => { if (e.target === d) done(); });
  d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') $('[data-x=next]').click(); if (e.key === 'ArrowLeft') $('[data-x=back]').click(); });
  document.querySelectorAll('[data-tour=open]').forEach(b => (b.onclick = () => { show(0); d.showModal(); }));
  let seen = true; try { seen = !!localStorage.getItem(k); } catch {}
  // Not on shared links (a #id in the address): those visitors came to see one thing.
  if (!seen && !/^#[a-z0-9]{8,}/.test(location.hash)) { show(0); d.showModal(); }
})();
