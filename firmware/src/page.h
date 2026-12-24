// The remote page served by the box. Birdshield look, no outside resources.
#pragma once
#include <pgmspace.h>

static const char PAGE[] PROGMEM = R"HTML(<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<title>Nomad C2 Pilot</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{background:#0b0b0a;color:#f5f3ef;font:16px/1.4 -apple-system,"Segoe UI",system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;padding:18px 18px calc(18px + env(safe-area-inset-bottom));max-width:520px;margin:0 auto;touch-action:manipulation;-webkit-user-select:none;user-select:none}
header{display:flex;justify-content:space-between;align-items:baseline;font-weight:600;font-size:19px}
#mode{font-size:15px;color:#a8a49d}
main{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;font-variant-numeric:tabular-nums}
#course{font-size:clamp(80px,28vw,140px);font-weight:350;letter-spacing:-.04em;line-height:1}
.sub{color:#a8a49d}
#message{min-height:24px;color:#ff6f59;text-align:center}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
button{font:inherit;color:inherit;background:#1f1e1b;border:1px solid #33312d;border-radius:18px;height:84px;font-size:30px;font-weight:350;-webkit-tap-highlight-color:transparent}
button:active{background:#33312d}
button:disabled{opacity:.3}
#auto{font-size:22px;font-weight:600;border-color:#ffb838;color:#ffb838}
#standby{font-size:26px;font-weight:600;background:#ff6f59;border:0;color:#1a1816;height:104px}
</style></head><body>
<header><span>Nomad C2</span><span id="mode">Connecting</span></header>
<main>
<div class="sub" id="label">Heading</div>
<div id="course">–</div>
<div class="sub" id="detail">&nbsp;</div>
</main>
<div id="message"></div>
<div class="row"><button data-k="m1">−1°</button><button data-k="p1">+1°</button></div>
<div class="row"><button data-k="m10">−10°</button><button data-k="p10">+10°</button></div>
<button id="auto" data-k="auto">Auto</button>
<button id="standby" data-k="standby">Standby</button>
<script>
const $=id=>document.getElementById(id),deg=v=>String(v).padStart(3,"0")+"°";
const NAMES={standby:"Standby",auto:"Auto",wind:"Wind",track:"Track"};
let timer;
function say(t){$("message").textContent=t;clearTimeout(timer);if(t)timer=setTimeout(()=>say(""),4000)}
function paint(s){
  const on=s&&s.pilot,steering=on&&s.mode!=="standby";
  $("mode").textContent=!s?"No link to box":on?NAMES[s.mode]:"Pilot not heard";
  $("label").textContent=steering?"Set course":"Heading";
  $("course").textContent=on?deg(steering?s.course:s.heading):"–";
  $("detail").textContent=steering?"Heading "+deg(s.heading):on?"Magnetic":"\u00a0";
  for(const b of document.querySelectorAll("button")){
    const k=b.dataset.k;
    b.disabled=k!=="standby"&&!(on&&(k==="auto"||s.mode==="auto"));
  }
}
async function call(url,opt){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),2500);
  try{return await fetch(url,{...opt,signal:c.signal,cache:"no-store"})}finally{clearTimeout(t)}
}
async function poll(){
  try{paint(await(await call("/state")).json())}catch(e){paint(null)}
  setTimeout(poll,700);
}
for(const b of document.querySelectorAll("button"))b.onclick=async()=>{
  try{
    const r=await call("/key?k="+b.dataset.k,{method:"POST",headers:{"X-Nomad":"1"}});
    say(r.ok?"":await r.text());
  }catch(e){say("No answer from the box. Check the pilot.")}
};
paint(null);poll();
</script></body></html>)HTML";
