/* First-visit walkthrough: steps from <script type="application/json" id="wz-tour">{"slug":..,"steps":[[title, text],..]}</script>.
   Shown once per page, ever (localStorage), click Continue through it; a [data-tour=open] button shows it again. */
(() => {
  const src = document.getElementById('wz-tour'); if (!src) return;
  let cfg; try { cfg = JSON.parse(src.textContent); } catch { return; }
  const steps = cfg.steps || [], k = 'wz-tour-' + cfg.slug; if (!steps.length) return;
  const css = document.createElement('style');
  css.textContent = '.wz-tour{border:1px solid var(--line,#ddd);border-radius:18px;padding:28px 28px 20px;max-width:440px;width:calc(100% - 32px);background:var(--bg,#fff);color:var(--ink,#111);box-shadow:0 24px 60px rgba(0,0,0,.25)}.wz-tour::backdrop{background:rgba(0,0,0,.35)}.wz-tour small{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:var(--accent,#bd1f29)}.wz-tour h2{font:400 30px/1.1 "Instrument Serif",Georgia,serif;margin:6px 0 10px}.wz-tour p{color:var(--ink-soft,#555);line-height:1.6;margin:0}.wz-tour-b{display:flex;align-items:center;gap:8px;margin-top:24px}.wz-tour-d{display:flex;gap:6px;margin-right:auto}.wz-tour-d i{width:7px;height:7px;border-radius:50%;background:var(--line,#ddd)}.wz-tour-d i.on{background:var(--accent,#bd1f29)}';
  document.head.append(css);
  const d = document.createElement('dialog'); d.className = 'wz-tour'; d.setAttribute('aria-labelledby', 'wz-tour-h');
  d.innerHTML = '<small></small><h2 id="wz-tour-h"></h2><p></p><div class="wz-tour-b"><span class="wz-tour-d">' + steps.map(() => '<i></i>').join('') + '</span><button class="btn btn-quiet" type="button" data-x="skip">Skip</button><button class="btn" type="button" data-x="next">Continue</button></div>';
  document.body.append(d); if (!d.showModal) return;
  let i = 0;
  const show = n => { i = n; d.querySelector('small').textContent = 'Step ' + (n + 1) + ' of ' + steps.length; d.querySelector('h2').textContent = steps[n][0]; d.querySelector('p').innerHTML = steps[n][1]; d.querySelectorAll('.wz-tour-d i').forEach((x, j) => x.classList.toggle('on', j === n)); d.querySelector('[data-x=next]').textContent = n === steps.length - 1 ? 'Got it' : 'Continue'; };
  const done = () => { try { localStorage.setItem(k, '1'); } catch {} if (d.open) d.close(); };
  d.querySelector('[data-x=next]').onclick = () => (i < steps.length - 1 ? show(i + 1) : done());
  d.querySelector('[data-x=skip]').onclick = done;
  d.addEventListener('cancel', done); d.addEventListener('click', e => { if (e.target === d) done(); });
  document.querySelectorAll('[data-tour=open]').forEach(b => (b.onclick = () => { show(0); d.showModal(); }));
  let seen = true; try { seen = !!localStorage.getItem(k); } catch {}
  if (!seen) { show(0); d.showModal(); }
})();
