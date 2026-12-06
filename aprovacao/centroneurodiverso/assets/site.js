(function(){var d=document,h=d.documentElement,ls=window.localStorage;
function salvar(){try{ls.setItem('cnd_aces',JSON.stringify({e:h.classList.contains('escuro'),c:h.classList.contains('contraste'),d:h.classList.contains('dislexia'),f:h.style.getPropertyValue('--fs')||''}))}catch(e){}}
function marcar(){d.querySelectorAll('[data-aces]').forEach(function(b){var k=b.getAttribute('data-aces');if(k==='fonte')return;b.setAttribute('aria-pressed',h.classList.contains(k)?'true':'false')})}
d.addEventListener('click',function(ev){var b=ev.target.closest('[data-aces]');if(b){var k=b.getAttribute('data-aces');
 if(k==='fonte'){var v=parseFloat(h.style.getPropertyValue('--fs')||1);v=v>=1.2?1:+(v+.1).toFixed(1);h.style.setProperty('--fs',v);b.setAttribute('aria-label','A+ aumentar o texto, agora '+Math.round(v*100)+'%')}
 else h.classList.toggle(k);marcar();salvar();return}
 var a=ev.target.closest('a[href*="wa.me"]');if(a){window.dataLayer=window.dataLayer||[];window.dataLayer.push({event:'whatsapp_click',wa_origem:a.getAttribute('data-wa')||'',pagina:location.pathname})}
 var t=ev.target.closest('a[href^="tel:"]');if(t){window.dataLayer=window.dataLayer||[];window.dataLayer.push({event:'telefone_click',pagina:location.pathname})}
 var m=ev.target.closest('[data-mapa]');if(m){var f=d.createElement('iframe');f.src=m.getAttribute('data-mapa');f.title='Mapa do Centro Neurodiverso';f.loading='lazy';f.referrerPolicy='no-referrer-when-downgrade';m.parentNode.appendChild(f);m.remove()}
});
marcar();
/* consentimento LGPD + Tag Manager só depois do aceite */
var GTM='GTM-XXXX',ck=d.getElementById('cook');
function gtm(){if(window.__gtm||GTM.indexOf('XXXX')>0)return;window.__gtm=1;window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});var s=d.createElement('script');s.async=1;s.src='https://www.googletagmanager.com/gtm.js?id='+GTM;d.head.appendChild(s)}
function quando(){var ok=0;function v(){if(ok)return;ok=1;gtm()}['scroll','pointerdown','keydown','touchstart'].forEach(function(e){addEventListener(e,v,{once:true,passive:true})});setTimeout(v,4000)}
var c=null;try{c=ls.getItem('cnd_cookies')}catch(e){}
if(c==='sim')quando();else if(!c&&ck)ck.classList.add('on');
d.addEventListener('click',function(ev){var b=ev.target.closest('[data-cookie]');if(!b)return;var v=b.getAttribute('data-cookie');try{ls.setItem('cnd_cookies',v)}catch(e){}ck.classList.remove('on');if(v==='sim')gtm()});
})();