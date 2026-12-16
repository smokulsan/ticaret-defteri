// KO Pazar fiyat toplayıcı — GitHub Actions'ta her 10 dk çalışır, docs/prices.json yazar.
// KnightPin: resmi ücretsiz API (garanti). Diğer siteler: Playwright ile render + parser.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { AUTO_SITES, autoParseGB, autoParseCash, ldPrice, autoNum } from './parser.mjs';

const SERVER = process.env.KO_SERVER || 'Oracle';      // ana sunucu
const OUT    = process.env.KO_OUT    || '../docs/prices.json';
const NAV_TIMEOUT = 35000;

function log(...a){ console.log('[scrape]', ...a); }

// ---- KnightPin resmi API (tüm sunucular) ----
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

// ---- Bir satıcı sitesini render edip oku ----
async function readSite(browser, site, server){
  const g = site.gb; if(!g) return null;
  const url = g.u.replace('{s}', server.toLowerCase());
  const page = await browser.newPage({ userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36' });
  try{
    await page.goto(url, { waitUntil:'networkidle', timeout:NAV_TIMEOUT }).catch(()=>page.goto(url,{waitUntil:'domcontentloaded',timeout:NAV_TIMEOUT}));
    await page.waitForTimeout(1500);
    const text = (await page.evaluate(()=>document.body.innerText||'')).replace(/\s+/g,' ');
    let res = autoParseGB(text, g, server);
    // ByNoGame vb: satışı JSON-LD'den tamamla
    if(g.ld){
      const html = await page.content();
      const lp = ldPrice(html);
      if(lp){ const sat = +(lp*(g.mult||100)).toFixed(2); res = res||{sat:null,al:null}; if(!res.sat) res.sat = sat; }
    }
    if(res && (res.sat||res.al)) { log(site.n, JSON.stringify(res)); return { site:site.n, satis:res.sat, alis:res.al }; }
    log(site.n, 'okunamadı');
    return { site:site.n, satis:null, alis:null, error:'okunamadı' };
  }catch(e){
    log(site.n, 'hata:', e.message);
    return { site:site.n, satis:null, alis:null, error:e.message };
  }finally{
    await page.close().catch(()=>{});
  }
}

async function main(){
  const kp = await knightpinAll();
  const cash = await knightpinCash();

  const browser = await chromium.launch({ args:['--no-sandbox','--disable-dev-shm-usage'] });
  const sites = [];

  // KnightPin satırı API'den
  if(kp && kp.all[SERVER]) sites.push({ site:'KnightPin', satis:kp.all[SERVER].sell, alis:kp.all[SERVER].buy });

  // Diğer siteler sırayla (paralel yükü düşürmek için)
  for(const s of AUTO_SITES){
    if(s.api) continue; // KnightPin
    const r = await readSite(browser, s, SERVER);
    if(r) sites.push(r);
  }
  await browser.close();

  // En az bir geçerli fiyatı olan siteler
  const valid = sites.filter(s=>s.satis||s.alis);

  const out = {
    generated_at: new Date().toISOString(),
    server: SERVER,
    sites: valid,
    knightpin_all: kp ? kp.all : null,
    cash: cash || { paket:400, tl:237.5, site:'varsayılan' },
    source: 'knightpin API + satıcı siteleri (render)',
    note: 'Fiyatlar 1 GB içindir (TL). satis=sen alırken, alis=sen satarken.'
  };
  try{ mkdirSync(new URL('../docs/', import.meta.url), {recursive:true}); }catch(e){}
  writeFileSync(new URL(OUT, import.meta.url), JSON.stringify(out, null, 2));
  log('YAZILDI', OUT, '·', valid.length, 'site ·', SERVER);
  // en yüksek alıcı özeti
  const al = valid.filter(s=>s.alis);
  if(al.length){ const best = al.reduce((a,b)=>b.alis>a.alis?b:a); log('En yüksek alıcı:', best.site, best.alis); }
}

main().catch(e=>{ console.error('FATAL', e); process.exit(1); });
