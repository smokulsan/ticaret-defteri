// KO GB fiyat okuyucu — site başına doğrulanmış ayarlar.
// Not: fiyatlar 1M içindir; ×100 = 1 GB.  {S}=Sunucu adı (Oracle), {s}=küçük harf (oracle)

export const AUTO_SITES=[
 {n:'KnightPin',h:'knightpin.com',api:true}, // KnightPin resmi API'den (parser'a gerek yok)
 {n:'OyunEks',h:'oyuneks.com',gb:{u:'https://oyuneks.com/knight-online-world/knight-online-goldbar-ko-gb',a:'{S} GB \\(1M\\) Knight Online Goldbar',buy:'SAT ([\\d.,]+) TL',sell:'\\bAL ([\\d.,]+) TL',stop:'GB \\(1?0?M\\)'}},
 {n:'KoPazar',h:'www.kopazar.com',gb:{u:'https://www.kopazar.com/knight-online-gold-bar',a:'{S} GB 1 Adet = 1 M',buy:'([\\d.,]+) TL Bize Sat',sell:'([\\d.,]+) TL Satın Al',stop:'GB 1 Adet'},cash:{u:'https://www.kopazar.com/knight-online-gold-bar',a:'Knight Online 400 Cash',re:'400 Cash ([\\d.,]+) TL'}},
 {n:'ByNoGame',h:'www.bynogame.com',gb:{u:'https://www.bynogame.com/tr/oyunlar/knight-online/gold-bar/{s}',a:'Knight Online {S} \\(1M\\) Gold Bar GB',buy:"([\\d.,]+) TL'den BİZE SAT",sell:'([\\d.,]+) TL ADET LİRA',ld:true,w:700},cash:{u:'https://www.bynogame.com/tr/oyunlar/knight-online/knight-online-premium-cash',a:'Knight Online 400 Cash',re:'([\\d.,]+) TRY'}},
 {n:'GameSatış',h:'www.gamesatis.com',gb:{u:'https://www.gamesatis.com/knight-online-goldbar',a:'{S} GB \\(1 M\\) \\d+\\. Server',buy:'Alış Fiyatı ([\\d.,]+) ₺',sell:'Satış Fiyatı ([\\d.,]+) ₺',stop:'GB \\(1 M\\) \\d+\\. Server'}},
 {n:'KlasGame',h:'www.klasgame.com',gb:{u:'https://www.klasgame.com/knight-online/gb-goldbar-premium-cash/{s}-gb-1m',a:'{S} GB - 1M 1\\.000\\.000 Coins',sell:'([\\d.,]+) ₺',buy:'Bize Sat ([\\d.,]+) ₺',stop:'Benzer Ürünler',w:1500}},
 {n:'Kabasakal Online',h:'kabasakalonline.com',gb:{u:'https://kabasakalonline.com/tr/knight-online/gb',a:'{S} {S} 1m',pair:'([\\d.,]+) ₺ ([\\d.,]+) ₺ Bize Sat'}},
 {n:'SonTeklif',h:'www.sonteklif.com',gb:{u:'https://www.sonteklif.com/knight-online-gb-c-2',a:'{S} GOLD BAR',buy:'BİZE SAT ([\\d.,]+)',sell:'SATIN AL ([\\d.,]+)',stop:'GOLD BAR',usd:true}},
 {n:'BursaGB',h:'www.bursagb.com',gb:{u:'https://www.bursagb.com/knight-online-gb-c-4',a:'{S} 1M Gold Bar',buy:'BİZE SAT ([\\d.,]+)',sell:'SATIN AL ([\\d.,]+)',stop:'Gold Bar',usd:true}},
 {n:'Item2Pin',h:'www.item2pin.com',gb:{u:'https://www.item2pin.com/tr/games/knight-online/knight-online-gold-bar',a:'Knight Online {S} Gold Bar',buy:'BIZE SAT ([\\d.,]+) ₺',sell:'SEPETE EKLE ([\\d.,]+) ₺',stop:'Gold Bar'}},
 {n:'Azoftek',h:'www.azoftek.com',gb:{u:'https://www.azoftek.com/knight-online-gb-c-7',a:'{S} 1M Gold Bar',buy:'BİZE SAT ([\\d.,]+)',sell:'SATIN AL ([\\d.,]+)',stop:'Gold Bar',usd:true}}
];

// Türkçe/İngilizce sayı biçimlerini güvenli çevir: 1.450 / 13,5 / 1.198,60 / 235,00 / 1,198.60
export function autoNum(s){
 s=String(s).trim();
 const c=s.lastIndexOf(','),d=s.lastIndexOf('.');
 if(c>-1&&d>-1) return c>d ? +s.replace(/\./g,'').replace(',','.') : +s.replace(/,/g,'');
 if(c>-1) return /^\d{1,3}(,\d{3})+$/.test(s) ? +s.replace(/,/g,'') : +s.replace(',','.');
 if(d>-1) return /^\d{1,3}(\.\d{3})+$/.test(s) ? +s.replace(/\./g,'') : +s;
 return +s;
}

export const autoRx=(p,S)=>new RegExp(p.split('{S}').join(String(S).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),'i');

// Metinden (rendered innerText) GB alış/satış çıkar. ×100 -> 1 GB TL.
export function autoParseGB(txt,g,S){
 const t=String(txt);
 const m=autoRx(g.a,S).exec(t);
 if(!m) return null;
 let seg=t.slice(m.index+m[0].length, m.index+m[0].length+(g.w||500));
 if(g.stop){ const k=seg.search(new RegExp(g.stop,'i')); if(k>=0) seg=seg.slice(0,k); }
 let buy=null, sell=null;
 if(g.pair){ const p=new RegExp(g.pair,'i').exec(seg); if(p){ buy=autoNum(p[1]); sell=autoNum(p[2]); } }
 else{
   const b=new RegExp(g.buy,'i').exec(seg), s=new RegExp(g.sell,'i').exec(seg);
   buy=b?autoNum(b[1]):null; sell=s?autoNum(s[1]):null;
 }
 const k=g.mult||100, ok=v=>(v&&isFinite(v)&&v>0)?+(v*k).toFixed(2):null;
 const r={sat:ok(sell), al:ok(buy)};
 return (r.sat||r.al)?r:null;
}

// JSON-LD'den "price" (genelde satış = sen alırken). Dizi/iç içe destekli.
export function ldPrice(html){
 const blocks=[...String(html).matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 for(const b of blocks){
   try{
     const o=JSON.parse(b);
     const arr=Array.isArray(o)?o:[o];
     for(const it of arr){
       const off=it.offers||(it['@graph']&&it['@graph'].find(x=>x.offers)?.offers);
       if(off){ const p=off.price||off.lowPrice; if(p) return autoNum(String(p)); }
     }
   }catch(e){}
 }
 return null;
}

export function autoParseCash(txt,c){
 const t=String(txt);
 const i=t.search(autoRx(c.a,''));
 if(i<0) return null;
 const m=new RegExp(c.re,'i').exec(t.slice(i,i+400));
 const v=m?autoNum(m[1]):0;
 return (v>0&&v<5000)?{paket:400,tl:v}:null;
}
