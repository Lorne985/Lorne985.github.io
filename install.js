(() => {
  'use strict';
  if (!window.isSecureContext || !('serviceWorker' in navigator) ||
      !['https:', 'http:'].includes(location.protocol)) return;

  const base = new URL('./', document.currentScript.src);
  function register() {
    navigator.serviceWorker.register(new URL('sw.js', base), {
      scope: base.href,
      updateViaCache: 'none'
    }).catch(() => console.warn('小屋的静态资源缓存暂不可用。'));
  }
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, {once:true});
})();
