/* Midecoys first-visit intro. No framework or dependencies. */
(() => {
  const key = 'midecoys:intro:v1';
  const admin = /^\/cmssuperadmin2026(?:\/|$)/i;
  if (admin.test(location.pathname) || document.getElementById('midecoys-intro')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (sessionStorage.getItem(key)) return;
  } catch {
    return;
  }

  function start() {
    if (admin.test(location.pathname) || document.getElementById('midecoys-intro')) return;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      return;
    }

    window.__midecoysIntroActive = true;

    const overlay = document.createElement('button');
    overlay.id = 'midecoys-intro';
    overlay.type = 'button';
    overlay.tabIndex = -1;
    overlay.setAttribute('aria-label', 'Skip Midecoys introduction');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483000',
      'display:grid',
      'place-items:center',
      'width:100%',
      'height:100%',
      'margin:0',
      'padding:0',
      'border:0',
      'border-radius:0',
      'background:#181818',
      'cursor:pointer',
      'opacity:1',
      'transition:opacity 220ms ease',
      'overflow:hidden',
    ].join(';');

    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText =
      'display:block;width:min(100%,740px);height:100%;max-height:100vh;max-height:100dvh;object-fit:contain;pointer-events:none';

    const mp4Source = document.createElement('source');
    mp4Source.src = '/midecoys-intro.mp4';
    mp4Source.type = 'video/mp4';

    const webmSource = document.createElement('source');
    webmSource.src = '/midecoys-intro.webm';
    webmSource.type = 'video/webm';

    video.append(mp4Source, webmSource);
    overlay.append(video);

    let closing = false;
    let deadline;

    function finishState() {
      if (window.__midecoysIntroActive) {
        window.__midecoysIntroActive = false;
        window.dispatchEvent(new CustomEvent('midecoys:intro:closed'));
      }
    }

    function close() {
      if (closing) return;
      closing = true;
      clearTimeout(deadline);
      document.removeEventListener('keydown', skipOnKey);
      window.removeEventListener('pagehide', remove);
      video.pause();
      overlay.style.opacity = '0';
      overlay.style.pointerEvents = 'none';
      overlay.setAttribute('aria-hidden', 'true');
      finishState();
      setTimeout(remove, 240);
    }

    function remove() {
      clearTimeout(deadline);
      document.removeEventListener('keydown', skipOnKey);
      window.removeEventListener('pagehide', remove);
      video.pause();
      overlay.remove();
      finishState();
    }

    function skipOnKey(e) {
      if (e.key === 'Escape' || e.key === 'Tab') close();
    }

    overlay.addEventListener('click', close, { once: true });
    video.addEventListener('ended', close, { once: true });
    video.addEventListener('error', close, { once: true });
    webmSource.addEventListener('error', close, { once: true });
    document.addEventListener('keydown', skipOnKey);
    window.addEventListener('pagehide', remove, { once: true });
    document.body.append(overlay);

    // The website continues rendering underneath. Never wait for every image.
    deadline = setTimeout(close, 4200);
    video.addEventListener(
      'playing',
      () => {
        if (closing) return;
        clearTimeout(deadline);
        deadline = setTimeout(close, 2600);
      },
      { once: true }
    );
    try {
      const playback = video.play();
      if (playback) playback.catch(close);
    } catch {
      close();
    }
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
