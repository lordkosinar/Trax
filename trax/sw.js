// Template: vite.config.ts fills in the version and the file list at build time.
const CACHE = 'trax-' + "27a34aefdb74";
const FILES = ["./","assets/index-CsszyKPr.js","assets/APEv2Parser-DcZAOdrZ.js","assets/AbstractID3v1Parser-69qxHwEj.js","assets/AiffParser-Bg3qnwbE.js","assets/Allocation-DaMFaUdQ.js","assets/AmrParser-lhPacObL.js","assets/AsfParser-iEBINxIr.js","assets/BasicParser-BGVnKXGv.js","assets/CafParser-CWxvZ0Aw.js","assets/DsdiffParser--8kuRwjm.js","assets/DsfParser-VQYmLa7K.js","assets/EmbeddedID3v2-CfjLtpDU.js","assets/FlacParser-s4jIxH6H.js","assets/FlacStream-3N01FpF9.js","assets/FlacToken-BHwdBCK9.js","assets/FrameParser-DDN_68bx.js","assets/ID3v1Parser-HRMbwgIO.js","assets/ID3v2Parser-DBKWwmu9.js","assets/MP4Parser-xGUn_2L-.js","assets/MatroskaParser-CDisr-C8.js","assets/MediaFileType-DKgCz2rM.js","assets/MpegParser-BYf9a2yo.js","assets/MusepackParser-DOk8dYzs.js","assets/OggParser-C2XklJmI.js","assets/SphericalVideo-CXvlh2ZE.js","assets/TokenizerView-DH8V9qoH.js","assets/Util-DI_X67H1.js","assets/VorbisTag-DXOb6dr4.js","assets/WavPackParser-pIFLtKYn.js","assets/WaveChunk-DWV2F1IF.js","assets/WaveParser-BKN8tGlt.js","assets/core-C2Isx0NY.js","assets/core-Cvv4Md1p.js","assets/flac-Bqii28Ku.js","assets/id3v2-DmHQwe0L.js","assets/validate-DSr9Xnfa.js","assets/index-L45u7Kbk.css","apple-touch-icon.png","icon-192.png","icon-512.png","manifest.webmanifest","no-cover.png"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  );
});

// A new version waits until the page says that nothing is playing (see main.tsx).
self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('trax-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request.mode === 'navigate' ? './' : request, {
        ignoreSearch: true,
        ignoreVary: true, // some hosts send "Vary: Origin", which would hide the saved scripts
      });
      return hit ?? fetch(request);
    }),
  );
});
