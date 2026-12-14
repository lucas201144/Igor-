/* Igor Auto Elétrica — módulo central de imagens do CMS.
   Responsabilidades: validação, prévia local, dimensões reais e metadados.
   Não persiste nada e não conhece Supabase. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IgorCmsImages = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
  const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
  const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v'];
  const MEDIA_EXTENSIONS = IMAGE_EXTENSIONS.concat(VIDEO_EXTENSIONS);
  const MIME_BY_EXTENSION = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
    mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/x-m4v'
  };
  const LABEL_BY_FORMAT = {
    jpg: 'JPG', jpeg: 'JPEG', png: 'PNG', webp: 'WebP', gif: 'GIF', avif: 'AVIF',
    mp4: 'MP4', webm: 'WEBM', mov: 'MOV', m4v: 'M4V'
  };

  function extensionOf(value) {
    const raw = String(value || '').split(/[?#]/)[0];
    const name = raw.split('/').pop() || '';
    const dot = name.lastIndexOf('.');
    if (dot < 0) return '';
    return name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function formatOf(value, mime = '') {
    const ext = extensionOf(value);
    if (LABEL_BY_FORMAT[ext]) return LABEL_BY_FORMAT[ext];
    const type = String(mime || '').toLowerCase();
    if (type === 'image/jpeg') return 'JPG';
    if (type === 'image/png') return 'PNG';
    if (type === 'image/webp') return 'WebP';
    if (type === 'image/gif') return 'GIF';
    if (type === 'image/avif') return 'AVIF';
    return ext ? ext.toUpperCase() : 'Imagem';
  }

  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return '';
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10 * 1024 ? 1 : 0).replace('.', ',') + ' KB';
    return (value / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  }

  function formatDimensions(width, height) {
    const w = Number(width); const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return '';
    return w + ' × ' + h + ' px';
  }

  function isBlob(url) {
    return String(url || '').trim().toLowerCase().startsWith('blob:');
  }

  function isHttpUrl(url) {
    const value = String(url || '').trim();
    return /^https?:\/\//i.test(value) || value.startsWith('assets/') || value.startsWith('/');
  }

  function isVideoUrl(url, mime = '') {
    const type = String(mime || '').toLowerCase();
    if (type.startsWith('video/')) return true;
    return VIDEO_EXTENSIONS.includes(extensionOf(url));
  }

  function isGifUrl(url, mime = '') {
    const type = String(mime || '').toLowerCase();
    if (type === 'image/gif') return true;
    return extensionOf(url) === 'gif';
  }

  function mediaKindOf(url, mime = '') {
    if (isVideoUrl(url, mime)) return 'video';
    if (isGifUrl(url, mime)) return 'gif';
    return 'image';
  }

  function allowedMediaFor(kind) {
    const k = String(kind || '').toLowerCase();
    if (['logo', 'logo-header', 'favicon', 'brand', 'partners'].includes(k)) {
      const label = k === 'favicon' ? 'PNG, JPG, WEBP, GIF, AVIF, ICO ou SVG' : 'PNG, JPG, WEBP, GIF ou AVIF';
      return { allowVideo: false, allowGif: true, label };
    }
    return { allowVideo: true, allowGif: true, label: 'imagem (PNG, JPG, WEBP, GIF, AVIF) ou vídeo (MP4, WEBM, MOV)' };
  }

  function validateFile(file, options = {}) {
    const kind = options.kind || 'content';
    const allow = allowedMediaFor(kind);
    if (!file) throw new Error('Nenhum arquivo foi selecionado.');
    if (!file.size) throw new Error('O arquivo selecionado está vazio.');
    const ext = extensionOf(file.name);
    const isVideo = VIDEO_EXTENSIONS.includes(ext) || String(file.type || '').toLowerCase().startsWith('video/');
    const isGif = ext === 'gif' || String(file.type || '').toLowerCase() === 'image/gif';
    const isImage = IMAGE_EXTENSIONS.includes(ext) || String(file.type || '').toLowerCase().startsWith('image/');
    if (isVideo && !allow.allowVideo) throw new Error('Este campo aceita apenas imagens/GIFs. Vídeo não é compatível aqui.');
    if (isGif && !allow.allowGif) throw new Error('GIF não é compatível neste campo.');
    if (isVideo) {
      if (file.size > MAX_VIDEO_BYTES) throw new Error('O vídeo ultrapassa o limite de 80 MB. Escolha um arquivo menor.');
      if (!VIDEO_EXTENSIONS.includes(ext)) throw new Error('Formato de vídeo não suportado. Envie MP4, WEBM ou MOV.');
    } else {
      if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem ultrapassa o limite de 25 MB. Escolha um arquivo menor.');
      if (!IMAGE_EXTENSIONS.includes(ext)) throw new Error('Formato não suportado. Envie JPG, PNG, WEBP, GIF ou AVIF.');
      if (file.type && !String(file.type || '').startsWith('image/')) throw new Error('O arquivo selecionado não é uma imagem válida.');
    }
    if (!isVideo && !isImage) throw new Error('Arquivo inválido. Envie ' + allow.label + '.');
    return {
      name: file.name,
      size: file.size,
      sizeLabel: formatBytes(file.size),
      format: formatOf(file.name, file.type),
      type: file.type || MIME_BY_EXTENSION[ext] || (isVideo ? 'video/mp4' : 'application/octet-stream'),
      mediaKind: isVideo ? 'video' : (isGif ? 'gif' : 'image')
    };
  }

  function createObjectUrl(file) {
    const url = URL.createObjectURL(file);
    if (!url) throw new Error('Não foi possível gerar a pré-visualização local.');
    return url;
  }

  function revokeObjectUrl(url) {
    if (!isBlob(url)) return;
    try { URL.revokeObjectURL(url); } catch { /* já revogada */ }
  }

  function getImageDimensions(url, mime = '') {
    return new Promise(resolve => {
      if (!url) { resolve(null); return; }
      if (isVideoUrl(url, mime)) {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => resolve({ width: video.videoWidth, height: video.videoHeight, label: formatDimensions(video.videoWidth, video.videoHeight), duration: Number(video.duration) || 0 });
        video.onerror = () => resolve(null);
        video.src = url;
        return;
      }
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight, label: formatDimensions(image.naturalWidth, image.naturalHeight) });
      image.onerror = () => resolve(null);
      image.src = url;
    });
  }

  async function readBytes(url) {
    if (!url || isBlob(url) || !isHttpUrl(url)) return 0;
    try {
      const response = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!response.ok) return 0;
      return Number(response.headers.get('content-length')) || 0;
    } catch {
      return 0;
    }
  }

  async function readMetadata(url, file = null) {
    if (!url) return null;
    const dimensions = await getImageDimensions(url, file?.type || '');
    if (!dimensions) return null;
    const bytes = file?.size || await readBytes(url);
    return { url, width: dimensions.width, height: dimensions.height, dimensions: dimensions.label, format: formatOf(url, file?.type || ''), bytes, size: formatBytes(bytes), mediaKind: mediaKindOf(url, file?.type || ''), duration: dimensions.duration || 0 };
  }

  function canControlGifLoop() {
    return typeof window !== 'undefined' && 'ImageDecoder' in window && typeof ImageDecoder.isTypeSupported === 'function';
  }

  async function playGifOnceOnCanvas(url, canvas, signal) {
    if (!canControlGifLoop()) throw new Error('ImageDecoder indisponível');
    const support = await ImageDecoder.isTypeSupported('image/gif').catch(() => false);
    if (!support) throw new Error('GIF não suportado pelo ImageDecoder');
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Falha ao carregar GIF');
    const body = res.body;
    const decoder = new ImageDecoder({ data: body, type: 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = track.frameCount || 0;
    if (!frameCount) throw new Error('GIF sem frames');
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < frameCount; i++) {
      if (signal?.aborted) break;
      const result = await decoder.decode({ frameIndex: i });
      const frame = result.image;
      canvas.width = frame.displayWidth || frame.codedWidth;
      canvas.height = frame.displayHeight || frame.codedHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frame, 0, 0);
      const duration = (frame.duration || 100000) / 1000; // us -> ms
      frame.close();
      if (i < frameCount - 1) await new Promise(r => setTimeout(r, Math.max(20, duration)));
      if (signal?.aborted) break;
    }
    try { decoder.close(); } catch {}
    return true;
  }

  function describe(meta) {
    if (!meta) return '';
    return [meta.dimensions, meta.format, meta.size].filter(Boolean).join(' · ');
  }

  return {
    MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS, MEDIA_EXTENSIONS, MIME_BY_EXTENSION,
    extensionOf, formatOf, formatBytes, formatDimensions, isBlob, isHttpUrl, isVideoUrl, isGifUrl, mediaKindOf, allowedMediaFor,
    validateFile, createObjectUrl, revokeObjectUrl, getImageDimensions, readMetadata, describe,
    canControlGifLoop, playGifOnceOnCanvas
  };
});
