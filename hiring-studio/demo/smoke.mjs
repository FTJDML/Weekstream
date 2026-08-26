import { chromium } from "playwright";
import { readFileSync } from "fs";
const html = readFileSync("./hiring-studio-demo.html","utf8");
const MARK='<header class="appbar';
const doc=`<!doctype html><html data-theme="light"><head><meta charset="utf-8">${html.split(MARK)[0]}</head><body>${MARK+html.split(MARK).slice(1).join(MARK)}</body></html>`;
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium-1194/chrome-linux/chrome"});
const p=await (await b.newContext({viewport:{width:1500,height:1000}})).newPage();
const errs=[];
p.on("pageerror",(e)=>errs.push("pageerror: "+e.message));
p.on("console",(m)=>{ if(m.type()==="error" && !/fonts\.(googleapis|gstatic)|ERR_CONNECTION/.test(m.text())) errs.push("console: "+m.text()); });
await p.setContent(doc,{waitUntil:"domcontentloaded"});
await p.waitForTimeout(400);
const routes=["#/vacatures","#/beheer",
 "#/vacature/v-data-ai/aanvraag","#/vacature/v-data-ai/rol","#/vacature/v-data-ai/profiel",
 "#/vacature/v-data-ai/tekst","#/vacature/v-data-ai/plan",
 "#/vacature/v-data-ai/overdracht?doc=vacaturetekst","#/vacature/v-data-ai/overdracht?doc=profiel","#/vacature/v-data-ai/overdracht?doc=plan",
 "#/vacature/v-architect/aanvraag","#/vacature/v-architect/rol","#/vacature/v-architect/profiel","#/vacature/v-architect/tekst","#/vacature/v-architect/plan",
 "#/vacature/v-managed/aanvraag","#/vacature/v-managed/rol","#/vacature/v-managed/profiel","#/vacature/v-managed/tekst","#/vacature/v-managed/plan"];
for(const r of routes){
  const before=errs.length;
  await p.evaluate((h)=>{location.hash=h;},r); await p.waitForTimeout(260);
  const n=(await p.locator("#app").innerText()).length;
  console.log((errs.length>before?"FAIL ":"ok   ")+r+"  ("+n+" tekens)"+(errs.length>before?" → "+errs.slice(before).join(" | "):""));
}
await b.close();
console.log(errs.length? errs.length+" fout(en)":"geen fouten");
