// Bloom Beam — Pluggable Multi-Portal Adapter
// Supports: standalone / coolmath / crazygames (SDK v3) / poki (SDK v2) / playgama (Bridge) / mobile
// Zero external network requests in standalone / coolmath / mobile builds.

(function (root) {
  'use strict';

  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const mode = (typeof root.BLOOM_PORTAL_MODE === 'string' && root.BLOOM_PORTAL_MODE) || (params && params.get('portal')) || 'standalone';

  let initialized = false;
  let playing = false;
  let portalMuted = false;
  const muteListeners = new Set();

  function notifyMute(muted) {
    portalMuted = !!muted;
    for (const fn of muteListeners) {
      try { fn(portalMuted); } catch (_) {}
    }
  }

  const PortalAdapter = {
    mode,

    onMuteChange(fn) {
      muteListeners.add(fn);
    },

    isMutedByPortal() {
      return portalMuted;
    },

    async init() {
      if (initialized) return;
      initialized = true;
      try {
        if (mode === 'crazygames' && root.CrazyGames && root.CrazyGames.SDK) {
          await root.CrazyGames.SDK.init();
          if (root.CrazyGames.SDK.game && root.CrazyGames.SDK.game.settings) {
            notifyMute(!!root.CrazyGames.SDK.game.settings.muteAudio);
          }
          if (root.CrazyGames.SDK.game && root.CrazyGames.SDK.game.addSettingsChangeListener) {
            root.CrazyGames.SDK.game.addSettingsChangeListener((s) => {
              if (s && typeof s.muteAudio === 'boolean') notifyMute(s.muteAudio);
            });
          }
        } else if (mode === 'poki' && root.PokiSDK && root.PokiSDK.init) {
          await root.PokiSDK.init().catch(() => {});
        } else if (mode === 'playgama' && root.bridge && root.bridge.initialize) {
          await root.bridge.initialize().catch(() => {});
          if (root.bridge.platform && root.bridge.platform.sendMessage) {
            root.bridge.platform.sendMessage('game_ready');
          }
        }
      } catch (_) {
        // Always degrade gracefully if SDK unavailable or AdBlocked
      }
    },

    loadingFinished() {
      try {
        if (mode === 'poki' && root.PokiSDK && root.PokiSDK.gameLoadingFinished) {
          root.PokiSDK.gameLoadingFinished();
        } else if (mode === 'playgama' && root.bridge?.platform?.sendMessage) {
          root.bridge.platform.sendMessage('game_ready');
        }
      } catch (_) {}
    },

    gameplayStart() {
      if (playing) return;
      playing = true;
      try {
        if (mode === 'crazygames' && root.CrazyGames?.SDK?.game?.gameplayStart) {
          root.CrazyGames.SDK.game.gameplayStart();
        } else if (mode === 'poki' && root.PokiSDK?.gameplayStart) {
          root.PokiSDK.gameplayStart();
        } else if (mode === 'playgama' && root.bridge?.platform?.sendMessage) {
          root.bridge.platform.sendMessage('gameplay_started');
        }
      } catch (_) {}
    },

    gameplayStop() {
      if (!playing) return;
      playing = false;
      try {
        if (mode === 'crazygames' && root.CrazyGames?.SDK?.game?.gameplayStop) {
          root.CrazyGames.SDK.game.gameplayStop();
        } else if (mode === 'poki' && root.PokiSDK?.gameplayStop) {
          root.PokiSDK.gameplayStop();
        } else if (mode === 'playgama' && root.bridge?.platform?.sendMessage) {
          root.bridge.platform.sendMessage('gameplay_stopped');
        }
      } catch (_) {}
    },

    happytime() {
      try {
        if (mode === 'crazygames' && root.CrazyGames?.SDK?.game?.happytime) {
          root.CrazyGames.SDK.game.happytime();
        }
      } catch (_) {}
    },

    async requestMidgameAd(onPause, onResume) {
      if (mode === 'coolmath' || mode === 'standalone' || mode === 'mobile') return;
      try {
        if (mode === 'crazygames' && root.CrazyGames?.SDK?.ad?.requestAd) {
          await new Promise((resolve) => {
            root.CrazyGames.SDK.ad.requestAd('midgame', {
              adStarted: () => { if (onPause) onPause(); },
              adFinished: () => { if (onResume) onResume(); resolve(); },
              adError: () => { if (onResume) onResume(); resolve(); },
            });
          });
        } else if (mode === 'poki' && root.PokiSDK?.commercialBreak) {
          await root.PokiSDK.commercialBreak(() => { if (onPause) onPause(); });
          if (onResume) onResume();
        } else if (mode === 'playgama' && root.bridge?.advertisement?.showInterstitial) {
          if (onPause) onPause();
          await root.bridge.advertisement.showInterstitial();
          if (onResume) onResume();
        }
      } catch (_) {
        if (onResume) onResume();
      }
    },

    async requestRewardedAd(onPause, onResume) {
      // Ad-free portals grant hint directly without external ad calls
      if (mode === 'coolmath' || mode === 'standalone' || mode === 'mobile') {
        return true;
      }
      try {
        if (mode === 'crazygames' && root.CrazyGames?.SDK?.ad?.requestAd) {
          return await new Promise((resolve) => {
            let rewarded = false;
            root.CrazyGames.SDK.ad.requestAd('rewarded', {
              adStarted: () => { if (onPause) onPause(); },
              adFinished: () => { rewarded = true; if (onResume) onResume(); resolve(rewarded); },
              adError: () => { if (onResume) onResume(); resolve(true); }, // Graceful AdBlock fallback
            });
          });
        } else if (mode === 'poki' && root.PokiSDK?.rewardedBreak) {
          const ok = await root.PokiSDK.rewardedBreak(() => { if (onPause) onPause(); });
          if (onResume) onResume();
          return !!ok;
        } else if (mode === 'playgama' && root.bridge?.advertisement?.showRewarded) {
          if (onPause) onPause();
          await root.bridge.advertisement.showRewarded();
          if (onResume) onResume();
          return true;
        }
      } catch (_) {
        if (onResume) onResume();
      }
      return true;
    },
  };

  root.PortalAdapter = PortalAdapter;
})(typeof globalThis !== 'undefined' ? globalThis : this);
