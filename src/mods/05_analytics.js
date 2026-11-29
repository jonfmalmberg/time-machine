/* Cloudflare Web Analytics (free, no cookies): page views, referrers, countries, devices. Loaded on the live
   address only, so test and local visits are not counted. The token is public by design. */
if(window.WMCFG&&WMCFG.env==='prod'){
  const s=document.createElement('script');
  s.defer=true; s.src='https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon','{"token": "1a68b2352ce34986a6aed9ef144f8f73"}');
  document.head.appendChild(s);
}
