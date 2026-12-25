/* Visits and events, shared by every page. Live domain only, no cookies, no recordings, no personal details.
   Page views go to Vercel Web Analytics and PostHog; custom events (track) go to PostHog, as Vercel records those on Pro only.
   ?notrack stops counting this device, ?notrack=off starts again. Add ?debug locally to see events in the console. */
(function(){
  var live=/(^|\.)isomaker\.club$/.test(location.hostname), debug=/[?&]debug\b/.test(location.search), m=location.search.match(/[?&]notrack(?:=([^&]*))?(?=&|$)/), off=false;
  try{ if(m){ if(m[1]==='off') localStorage.removeItem('isomaker.notrack'); else localStorage.setItem('isomaker.notrack','1'); } off=!!localStorage.getItem('isomaker.notrack'); }catch(e){ off=!!m && m[1]!=='off'; }
  // never pass names, emails or other personal details
  window.track=function(name,data){ try{ if(live && !off) window.posthog.capture(name,data||{}); else if(debug || window.trackDebug) console.log('[track]',name,JSON.stringify(data||{})); }catch(e){} };
  if(debug) window.trackDebug=true;   // the address bar drops the query later
  if(m) addEventListener('load',function(){ var n=document.createElement('div'); n.setAttribute('role','status'); n.textContent= off? 'Your visits aren\u2019t counted on this device' : 'Your visits are counted again on this device';
    n.style.cssText='position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:99;padding:12px 18px;border-radius:12px;background:#242D43;color:#fff;font:500 14px Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,20,.5);max-width:calc(100vw - 32px)'; document.body.appendChild(n); setTimeout(function(){ n.remove(); },5000); });
  if(!live || off) return;
  window.va = window.va || function(){ (window.vaq = window.vaq || []).push(arguments); };
  var vs=document.createElement('script'); vs.defer=true; vs.src='/_vercel/insights/script.js'; document.head.appendChild(vs);
  // the app tidies the address before PostHog has loaded, so the first page view keeps the address people arrived at
  var landed={ url:location.href, path:location.pathname };
  // PostHog's own loader, unchanged
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  posthog.init('phc_xds42VNbdqA5swdwV7Sj6gvHfJg4bCdJu7hdf2snFvFF',{   // a public key: it can only send events
    api_host:'https://us.i.posthog.com', cookieless_mode:'always', person_profiles:'never', capture_pageview:'history_change', capture_pageleave:true,
    autocapture:false, rageclick:false, capture_dead_clicks:false, capture_performance:false, disable_session_recording:true, disable_surveys:true, advanced_disable_flags:true,
    // people's referral codes stay out of the stats
    before_send:function(ev){ var p=ev && ev.properties; if(p && landed && ev.event==='$pageview'){ p.$current_url=landed.url; p.$pathname=landed.path; landed=null; } if(p) for(var k in p) if(typeof p[k]==='string' && /[?&]ref=/.test(p[k])) p[k]=p[k].replace(/([?&])ref=[^&#]*&?/,'$1').replace(/[?&](?=#|$)/,''); return ev; } });
})();
