import { chromium } from "playwright";
import { readFileSync } from "fs";
import { createServer } from "http";
const html = readFileSync("./hiring-studio-demo.html","utf8");
const MARK='<header class="appbar';
const doc=`<!doctype html><html data-theme="light"><head><meta charset="utf-8">${html.split(MARK)[0]}</head><body>${MARK+html.split(MARK).slice(1).join(MARK)}</body></html>`;
const server=createServer((q,r)=>{r.writeHead(200,{"content-type":"text/html; charset=utf-8"});r.end(doc);});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port+"/";
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium-1194/chrome-linux/chrome"});
const p=await (await b.newContext({viewport:{width:1500,height:1000}})).newPage();
const errs=[];
p.on("pageerror",(e)=>errs.push("pageerror: "+e.message));
p.on("console",(m)=>{ if(m.type()==="error" && !/fonts\.(googleapis|gstatic)|ERR_CONNECTION/.test(m.text())) errs.push("console: "+m.text()); });
await p.goto(base,{waitUntil:"domcontentloaded"});
await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await p.reload({waitUntil:"domcontentloaded"});
await p.waitForTimeout(400);
let fails=0;
async function step(label, fn){ const n=errs.length; try{await fn()}catch(e){errs.push("STAP "+label+": "+e.message)} await p.waitForTimeout(180);
  const ne=errs.slice(n); if(ne.length)fails++; console.log((ne.length?"FAIL ":"ok   ")+label+(ne.length?" → "+ne.join(" | "):"")); }
const goHash=async(h)=>{await p.evaluate(x=>{location.hash=x},h); await p.waitForTimeout(280);};
const click=async(t)=>{await p.getByRole("button",{name:t,exact:false}).first().click(); await p.waitForTimeout(320);};

await step("nieuwe vacature via de wizard", async()=>{
  await goHash("#/nieuw");
  await p.fill('input[data-bind="wiz.publicTitle"]', "Senior Retail Data Analyst");
  await p.locator('input[data-bind="wiz.publicTitle"]').blur();
  await p.selectOption('select[data-bind="wiz.hiringManagerId"]',"u-floris");
  await p.waitForTimeout(200);
  await click("Volgende");
  await p.fill('input[data-bind="wiz.desiredStartDate"]', "2026-12-01");
  await p.locator('input[data-bind="wiz.desiredStartDate"]').blur();
  await p.fill('textarea[data-bind="wiz.profileBrief"]', "Ik zoek een data analist of data scientist met drie jaar retailervaring die zelfstandig een forecastvraagstuk bij de klant kan oppakken en het resultaat aan de commerciële kant kan uitleggen. Daarnaast wil ik dat deze persoon het datafundament in Azure helpt neerzetten.");
  await p.locator('textarea[data-bind="wiz.profileBrief"]').blur();
  await p.waitForTimeout(200);
  await click("Volgende"); await click("Vacature aanmaken");
  const h=await p.evaluate(()=>location.hash);
  if(!/\/aanvraag$/.test(h)) throw new Error("kwam niet op de aanvraag: "+h);
});
const NEW = await p.evaluate(()=>location.hash.split("/")[2]);

await step("stap 1 laat zien wat de tool uit de omschrijving opmaakt", async()=>{
  const t=await p.locator("#app").innerText();
  if(!/rolfamilie/i.test(t)) throw new Error("geen samenvatting van de invoer");
  if(!/Amsterdam/.test(t)) throw new Error("de vaste standplaats staat er niet");
  if(/Klantsegment|Nieuw of vervanging|Commerci/i.test(t)) throw new Error("een verwijderd veld staat er nog");
});

