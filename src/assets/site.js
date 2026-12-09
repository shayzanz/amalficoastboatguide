(function(){
var KEY='acbg-consent';
function get(){try{return localStorage.getItem(KEY)}catch(e){return null}}
function set(v){try{localStorage.setItem(KEY,v)}catch(e){}}
var btn=document.querySelector('.menu-btn'),nav=document.getElementById('mainnav');
if(btn&&nav)btn.addEventListener('click',function(){var o=nav.classList.toggle('open');btn.setAttribute('aria-expanded',o)});
/* GetYourGuide widget, loaded only after consent */
var gygLoaded=false;
function loadGYG(){
  document.querySelectorAll('.gyg-wrap').forEach(function(w){
    if(w.dataset.done)return;w.dataset.done=1;
    var d=document.createElement('div');
    d.setAttribute('data-gyg-href','https://widget.getyourguide.com/default/activities.frame');
    d.setAttribute('data-gyg-locale-code',w.dataset.locale);
    d.setAttribute('data-gyg-widget','activities');
    d.setAttribute('data-gyg-number-of-items',w.dataset.n||'3');
    d.setAttribute('data-gyg-cmp',w.dataset.cmp||'');
    d.setAttribute('data-gyg-partner-id',window.GYG_PID);
    if(w.dataset.ids)d.setAttribute('data-gyg-tour-ids',w.dataset.ids);else d.setAttribute('data-gyg-q',w.dataset.q);
    var tpl=w.querySelector('template.viator-tpl');
    w.innerHTML='';w.appendChild(d);
    if(tpl){var v=document.createElement('div');v.className='viator-wrap';v.appendChild(tpl.content.cloneNode(true));w.appendChild(v);
      v.querySelectorAll('script').forEach(function(o){var n=document.createElement('script');for(var i=0;i<o.attributes.length;i++)n.setAttribute(o.attributes[i].name,o.attributes[i].value);n.text=o.text;o.replaceWith(n)})}
  });
  if(gygLoaded)return;gygLoaded=true;
  var s=document.createElement('script');s.async=true;s.defer=true;
  s.src='https://widget.getyourguide.com/dist/pa.umd.production.min.js';
  s.setAttribute('data-gyg-partner-id',window.GYG_PID);document.body.appendChild(s);
}
/* Google Analytics 4, loaded only after consent; no ads features */
var gaLoaded=false;
function gtag(){window.dataLayer.push(arguments)}
function loadGA(){
  if(gaLoaded||!window.GA4_ID)return;gaLoaded=true;
  window.dataLayer=window.dataLayer||[];window.gtag=gtag;
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
  gtag('js',new Date());
  gtag('config',window.GA4_ID,{allow_google_signals:false,allow_ad_personalization_signals:false});
  var s=document.createElement('script');s.async=true;
  s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(window.GA4_ID);
  document.head.appendChild(s);
}
function denyGA(){if(gaLoaded)gtag('consent','update',{analytics_storage:'denied'})}
function accept(){set('yes');hide();loadGYG();loadGA();if(gaLoaded)gtag('consent','update',{analytics_storage:'granted'})}
/* Track clicks on booking partner and WhatsApp links */
function partnerOf(h){
  if(/getyourguide\./i.test(h))return 'GetYourGuide';
  if(/viator\.com/i.test(h))return 'Viator';
  if(/wa\.me\//i.test(h))return 'WhatsApp';
  return null}
function trackLink(a){
  if(!gaLoaded)return;
  var h=a.href||'',p=partnerOf(h);if(!p)return;
  var cmp='';try{cmp=new URL(h).searchParams.get('cmp')||''}catch(x){}
  var box=a.closest('.card,article'),hd=(box&&box.querySelector('h2,h3'))||document.querySelector('h1');
  gtag('event',p==='WhatsApp'?'whatsapp_click':'affiliate_click',{
    partner:p,link_url:h.slice(0,500),link_text:(a.firstChild&&a.firstChild.textContent||'').trim().slice(0,100),campaign:cmp,
    tour_name:hd?(hd.textContent||'').trim().slice(0,100):'',page_lang:document.documentElement.lang,transport_type:'beacon'});
}
var banner=document.querySelector('.consent');
function hide(){if(banner)banner.hidden=true}
var c=get();
if(c==='yes'){loadGYG();loadGA()}else if(!c&&banner)banner.hidden=false;
document.addEventListener('click',function(e){
  var t=e.target;
  var a=t.closest('a[href]');if(a)trackLink(a);
  if(t.closest('.js-consent-yes'))accept();
  else if(t.closest('.js-consent-no')){set('no');hide();denyGA()}
  else if(t.closest('.js-gyg-accept'))accept();
  else if(t.closest('.js-consent-reset')){e.preventDefault();try{localStorage.removeItem(KEY)}catch(x){}if(banner)banner.hidden=false}
});
/* Comparator: filter and sort the server-rendered cards */
var form=document.getElementById('filters'),out=document.getElementById('results'),count=document.getElementById('count');
if(form&&out){
  var cards=[].slice.call(out.querySelectorAll('.card')),tpl=count?count.textContent.replace(/^\d+\s*/,''):'';
  function render(){
    var f=new FormData(form),from=f.get('from'),type=f.get('type'),dur=f.get('dur'),sort=f.get('sort'),n=0;
    cards.forEach(function(c){var d=c.dataset,ok=true;
      if(from&&d.from.split(' ').indexOf(from)<0)ok=false;
      if(type==='private'&&d.private!=='1')ok=false;if(type==='shared'&&d.private==='1')ok=false;
      if(dur&&+d.h>+dur)ok=false;
      if(f.get('capri')&&d.capri!=='1')ok=false;if(f.get('grotto')&&d.grotto!=='1')ok=false;if(f.get('kids')&&d.kids!=='1')ok=false;
      c.hidden=!ok;if(ok)n++});
    cards.slice().sort(function(a,b){
      if(sort==='price')return a.dataset.price-b.dataset.price;
      if(sort==='dur')return a.dataset.h-b.dataset.h;return b.dataset.score-a.dataset.score}).forEach(function(c){out.appendChild(c)});
    var first=null;cards.forEach(function(c){c.classList.remove('is-top')});
    if(sort==='score'&&!from&&!type){first=out.querySelector('.card:not([hidden])');if(first)first.classList.add('is-top')}
    if(count)count.textContent=n+' '+tpl;
  }
  form.addEventListener('change',render);
  var s=document.getElementById('search');
  if(s)s.addEventListener('submit',function(e){e.preventDefault();
    ['from','type'].forEach(function(k){form.elements[k].value=s.elements[k].value});render();
    document.getElementById('compare').scrollIntoView({behavior:'smooth'})});
}
/* Tour photo gallery from the Viator Partner API (via our Worker); keeps the stock photo if anything fails */
var tb=document.querySelector('.tour-banner[data-vq]');
if(tb&&window.fetch){
  fetch('/api/viator/photos?q='+encodeURIComponent(tb.dataset.vq)+'&lang='+tb.dataset.lang).then(function(r){return r.ok?r.json():null}).then(function(d){
    var ph=d&&d.photos||[];if(ph.length<3)return;
    var g=document.createElement('div');g.className='gal';
    ph.slice(0,5).forEach(function(p,i){
      var a=document.createElement(p.url?'a':'div');
      if(p.url){a.href=p.url;a.target='_blank';a.rel='sponsored nofollow noopener'}
      var im=document.createElement('img');im.src=p.src;im.alt=p.title||'';im.loading=i?'lazy':'eager';im.decoding='async';
      a.appendChild(im);g.appendChild(a)});
    g.classList.add('gal-'+Math.min(ph.length,5));
    tb.replaceWith(g);
  }).catch(function(){});
}
/* Card thumbnails: swap the stock photo for a real tour photo from the Viator API when the card scrolls near; keeps the stock photo if anything fails */
var cims=document.querySelectorAll('.card-img[data-vq]');
if(cims.length&&window.fetch){
  var reqs={};
  var getPh=function(q,lang){var k=q+'|'+lang;if(!reqs[k])reqs[k]=fetch('/api/viator/photos?q='+encodeURIComponent(q)+'&lang='+lang).then(function(r){return r.ok?r.json():null}).then(function(d){return d&&d.photos||[]}).catch(function(){return[]});return reqs[k]};
  var swap=function(el){getPh(el.dataset.vq,el.dataset.lang).then(function(ph){
    var p=ph[0];if(!p||!p.src)return;
    var im=new Image();im.onload=function(){el.style.backgroundImage='url("'+p.src.replace(/"/g,'%22')+'")';el.classList.add('vimg')};im.src=p.src})};
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);swap(e.target)}})},{rootMargin:'300px'});
    cims.forEach(function(el){io.observe(el)});
  }else{cims.forEach(swap)}
}
/* Real traveller reviews from the Viator API (via our Worker), shown on hover or tap of the score badge.
   Loaded by JS only and served from /api/ (blocked in robots.txt), as Viator requires; nothing shows if the API returns nothing. */
