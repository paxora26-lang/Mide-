/* Midecoys first-visit intro — optimized for iOS Safari, iOS Chrome, Android Chrome & in-app WebViews. */
(() => {
  const key = 'midecoys:intro:v1';
  const admin = /^\/cmssuperadmin2026(?:\/|$)/i;
  if (admin.test(location.pathname) || document.getElementById('midecoys-intro')) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function hasPlayedBefore() {
    try {
      return Boolean(sessionStorage.getItem(key));
    } catch {
      return false;
    }
  }

  function markPlayed() {
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      // Private browsing / restricted WebView — proceed without failing
    }
  }

  if (hasPlayedBefore()) return;

  function start() {
    if (admin.test(location.pathname) || document.getElementById('midecoys-intro')) return;
    if (hasPlayedBefore()) return;
    markPlayed();

    window.__midecoysIntroActive = true;

    // Inject lightweight scoped keyframes for the instant mobile-first kinetic fallback layer
    if (!document.getElementById('midecoys-intro-styles')) {
      const style = document.createElement('style');
      style.id = 'midecoys-intro-styles';
      style.textContent = `
        @keyframes mcIntroAperture {
          0% { transform: scale(0.84) rotate(-6deg); opacity: 0; }
          35% { transform: scale(1) rotate(0deg); opacity: 1; }
          100% { transform: scale(1.03) rotate(0deg); opacity: 1; }
        }
        @keyframes mcIntroWordmark {
          0% { transform: translateY(14px); opacity: 0; letter-spacing: 0.28em; }
          45% { transform: translateY(0); opacity: 1; letter-spacing: 0.16em; }
          100% { transform: translateY(0); opacity: 1; letter-spacing: 0.14em; }
        }
        @keyframes mcIntroSweep {
          0% { transform: scaleX(0); opacity: 0.35; }
          65% { transform: scaleX(1); opacity: 1; }
          100% { transform: scaleX(1); opacity: 0.9; }
        }
        @keyframes mcIntroHint {
          0%, 35% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 0.65; transform: translateY(0); }
        }
        #midecoys-intro {
          position: fixed;
          inset: 0;
          z-index: 2147483000;
          display: grid;
          place-items: center;
          width: 100%;
          height: 100vh;
          height: 100dvh;
          margin: 0;
          padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
          border: 0;
          border-radius: 0;
          background-color: #181818 !important;
          background-image: radial-gradient(circle at 50% 42%, #20241d 0%, #181818 60%, #090a08 100%);
          cursor: pointer;
          opacity: 1;
          transition: opacity 280ms ease;
          overflow: hidden;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        #midecoys-intro .mc-stage {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 18px;
          text-align: center;
          pointer-events: none;
          z-index: 1;
        }
        #midecoys-intro .mc-mark {
          width: 72px;
          height: 72px;
          border-radius: 22px;
          background: #151813;
          border: 1.5px solid rgba(197, 255, 61, 0.55);
          box-shadow: 0 18px 46px rgba(0, 0, 0, 0.55), 0 0 32px rgba(197, 255, 61, 0.14);
          display: grid;
          place-items: center;
          animation: mcIntroAperture 1200ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #midecoys-intro .mc-title {
          font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif;
          font-weight: 700;
          font-size: clamp(24px, 7.5vw, 40px);
          line-height: 1.05;
          color: #f6f7f3;
          text-transform: uppercase;
          animation: mcIntroWordmark 1100ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #midecoys-intro .mc-sub {
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          font-weight: 600;
          font-size: 11px;
          letter-spacing: 0.24em;
          text-transform: uppercase;
          color: #c5ff3d;
          opacity: 0.92;
        }
        #midecoys-intro .mc-bar-track {
          width: min(190px, 52vw);
          height: 3px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
          overflow: hidden;
          margin-top: 4px;
        }
        #midecoys-intro .mc-bar-fill {
          width: 100%;
          height: 100%;
          border-radius: 999px;
          background: #c5ff3d;
          transform-origin: left center;
          animation: mcIntroSweep 2100ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #midecoys-intro .mc-hint {
          position: absolute;
          bottom: max(22px, env(safe-area-inset-bottom));
          left: 50%;
          transform: translateX(-50%);
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(246, 247, 243, 0.65);
          z-index: 3;
          pointer-events: none;
          animation: mcIntroHint 900ms ease forwards;
        }
        #midecoys-intro video {
          position: absolute;
          inset: 0;
          margin: auto;
          display: block;
          width: min(100%, 740px);
          height: 100%;
          max-height: 100vh;
          max-height: 100dvh;
          object-fit: contain;
          pointer-events: none;
          opacity: 0;
          transition: opacity 260ms ease;
          z-index: 2;
        }
      `;
      document.head.append(style);
    }

    const overlay = document.createElement('button');
    overlay.id = 'midecoys-intro';
    overlay.type = 'button';
    overlay.tabIndex = -1;
    overlay.setAttribute('aria-label', 'Skip Midecoys introduction');

    // Synchronized Midecoys kinetic brand splash layer — guarantees an immediate, crisp intro
    // on mobile even during buffering or when iOS Low Power Mode / Android Data Saver blocks autoplay.
    const stage = document.createElement('div');
    stage.className = 'mc-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `
      <div class="mc-mark">
        <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="8" width="30" height="22" rx="6" stroke="#C5FF3D" stroke-width="2.2"/>
          <path d="M12.5 8L14.8 4.8H21.2L23.5 8" stroke="#C5FF3D" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="18" cy="19" r="6" stroke="#F6F7F3" stroke-width="2.2"/>
          <circle cx="18" cy="19" r="2.2" fill="#C5FF3D"/>
        </svg>
      </div>
      <div>
        <div class="mc-title">MIDECOYS</div>
        <div class="mc-sub">Photography Studio</div>
      </div>
      <div class="mc-bar-track"><div class="mc-bar-fill"></div></div>
    `;

    const hint = document.createElement('span');
    hint.className = 'mc-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = 'Tap to enter';

    const video = document.createElement('video');
    video.src = '/midecoys-intro.mp4';
    video.autoplay = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.disableRemotePlayback = true;
    video.setAttribute('autoplay', '');
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('x5-playsinline', 'true');
    video.setAttribute('x-webkit-airplay', 'deny');
    video.setAttribute('aria-hidden', 'true');

    overlay.append(stage, video, hint);

    let closing = false;
    let videoStarted = false;
    let deadline;

    function finishState() {
      if (window.__midecoysIntroActive) {
        window.__midecoysIntroActive = false;
        window.dispatchEvent(new CustomEvent('midecoys:intro:closed'));
      }
    }

    function remove() {
      clearTimeout(deadline);
      document.removeEventListener('keydown', skipOnKey);
      window.removeEventListener('pagehide', remove);
      try {
        video.pause();
      } catch {
        // ignore
      }
      overlay.remove();
      finishState();
    }

    function close() {
      if (closing) return;
      closing = true;
      clearTimeout(deadline);
      document.removeEventListener('keydown', skipOnKey);
      window.removeEventListener('pagehide', remove);
      try {
        video.pause();
      } catch {
        // ignore
      }
      overlay.style.opacity = '0';
      overlay.style.pointerEvents = 'none';
      overlay.setAttribute('aria-hidden', 'true');
      finishState();
      setTimeout(remove, 300);
    }

    function skipOnKey(e) {
      if (e.key === 'Escape' || e.key === 'Tab') close();
    }

    function revealVideoLayer() {
      if (closing || videoStarted) return;
      videoStarted = true;
      video.style.opacity = '1';
      stage.style.opacity = '0';
      stage.style.transition = 'opacity 200ms ease';
      clearTimeout(deadline);
      deadline = setTimeout(close, 4600);
    }

    overlay.addEventListener('click', close, { once: true });
    video.addEventListener('ended', close, { once: true });
    video.addEventListener('loadeddata', revealVideoLayer, { once: true });
    video.addEventListener('canplay', revealVideoLayer, { once: true });
    video.addEventListener('playing', revealVideoLayer, { once: true });
    video.addEventListener('timeupdate', () => {
      if (!videoStarted && video.currentTime > 0.01) {
        revealVideoLayer();
      }
    });
    document.addEventListener('keydown', skipOnKey);
    window.addEventListener('pagehide', remove, { once: true });
    document.body.append(overlay);

    // If the video plays, revealVideoLayer extends timing cleanly; if iOS Low Power Mode
    // or Android Data Saver blocks autoplay, the kinetic Midecoys splash plays for 2.45s then fades out.
    deadline = setTimeout(close, 2450);

    try {
      const playback = video.play();
      if (playback && typeof playback.then === 'function') {
        playback
          .then(() => {
            revealVideoLayer();
          })
          .catch(() => {
            // Do NOT abort early — let the Midecoys lemon-green kinetic splash complete smoothly
            video.style.display = 'none';
          });
      }
    } catch {
      video.style.display = 'none';
    }
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