await step("alle velden op stap 1 achter elkaar invullen", async()=>{
  /* op een andere vacature, zodat de omschrijving van de nieuwe intact blijft */
  await goHash("#/vacature/v-managed/aanvraag");
  const binds=await p.evaluate(()=>Array.from(document.querySelectorAll("#app [data-bind]")).map(e=>({b:e.dataset.bind,t:e.tagName,ty:e.type})).filter(x=>x.b!=="session.user"));
  for(const f of binds){
    const el=p.locator('[data-bind="'+f.b+'"]').first();
    if(f.t==="SELECT"){ const opts=await el.locator("option").all(); if(opts.length>1) await el.selectOption(await opts[opts.length-1].getAttribute("value")); }
    else if(f.ty==="checkbox"){ await el.click(); }
    else if(f.ty==="date"){ await el.fill("2026-11-02"); }
    else if(f.ty==="number"){ await el.fill("6"); }
    else { await el.fill("Testwaarde"); }
    await p.waitForTimeout(60);
    if(!(await p.locator(".appbar").count())) throw new Error("pagina brak bij "+f.b);
  }
  await goHash("#/vacature/"+NEW+"/aanvraag");
});

await step("stap 2 stelt de rol voor uit de omschrijving", async()=>{
  await goHash("#/vacature/"+NEW+"/rol");
  const boxes=await p.locator('#app input[data-bind^="sel.expectations."]').all();
  if(!boxes.length) throw new Error("geen keuzelijst met taken");
  await boxes[0].click(); await p.waitForTimeout(250);
  await click("Zet de aangevinkte erin");
  const n=await p.locator("#app textarea").count();
  if(n<2) throw new Error("geen verwachtingen toegevoegd");
  const t=await p.locator("#app").innerText();
  if(/Wat maakt juist deze rol aantrekkelijk/i.test(t)) throw new Error("het verwijderde aantrekkelijkheidsblok staat er nog");
  if(!/Wat CGI biedt staat al vast/i.test(t)) throw new Error("de standaardisatie wordt niet uitgelegd");
});

await step("stap 3: taal met niveau, geen suggestieblok bovenaan", async()=>{
  await goHash("#/vacature/"+NEW+"/profiel");
  const t=await p.locator("#app").innerText();
  if(!/Nederlands/.test(t)||!/Engels/.test(t)) throw new Error("Nederlands en Engels staan niet standaard klaar");
  const first=(await p.locator("#app").innerText()).indexOf("Taal");
  const must=(await p.locator("#app").innerText()).indexOf("Must-haves (maximaal 5)");
  if(!(first>=0&&must>first)) throw new Error("must-haves staan niet onderaan");
  if(/Aandachtspunten voor de screen|Verdieping voor de gespreksleidraad|Type retailervaring/i.test(t)) throw new Error("verwijderde onderdelen staan er nog");
  if(!/Randstad/.test(t)) throw new Error("het vaste zoekgebied staat er niet");
});

await step("een taalniveau kiezen werkt", async()=>{
  const sels=await p.locator('#app select[data-bind*="profile.languages#"]').all();
  const lvl=sels.find? sels[0]:null;
  await p.locator('#app select[data-bind$=".level"]').first().selectOption("NATIVE");
  await p.waitForTimeout(300);
  const t=await p.locator("#app").innerText();
  if(!/Moedertaal/.test(t)) throw new Error("het gekozen niveau komt niet terug");
});

await step("must-have voorstellen overnemen", async()=>{
  const boxes=await p.locator('#app input[data-bind^="sel.mustHaves."]').all();
  if(!boxes.length) throw new Error("geen must-have voorstellen");
  await boxes[0].click(); await p.waitForTimeout(250);
  const box=p.locator('.subcard:has(input[data-bind^="sel.mustHaves."])').first();
  await box.getByRole("button",{name:"Geselecteerde toevoegen"}).click(); await p.waitForTimeout(350);
  const t=(await p.locator("#app").innerText()).toLowerCase();
  if(!/must-have 1/.test(t)) throw new Error("must-have niet toegevoegd");
});

await step("titelvoorstellen overnemen vult de zoektitels", async()=>{
  const boxes=await p.locator('#app input[data-bind^="sel.titles."]').all();
  if(!boxes.length) throw new Error("geen titelvoorstellen");
  await boxes[0].click(); await p.waitForTimeout(250);
  const box=p.locator('.subcard:has(input[data-bind^="sel.titles."])').first();
  await box.getByRole("button",{name:"Geselecteerde toevoegen"}).click(); await p.waitForTimeout(350);
  const val=await p.locator('#app input[data-bind$="profile.desiredCurrentTitles"]').first().inputValue();
  if(!val) throw new Error("de titels zijn niet gevuld");
});

