(() => {
 const button=document.getElementById("f90SnowToggle");
 if(!button)return;
 button.addEventListener("click",()=>{
  const paused=document.body.classList.toggle("f90-snow-paused");
  button.setAttribute("aria-pressed",String(paused));
  button.querySelector("[data-snow-label]").textContent=paused?"إيقاف الثلج":"تشغيل الثلج";
  button.setAttribute("aria-label",paused?"تشغيل تأثير الثلج":"إيقاف تأثير الثلج");
 });
})();