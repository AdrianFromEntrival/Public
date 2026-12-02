/**
 * HLS Video Component
 * Handles HLS video playback with loading states and multiple instances
 * Uses master.m3u8 for automatic quality switching and lazy loading
 */
class HLSVideoPlayer {
  constructor(videoElement) {
    this.video = videoElement;
    this.videoId = videoElement.id;
    this.loaderId = videoElement.dataset.loader;
    this.hlsFolder = videoElement.dataset.hlsFolder; // Base HLS folder path
    this.loader = document.getElementById(this.loaderId);
    this.loaderHidden = false;
    this.hls = null;
    this.isInitialized = false;
    this.isActive = videoElement.dataset.active === 'true';

    // Don't auto-init if not active (lazy loading)
    if (this.isActive) {
      this.init();
    }
  }

  getVideoSrc() {
    if (!this.hlsFolder) return null;
    // [entrival] Sandbox: videos are streamed from the original server.
    return `https://coffeestain.com/hls2/${this.hlsFolder}/master.m3u8`;
  }

  init() {
    if (this.isInitialized) return;

    this.videoSrc = this.getVideoSrc();
    if (!this.video || !this.videoSrc) {
      console.error('HLS Video: Missing video element or source');
      return;
    }

    this.isInitialized = true;
    this.initVideo();
  }

  showVideo() {
    if (this.loaderHidden) return;
    this.loaderHidden = true;

    if (this.loader) {
      this.loader.style.setProperty('display', 'none', 'important');
      this.loader.style.setProperty('visibility', 'hidden', 'important');
      this.loader.style.opacity = '0';
      this.loader.style.setProperty('z-index', '-1', 'important');
      this.loader.classList.add('hidden');
    }
  }

  initVideo() {
    // [entrival] Native HLS first: it is not subject to CORS.
    const nativeHls = this.video.canPlayType('application/vnd.apple.mpegurl');
    if (!nativeHls && typeof Hls !== 'undefined' && Hls.isSupported()) {
      this.hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
        startLevel: -1, // Auto quality
        maxBufferLength: 30,
        maxMaxBufferLength: 60
      });

      this.hls.loadSource(this.videoSrc);
      this.hls.attachMedia(this.video);

      this.hls.on(Hls.Events.ERROR, (event, data) => {
        console.error('HLS Error:', data);
        this.showVideo();
      });

      this.hls.on(Hls.Events.MANIFEST_PARSED, () => {
        this.play();
      });

    } else if (this.video.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari)
      this.video.src = this.videoSrc;
      // [entrival] preload="none" blocks metadata loading: start playback directly.
      this.video.preload = 'auto';
      this.play();

      this.video.addEventListener('error', (e) => {
        console.error('Video error:', e);
        this.showVideo();
      });
    } else {
      console.error('HLS not supported in this browser');
      this.showVideo();
    }
  }

  play() {
    const playPromise = this.video.play();

    if (playPromise !== undefined) {
      playPromise.then(() => {
        this.showVideo();
      }).catch((error) => {
        console.warn('Autoplay blocked:', error);
        this.showVideo();
      });
    } else {
      this.showVideo();
    }
  }

  pause() {
    if (this.video) {
      this.video.pause();
    }
  }

  stop() {
    if (this.video) {
      this.video.pause();
      this.video.currentTime = 0;
    }
  }

  activate() {
    this.isActive = true;
    if (!this.isInitialized) {
      this.init();
    } else {
      this.play();
    }
  }

  deactivate() {
    this.isActive = false;
    this.pause();
  }

  destroy() {
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.isInitialized = false;
  }
}

// Auto-initialize all HLS videos on page
function initHLSVideos() {
  const hlsVideos = document.querySelectorAll('[data-hls-video]');
  const players = [];

  hlsVideos.forEach(video => {
    const player = new HLSVideoPlayer(video);
    players.push(player);
    // Store player instance on video element for easy access
    video.hlsPlayer = player;
  });

  return players;
}

// Get player instance from video element
function getHLSPlayer(videoElement) {
  return videoElement.hlsPlayer || null;
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHLSVideos);
} else {
  initHLSVideos();
}

// Export for external use
window.HLSVideoPlayer = HLSVideoPlayer;
window.initHLSVideos = initHLSVideos;
window.getHLSPlayer = getHLSPlayer;
