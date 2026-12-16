// KO Ticaret Defteri fiyat toplayıcı — GitHub Actions'ta her 10 dk, docs/prices.json yazar.
// KnightPin: resmi ücretsiz API (garanti). Diğer siteler: Playwright render + parser.
// Ayrıca docs/debug.json'a teşhis yazar (hangi site neden okunamadı).
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { AUTO_SITES, autoParseGB, autoParseCash, ldPrice, autoNum } from './parser.mjs';

const SERVER = process.env.KO_SERVER || 'Oracle';
const NAV_TIMEOUT = 40000;

async function getUSDTRY(){
  try{
    // Open exchange rate (free, no key needed)
    const r=await fetch('https://open.er-api.com/v6/latest/USD').then(r=>r.json());
    if(r&&r.rates&&r.rates.TRY) return r.rates.TRY;
  }catch(e){ log('USD/TRY hata:', e.message); }
  return 36; // fallback yaklaşık
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
function log(...a){ console.log('[scrape]', ...a); }

async function knightpinAll(){
  try{
    const j = await fetch('https://knightpin.com/ajax/gold-price-api.php?format=raw',{headers:{'cache-control':'no-cache'}}).then(r=>r.json());
    if(!j || !j.servers) return null;
    const all = {};
    j.servers.forEach(s=>{ all[s.server_name] = { sell: Math.round(s.sell_price*100), buy: Math.round(s.buy_price*100) }; });
    return { all, generated_at: j.generated_at };
  }catch(e){ log('KnightPin API hata:', e.message); return null; }
}
async function knightpinCash(){
  try{
    const h = await fetch('https://knightpin.com/satin-al/knight-online-cash/ko-400-cash').then(r=>r.text());
    const p = ldPrice(h); if(p && p>0 && p<5000) return { paket:400, tl:p, site:'KnightPin' };
    const m = h.match(/"price"\s*:\s*"?([\d.,]+)"?/); if(m){ const v=autoNum(m[1]); if(v>0&&v<5000) return {paket:400,tl:v,site:'KnightPin'}; }
  }catch(e){ log('KnightPin cash hata:', e.message); }
  return null;
}

async function readSite(browser, site, server){
  const g = site.gb; if(!g) return null;
  const url = g.u.replace('{s}', server.toLowerCase());
  const page = await browser.newPage({ userAgent: UA, locale:'tr-TR' });
  const dbg = { site:site.n, url, nav:null, hasServer:false, snippet:'', found:null, error:null };
  try{
    let resp=null;
    try{ resp = await page.goto(url, { waitUntil:'networkidle', timeout:NAV_TIMEOUT }); }
    catch(e){ resp = await page.goto(url, { waitUntil:'domcontentloaded', timeout:NAV_TIMEOUT }).catch(()=>null); }
    dbg.nav = resp ? resp.status() : 'no-response';
    await page.waitForTimeout(2000);
    const text = (await page.evaluate(()=>document.body.innerText||'')).replace(/\s+/g,' ');
    const rx = new RegExp(server,'i'); const si = text.search(rx);
    dbg.hasServer = si>=0;
    dbg.snippet = (si>=0 ? text.slice(si, si+200) : ('[BAŞ] '+text.slice(0,200)));
    let res = autoParseGB(text, g, server);
    if(g.ld){
      const html = await page.content();
      const lp = ldPrice(html);
      if(lp){ const sat=+(lp*(g.mult||100)).toFixed(2); res=res||{sat:null,al:null}; if(!res.sat) res.sat=sat; dbg.ld=lp; }
    }
    dbg.found = res;
    if(res && (res.sat||res.al)){ log(site.n, JSON.stringify(res)); return { result:{ site:site.n, satis:res.sat, alis:res.al }, dbg }; }
    dbg.error='okunamadı (parse)';
    log(site.n, 'okunamadı', 'nav='+dbg.nav, 'server='+dbg.hasServer);
    return { result:{ site:site.n, satis:null, alis:null }, dbg };
  }catch(e){
    dbg.error='hata: '+e.message;
    log(site.n, 'HATA', e.message);
    return { result:{ site:site.n, satis:null, alis:null }, dbg };
  }finally{ await page.close().catch(()=>{}); }
}

async function main(){
  const kp = await knightpinAll();
  const cash = await knightpinCash();
  const usdtry = await getUSDTRY();
  log('USD/TRY kur:', usdtry);
  const browser = await chromium.launch({ args:['--no-sandbox','--disable-dev-shm-usage'] });
  const sites = [], debug = [];

  if(kp && kp.all[SERVER]) sites.push({ site:'KnightPin', satis:kp.all[SERVER].sell, alis:kp.all[SERVER].buy });
  debug.push({ site:'KnightPin', via:'API', ok:!!(kp&&kp.all[SERVER]) });

  for(const s of AUTO_SITES){
    if(s.api) continue;
    const r = await readSite(browser, s, SERVER);
    if(r){
      // USD cinsinden fiyat veren siteler → TL'ye çevir
      if(s.gb && s.gb.usd && r.result){
        if(r.result.satis) r.result.satis = Math.round(r.result.satis * usdtry);
        if(r.result.alis)  r.result.alis  = Math.round(r.result.alis  * usdtry);
        r.result.cur_orig = 'USD';
        r.result.usdtry = usdtry;
      }
      sites.push(r.result); debug.push(r.dbg);
    }
  }
  await browser.close();

  const valid = sites.filter(s=>s.satis||s.alis);
  const gen = new Date().toISOString();
  const out = {
    generated_at: gen, server: SERVER, sites: valid,
    knightpin_all: kp ? kp.all : null,
    cash: cash || { paket:400, tl:237.5, site:'varsayılan' },
    note: 'Fiyatlar 1 GB içindir (TL). satis=sen alırken, alis=sen satarken.'
  };
  mkdirSync(new URL('../docs/', import.meta.url), {recursive:true});
  writeFileSync(new URL('../docs/prices.json', import.meta.url), JSON.stringify(out, null, 2));
  writeFileSync(new URL('../docs/debug.json', import.meta.url), JSON.stringify({ generated_at:gen, server:SERVER, sites:debug }, null, 2));
  log('YAZILDI · geçerli', valid.length, '/ toplam', debug.length);
}
main().catch(e=>{ console.error('FATAL', e); process.exit(1); });
