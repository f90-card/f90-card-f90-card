/* F90 seasonal ambience: isolated, lightweight and independent from store/auth flows. */
(() => {
  "use strict";
  const KEY = "f90-seasonal-settings-v1";
  const defaults = { enabled: true, effect: "snow", intensity: "soft", border: true, popup: true };
  const allowed = new Set(["snow", "gold", "confetti", "lights", "rain", "none"]);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      return { ...defaults, ...saved, effect: allowed.has(saved.effect) ? saved.effect : defaults.effect };
    } catch { return { ...defaults }; }
  };
  let settings = read(), layer, timer, panel;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} };
  const make = (tag, cls, parent = document.body) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    parent.appendChild(node);
    return node;
  };
  function draw() {
    if (!layer) return;
    layer.replaceChildren();
    layer.hidden = !settings.enabled || settings.effect === "none" || reduced.matches;
    document.documentElement.classList.toggle("f90-seasonal-border", settings.enabled && settings.border && !reduced.matches);
    if (layer.hidden) return;
    const symbols = {
      snow: ["❄", "❅", "❆"], gold: ["✦", "✧", "·"], confetti: ["✦", "●", "◆", "✧"],
      lights: ["●"], rain: ["╱", "│", "╲"]
    }[settings.effect] || [];
    const count = settings.intensity === "strong" ? 38 : 19;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "f90-seasonal-particle f90-seasonal-" + settings.effect;
      p.textContent = symbols[(i * 7) % symbols.length];
      p.style.setProperty("--sx", ((i * 47) % 100) + "%");
      p.style.setProperty("--sd", "-" + ((i * 11) % 24) + "s");
      p.style.setProperty("--st", (settings.effect === "rain" ? 3.5 : 12 + (i * 5) % 13) + "s");
      p.style.setProperty("--ss", (0.65 + (i % 5) * 0.16).toFixed(2));
      fragment.appendChild(p);
    }
    layer.appendChild(fragment);
  }
  function syncPanel() {
    if (!panel) return;
    panel.querySelector('[name="enabled"]').checked = settings.enabled;
    panel.querySelector('[name="effect"]').value = settings.effect;
    panel.querySelector('[name="intensity"]').value = settings.intensity;
    panel.querySelector('[name="border"]').checked = settings.border;
  }
  function createPanel() {
    const toggle = make("button", "f90-seasonal-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-label", "تشغيل أو إيقاف المؤثرات");
    toggle.title = "مؤثرات F90";
    toggle.textContent = "✦";
    panel = make("section", "f90-seasonal-panel");
    panel.hidden = true;
    panel.setAttribute("aria-label", "إعدادات المؤثرات");
    panel.innerHTML = `
      <div class="f90-seasonal-panel-head"><strong>أجواء F90</strong><button type="button" data-close aria-label="إغلاق">×</button></div>
      <label class="f90-seasonal-switch"><span>تشغيل المؤثرات</span><input name="enabled" type="checkbox"></label>
      <label>التأثير<select name="effect">
        <option value="snow">تساقط الثلوج</option><option value="gold">لمعات ذهبية</option>
        <option value="confetti">قصاصات احتفالية</option><option value="lights">أضواء ملونة</option>
        <option value="rain">مطر ناعم</option><option value="none">بدون مؤثر</option>
      </select></label>
      <label>الكثافة<select name="intensity"><option value="soft">هادئ</option><option value="strong">أوضح</option></select></label>
      <label class="f90-seasonal-switch"><span>إطار أضواء حول الشاشة</span><input name="border" type="checkbox"></label>
      <p>الإعدادات تحفظ على هذا الجهاز، ويمكنك إيقاف الحركة بالكامل.</p>`;
    toggle.addEventListener("click", () => { panel.hidden = !panel.hidden; toggle.setAttribute("aria-expanded", String(!panel.hidden)); });
    panel.querySelector("[data-close]").addEventListener("click", () => { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); });
    panel.addEventListener("change", (event) => {
      const target = event.target;
      if (target.name === "enabled" || target.name === "border") settings[target.name] = target.checked;
      else if (target.name === "effect" || target.name === "intensity") settings[target.name] = target.value;
      save(); draw(); syncPanel();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") panel.hidden = true; });
    syncPanel();
  }
  function createTicket() {
    if (document.querySelector(".f90-newyear-ticket-wrap")) return;
    const seenKey="f90-newyear-ticket-seen-2027-v2";
    try { if (sessionStorage.getItem(seenKey)) return; sessionStorage.setItem(seenKey,"1"); } catch {}
    const wrap=make("div","f90-newyear-ticket-wrap");
    wrap.innerHTML='<div class="f90-newyear-ticket" role="dialog" aria-modal="true" aria-labelledby="f90TicketTitle"><button type="button" class="f90-newyear-ticket-close" aria-label="إغلاق">×</button><div class="f90-ticket-topline">F90 CARD · NEW YEAR 2027</div><div class="f90-newyear-ticket-brand">F90 <span>CARD</span></div><div class="f90-ticket-headline">Happy New Year</div><div class="f90-newyear-ticket-year">2027</div><div class="f90-newyear-ticket-rule"></div><h2 id="f90TicketTitle">مفاجأة العام الجديد</h2><p>كل عام وأنتم بخير من عائلة F90 CARD</p><div class="f90-ticket-count-label">العد التنازلي حتى الساعة 1:00 صباحاً</div><div class="f90-ticket-countdown" dir="ltr"><span><b data-hours>00</b><small>ساعة</small></span><i>:</i><span><b data-minutes>00</b><small>دقيقة</small></span><i>:</i><span><b data-seconds>00</b><small>ثانية</small></span></div><div class="f90-newyear-ticket-stamp">F90<br>2027</div><a class="f90-ticket-visit" href="https://f90card.online/#/">الدخول إلى متجر F90 CARD <span>↗</span></a><small class="f90-ticket-note">تفاصيل المفاجآت تُعلن لاحقاً عبر الموقع الرسمي</small></div>';
    let ticker=null;
    const updateCountdown=()=>{
      const target=new Date(2027,0,1,1,0,0,0).getTime();
      const remaining=Math.max(0,target-Date.now());
      const h=wrap.querySelector("[data-hours]"),m=wrap.querySelector("[data-minutes]"),s=wrap.querySelector("[data-seconds]");
      if(!h||!m||!s)return;
      h.textContent=String(Math.floor(remaining/3600000)).padStart(2,"0");
      m.textContent=String(Math.floor(remaining%3600000/60000)).padStart(2,"0");
      s.textContent=String(Math.floor(remaining%60000/1000)).padStart(2,"0");
      if(remaining===0){wrap.querySelector(".f90-ticket-count-label").textContent="بدأت أجواء عام 2027";clearInterval(ticker);}
    };
    const close=()=>{clearInterval(ticker);wrap.remove();};
    wrap.querySelector(".f90-newyear-ticket-close").addEventListener("click",close);
    wrap.addEventListener("click",ev=>{if(ev.target===wrap)close();});
    const esc=ev=>{if(ev.key==="Escape"){close();document.removeEventListener("keydown",esc);}};
    document.addEventListener("keydown",esc);
    document.body.appendChild(wrap);
    updateCountdown();ticker=setInterval(updateCountdown,1000);
  }
  function init() {
    layer = make("div", "f90-seasonal-layer");
    layer.setAttribute("aria-hidden", "true");
    createPanel();
    draw();
    if (settings.popup) setTimeout(createTicket, 900);
    reduced.addEventListener?.("change", draw);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();