await step("stap 4 vult zich en heeft per blok een aanpasknop", async()=>{
  await goHash("#/vacature/"+NEW+"/tekst");
  await p.waitForTimeout(500);
  const n=await p.locator(".adblock").count();
  if(n<5) throw new Error("slechts "+n+" blokken in de tekst");
  const btns=await p.locator('.adblock-head button:has-text("Aanpassen")').count();
  if(!btns) throw new Error("geen aanpasknop per blok");
});

await step("een blok aanpassen en weer sluiten", async()=>{
  await p.locator('.adblock-head button:has-text("Aanpassen")').first().click();
  await p.waitForTimeout(320);
  const ta=p.locator(".adblock.editing textarea").first();
  if(!(await ta.count())) throw new Error("geen tekstveld geopend");
  await ta.fill("Wil jij bij CGI het datafundament van twee retailers neerzetten?");
  await ta.blur(); await p.waitForTimeout(320);
  await p.getByRole("button",{name:"Klaar",exact:true}).first().click(); await p.waitForTimeout(320);
  const t=await p.locator(".jobtext").innerText();
  if(!/datafundament van twee retailers/.test(t)) throw new Error("de aanpassing staat niet in de tekst");
});

await step("stap 5 maakt het hele plan in één klik", async()=>{
  await goHash("#/vacature/"+NEW+"/plan");
  await click("Maak het hele plan");
  const t=await p.locator("#app").innerText();
  for(const s of ["De opdracht in het kort","Planning en deadlines","Wie zoeken we, en waar","Wat recruitment wekelijks doet","Waar recruitment op let","Funneldoelen"])
    if(!t.includes(s)) throw new Error("sectie ontbreekt: "+s);
  const got=await p.evaluate((id)=>{const v=DB.vacancies.find(x=>x.id===id);
    return {s:!!v.strategy,f:Object.keys(v.funnelTargets).length,sc:v.scorecard.length,li:!!v.linkedInStrategy,pl:!!v.plan.publishDate};}, NEW);
  if(!got.s||!got.f||!got.sc||!got.li||!got.pl) throw new Error("niet alles gemaakt: "+JSON.stringify(got));
});

await step("de drie documenten staan klaar", async()=>{
  for(const d of ["vacaturetekst","profiel","plan"]){
    await goHash("#/vacature/"+NEW+"/overdracht?doc="+d);
    const t=await p.locator(".paper").innerText();
    if(t.length<400) throw new Error(d+" is bijna leeg ("+t.length+")");
  }
});

await step("geen interne informatie in de publieke tekst", async()=>{
  await goHash("#/vacature/"+NEW+"/overdracht?doc=vacaturetekst");
  const t=(await p.locator(".paper").innerText()).toLowerCase();
  const brief=await p.evaluate((id)=>DB.vacancies.find(x=>x.id===id).need.profileBrief.slice(0,40).toLowerCase(),NEW);
  if(t.includes(brief)) throw new Error("de interne omschrijving staat in de publieke tekst");
});

await step("herladen bewaart het werk", async()=>{
  await p.reload({waitUntil:"domcontentloaded"}); await p.waitForTimeout(500);
  const ok=await p.evaluate((id)=>{const v=DB.vacancies.find(x=>x.id===id); return !!v && !!v.strategy && !!v.need.profileBrief;},NEW);
  if(!ok) throw new Error("na herladen is het werk weg");
});

await step("terugnavigeren tussen stappen blijft werken", async()=>{
  for(const t of ["aanvraag","rol","profiel","tekst","plan","overdracht","profiel","aanvraag"]){
    await goHash("#/vacature/"+NEW+"/"+t);
    if(!(await p.locator(".appbar").count())) throw new Error("pagina brak op "+t);
  }
});

console.log("");
console.log(fails? fails+" stap(pen) gefaald":"alle stappen ok");
await b.close(); server.close();
process.exit(fails?1:0);
