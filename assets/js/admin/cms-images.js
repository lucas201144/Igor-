/* Igor Auto Elétrica — módulo central de imagens do CMS.
   Responsabilidades: validação, prévia local, dimensões reais e metadados.
   Não persiste nada e não conhece Supabase. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IgorCmsImages = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
  const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
  const MIME_BY_EXTENSION = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', gif: 'image/gif', avif: 'image/avif'
  };
  const LABEL_BY_FORMAT = {
    jpg: 'JPG', jpeg: 'JPEG', png: 'PNG', webp: 'WebP', gif: 'GIF', avif: 'AVIF'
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

  function validateFile(file) {
    if (!file) throw new Error('Nenhum arquivo foi selecionado.');
    if (!file.size) throw new Error('O arquivo selecionado está vazio.');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem ultrapassa o limite de 25 MB. Escolha um arquivo menor.');
    const ext = extensionOf(file.name);
    if (!IMAGE_EXTENSIONS.includes(ext)) throw new Error('Formato não suportado. Envie JPG, PNG, WebP, GIF ou AVIF.');
    if (file.type && !file.type.startsWith('image/')) throw new Error('O arquivo selecionado não é uma imagem válida.');
    return {
      name: file.name,
      size: file.size,
      sizeLabel: formatBytes(file.size),
      format: formatOf(file.name, file.type),
      type: file.type || MIME_BY_EXTENSION[ext] || 'application/octet-stream'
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

  function getImageDimensions(url) {
    return new Promise(resolve => {
      if (!url) { resolve(null); return; }
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve({
        width: image.naturalWidth,
        height: image.naturalHeight,
        label: formatDimensions(image.naturalWidth, image.naturalHeight)
      });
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

  async function readMetadata(url) {
    if (!url) return null;
    const dimensions = await getImageDimensions(url);
    if (!dimensions) return null;
    const bytes = await readBytes(url);
    return {
      url,
      width: dimensions.width,
      height: dimensions.height,
      dimensions: dimensions.label,
      format: formatOf(url),
      bytes,
      size: formatBytes(bytes)
    };
  }

  function describe(meta) {
    if (!meta) return '';
    return [meta.dimensions, meta.format, meta.size].filter(Boolean).join(' · ');
  }

  return {
    MAX_IMAGE_BYTES,
    IMAGE_EXTENSIONS,
    MIME_BY_EXTENSION,
    extensionOf,
    formatOf,
    formatBytes,
    formatDimensions,
    isBlob,
    isHttpUrl,
    validateFile,
    createObjectUrl,
    revokeObjectUrl,
    getImageDimensions,
    readMetadata,
    describe
  };
});
