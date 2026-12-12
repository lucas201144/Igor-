/* Igor Auto Elétrica — chaves estáveis compartilhadas pelo CMS público e pelo ADM.
   Gera identificadores determinísticos para textos e imagens sem depender da
   ordem de carregamento de scripts, dados dinâmicos ou do iframe do painel. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IgorCmsKeys = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STABLE_CLASSES = [
    'page-hero', 'page-panel', 'final-cta', 'main-header', 'site-header',
    'site-footer', 'main-footer', 'page-content', 'hero', 'intro-section',
    'services-section', 'story', 'space-section', 'tour360-section',
    'reviews-strip', 'location-section', 'team-section', 'partners-section',
    'tour360-teaser'
  ];

  const EXCLUDED_SELECTOR = [
    '#adminContent', '#panel', '#login', '.admin-shell', '.team-card',
    '.team-photo', '.team-modal', '.review-card', '.review-list', '.partner-item',
    '.partners-marquee', '.gallery-grid', '.gallery-item', '.service-card',
    '.service-showcase', '.service-detail', '.service-detail-media',
    '.logo-placement-slot', '.brand-mark', '.skip-link', '.pano-controls',
    '.tour360-popup', '.tour360-hotspots', '.lightbox', '#progress', '#backTop',
    '.floating-wa', '#year', '#cfg'
  ].join(',');

  function pageOf(locationLike) {
    const loc = locationLike || (typeof location !== 'undefined' ? location : null);
    const raw = String(loc?.pathname || '').split('/').pop() || 'index.html';
    return raw.toLowerCase() || 'index.html';
  }

  function excludedCmsElement(el) {
    return !!el?.closest?.(EXCLUDED_SELECTOR);
  }

  function classAnchor(el) {
    for (const cls of STABLE_CLASSES) {
      if (el.classList?.contains(cls)) return '.' + cls;
    }
    return '';
  }

  function anchorFor(el, doc) {
    let node = el;
    while (node && node.nodeType === 1 && node !== doc.body && node !== doc.documentElement) {
      if (node.id) return { key: '#' + node.id, node };
      const cls = classAnchor(node);
      if (cls) {
        const all = [...doc.querySelectorAll(cls)];
        return { key: cls + '[' + Math.max(0, all.indexOf(node)) + ']', node };
      }
      node = node.parentElement;
    }
    return { key: 'body', node: doc.body };
  }

  function segmentFor(el, parent) {
    const tag = el.tagName.toLowerCase();
    let total = 0;
    let index = 0;
    for (const child of parent.children) {
      if (child.tagName === el.tagName) {
        total += 1;
        if (child === el) index = total;
      }
    }
    return total > 1 ? tag + ':nth-of-type(' + index + ')' : tag;
  }

  function pathFor(el, anchor) {
    const parts = [];
    let node = el;
    while (node && node !== anchor.node) {
      const parent = node.parentElement;
      if (!parent) break;
      parts.unshift(segmentFor(node, parent));
      node = parent;
    }
    return parts.join('>');
  }

  function keyFor(el, type, page) {
    const currentPage = String(page || pageOf()).toLowerCase();
    if (!el) return currentPage + ':' + type + ':0';
    if (el.dataset?.cms) return el.dataset.cms;
    if (el.dataset?.cmsKey) return el.dataset.cmsKey;
    if (type === 'image' && el.dataset?.cmsImage) return el.dataset.cmsImage;
    if (type !== 'image' && el.dataset?.cmsText) return el.dataset.cmsText;
    if (el.id) return currentPage + '#' + el.id;
    const doc = el.ownerDocument || document;
    const anchor = anchorFor(el, doc);
    const path = pathFor(el, anchor);
    return currentPage + '@' + anchor.key + (path ? '>' + path : '');
  }

  function legacyKeyFor(el, type, page) {
    const currentPage = String(page || pageOf()).toLowerCase();
    if (!el) return currentPage + ':' + type + ':0';
    if (el.dataset?.cms) return el.dataset.cms;
    if (type === 'image' && el.dataset?.cmsImage) return el.dataset.cmsImage;
    if (type !== 'image' && el.dataset?.cmsText) return el.dataset.cmsText;
    if (el.dataset?.cmsKey) return el.dataset.cmsKey;
    if (el.id) return currentPage + '#' + el.id;
    const doc = el.ownerDocument || document;
    const root = doc.body || doc.documentElement;
    const all = [...root.querySelectorAll(type === 'image' ? 'img' : '*')].filter(node => !excludedCmsElement(node));
    const index = all.indexOf(el);
    return currentPage + ':' + type + ':' + Math.max(0, index);
  }

  function keysFor(el, type, page, options = {}) {
    const keys = [];
    const add = value => { const key = String(value || '').trim(); if (key && !keys.includes(key)) keys.push(key); };
    if (el?.dataset?.cms) add(el.dataset.cms);
    if (el?.dataset?.cmsKey) add(el.dataset.cmsKey);
    if (type === 'image') add(el?.dataset?.cmsImage); else add(el?.dataset?.cmsText);
    if (el?.id) add(String(page || pageOf()).toLowerCase() + '#' + el.id);
    if (el?.id) add(el.id);
    add(keyFor(el, type, page));
    if (options.legacy !== false) add(legacyKeyFor(el, type, page));
    return keys;
  }

  return {
    STABLE_CLASSES,
    EXCLUDED_SELECTOR,
    excludedCmsElement,
    pageOf,
    keyFor,
    legacyKeyFor,
    keysFor
  };
});