var rvs=document.querySelectorAll('.rv[data-rq]');
if(rvs.length&&window.fetch){
  var RT={
    en:{n:'reviews',h:'Traveller reviews of',all:'Read all reviews',tr:'Translated',src:'Reviews from',lbl:'Show traveller reviews'},
    it:{n:'recensioni',h:'Recensioni dei viaggiatori per',all:'Leggi tutte le recensioni',tr:'Tradotta',src:'Recensioni da',lbl:'Mostra le recensioni dei viaggiatori'},
    es:{n:'opiniones',h:'Opiniones de viajeros sobre',all:'Leer todas las opiniones',tr:'Traducida',src:'Opiniones de',lbl:'Ver opiniones de viajeros'},
    de:{n:'Bewertungen',h:'Bewertungen von Reisenden zu',all:'Alle Bewertungen lesen',tr:'Übersetzt',src:'Bewertungen von',lbl:'Bewertungen von Reisenden anzeigen'},
    fr:{n:'avis',h:'Avis de voyageurs sur',all:'Lire tous les avis',tr:'Traduit',src:'Avis de',lbl:'Voir les avis de voyageurs'}};
  var PN={VIATOR:'Viator',TRIPADVISOR:'Tripadvisor'};
  var rreq={};
  var getRv=function(q,lang){var k=q+'|'+lang;if(!rreq[k])rreq[k]=fetch('/api/viator/reviews?q='+encodeURIComponent(q)+'&lang='+lang).then(function(r){return r.ok?r.json():null}).catch(function(){return null});return rreq[k]};
  var mk=function(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
  var stars=function(r){var e=mk('span','rv-stars');e.setAttribute('aria-label',r+'/5');e.textContent='★★★★★'.slice(0,Math.round(r))+'☆☆☆☆☆'.slice(0,5-Math.round(r));return e};
  var withCmp=function(u,c){try{var x=new URL(u);if(c)x.searchParams.set('campaign',c);return x.toString()}catch(e){return u}};
  var openRv=null;
  var cardOf=function(el){return el.closest('.card')};
  var close=function(){if(openRv){var c=cardOf(openRv);if(c)c.classList.remove('rv-on');openRv.classList.remove('open');openRv.querySelector('.rv-sum').setAttribute('aria-expanded','false');openRv=null}};
  var open=function(el){if(openRv&&openRv!==el)close();openRv=el;var c=cardOf(el);if(c)c.classList.add('rv-on');el.classList.add('open');el.querySelector('.rv-sum').setAttribute('aria-expanded','true')};
  var build=function(el){getRv(el.dataset.rq,el.dataset.lang).then(function(d){
    var p=d&&d.product;if(!p||!p.count||!p.rating||!p.url)return;
    var T=RT[el.dataset.lang]||RT.en,loc=document.documentElement.lang||'en',href=withCmp(p.url,el.dataset.cmp);
    var prov=(p.providers||['VIATOR']).map(function(x){return PN[x]||x}).join(', ');
    var b=mk('button','rv-sum');b.type='button';b.setAttribute('aria-expanded','false');b.setAttribute('aria-label',T.lbl);
    b.appendChild(mk('span','rv-star','★'));b.appendChild(mk('strong',null,p.rating.toFixed(1)));
    b.appendChild(mk('span',null,' ('+p.count.toLocaleString(loc)+' '+T.n+')'));b.appendChild(mk('small','rv-prov',T.src+' '+prov));
    var pop=mk('div','rv-pop');pop.setAttribute('data-nosnippet','');pop.setAttribute('role','dialog');pop.setAttribute('aria-label',T.h+' '+p.title);
    var hd=mk('p','rv-h');hd.appendChild(document.createTextNode(T.h+' '));
    var ta=mk('a',null,p.title);ta.href=href;ta.target='_blank';ta.rel='sponsored nofollow noopener';hd.appendChild(ta);pop.appendChild(hd);
    var sm=mk('p','rv-score');sm.appendChild(stars(p.rating));sm.appendChild(mk('strong',null,' '+p.rating.toFixed(1)+'/5'));sm.appendChild(mk('span',null,' · '+p.count.toLocaleString(loc)+' '+T.n));pop.appendChild(sm);
    (d.reviews||[]).slice(0,2).forEach(function(r){
      var q=mk('blockquote','rv-item');var top=mk('p','rv-top');top.appendChild(stars(r.rating));
      if(r.title)top.appendChild(mk('strong',null,' '+r.title));q.appendChild(top);
      q.appendChild(mk('p','rv-text',r.text));
      var dt='';try{if(r.date)dt=new Date(r.date+'T12:00:00Z').toLocaleDateString(loc,{month:'short',year:'numeric'})}catch(e){}
      q.appendChild(mk('p','rv-who',[r.name,dt,PN[r.provider]||r.provider,r.translated?T.tr:''].filter(Boolean).join(' · ')));
      pop.appendChild(q)});
    var ft=mk('p','rv-ft');var al=mk('a','rv-all',T.all+' →');al.href=href;al.target='_blank';al.rel='sponsored nofollow noopener';ft.appendChild(al);
    ft.appendChild(mk('span','rv-src',T.src+' '+prov));pop.appendChild(ft);
    el.appendChild(b);el.appendChild(pop);el.classList.add('has-rv');
    var t=null,fine=window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches;
    if(fine){
      el.addEventListener('mouseenter',function(){clearTimeout(t);open(el)});
      el.addEventListener('mouseleave',function(){t=setTimeout(function(){if(openRv===el)close()},250)});
    }
    b.addEventListener('click',function(e){e.stopPropagation();if(openRv===el&&!fine)close();else open(el)});
    el.querySelector('.sc,.score-big').addEventListener('click',function(e){e.stopPropagation();if(openRv===el&&!fine)close();else open(el)});
  })};
  document.addEventListener('click',function(e){if(openRv&&!openRv.contains(e.target))close()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  if('IntersectionObserver' in window){
    var rio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){rio.unobserve(e.target);build(e.target)}})},{rootMargin:'300px'});
    rvs.forEach(function(el){rio.observe(el)});
  }else{rvs.forEach(build)}
}
/* Route map */
var m=document.getElementById('map');
if(m&&window.L){
  var pts=JSON.parse(m.dataset.route),ll=pts.map(function(p){return[p[0],p[1]]});
  m.innerHTML='';var map=L.map(m,{scrollWheelZoom:false});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  L.polyline(ll,{color:'#e76f51',weight:4,dashArray:'8 8'}).addTo(map);
  var seen={};pts.forEach(function(p){if(p[2]&&!seen[p[2]]){seen[p[2]]=1;L.circleMarker([p[0],p[1]],{radius:7,color:'#0b4f6c',fillColor:'#fff',fillOpacity:1,weight:3}).addTo(map).bindTooltip(p[2])}});
  map.fitBounds(L.latLngBounds(ll),{padding:[20,20]});
}
})();
