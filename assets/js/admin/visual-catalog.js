/* Visual catalog layer for the existing single sources of truth. No data ownership. */
(function () {
  'use strict';
  var TARGETS = [
    { id: 'servicesAdmin', kind: 'servicos', row: '.svc-row', title: ['.svc-name'], text: ['.svc-desc', '.svc-subtitle'], image: ['.svc-current-image', '.svc-image', '.svc-photo-preview-img'], order: '.svc-order', active: '.svc-active', remove: '.svc-remove' },
    { id: 'teamAdmin', kind: 'equipe', row: '.cms-row', title: ['.tm-name'], text: ['.tm-role', '.tm-short'], image: ['.tm-photo'], order: '.tm-order', active: '.tm-active', remove: '.tm-remove' },
    { id: 'partnersAdmin', kind: 'parceiros', row: '.cms-row', title: ['.pt-name'], text: ['.pt-description', '.pt-url'], image: ['.pt-logo'], order: '.pt-order', active: '.pt-active', remove: '.pt-remove' },
    { id: 'reviewsAdmin', kind: 'avaliacoes', row: '.review-row', title: ['.rv-name'], text: ['.rv-text', '.rv-platform'], image: [], order: '.rv-order', active: '.rv-active', remove: '.rv-remove' },
    { id: 'galleryPreview', kind: 'galeria', row: 'figure', title: ['.gallery-alt'], text: ['.gallery-caption', '.gallery-category'], image: ['img'], order: '.gallery-order', active: '.gallery-active', remove: '.gallery-remove' }
  ];
  var observer = null, scheduled = false;
  function $(id) { return document.getElementById(id); }
  function val(row, selectors) { for (var i = 0; i < selectors.length; i++) { var el = row.querySelector(selectors[i]); if (!el) continue; var v = el.tagName === 'IMG' ? (el.currentSrc || el.src) : (el.value != null && el.value !== '' ? el.value : el.textContent); if (v && String(v).trim()) return String(v).trim(); } return ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function targetOf(el) { for (var i = 0; i < TARGETS.length; i++) if (el && el.id === TARGETS[i].id) return TARGETS[i]; return null; }
  function schedule() { if (scheduled) return; scheduled = true; requestAnimationFrame(function () { scheduled = false; enhanceAll(); }); }
  function enhanceAll() { TARGETS.forEach(function (t) { var host = $(t.id); if (host) enhance(host, t); }); }
  function enhance(host, t) {
    host.classList.add('vc-grid', 'vc-grid--' + t.kind);
    var rows = Array.prototype.slice.call(host.querySelectorAll(t.row));
    rows.forEach(function (row) { enhanceRow(row, t); });
    applyFilter(host, t);
  }
  function enhanceRow(row, t) {
    if (row.classList.contains('vc-card')) return updatePreview(row, t);
    row.classList.add('vc-card', 'vc-card--' + t.kind);
    var image = val(row, t.image), title = val(row, t.title), text = val(row, t.text), order = val(row, [t.order]);
    var preview = document.createElement('div'); preview.className = 'vc-preview'; preview.innerHTML =
      '<span class="vc-thumb">' + (image ? '<img src="' + esc(image) + '" alt="" loading="lazy" decoding="async">' : '<span aria-hidden="true">+</span>') + '</span>' +
      '<span class="vc-copy"><strong>' + esc(title || 'Sem título') + '</strong><small>' + esc(text) + '</small></span>' +
      '<span class="vc-meta">' + (order ? 'Ordem ' + esc(order) : '') + '</span>';
    var open = document.createElement('button'); open.type = 'button'; open.className = 'vc-open'; open.setAttribute('aria-label', 'Editar ' + (title || 'item')); open.addEventListener('click', function () { setEditor(row, true); });
    var view = document.createElement('button'); view.type = 'button'; view.className = 'vc-view'; view.textContent = 'Visualizar'; view.addEventListener('click', function () { setEditor(row, true); row.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    var edit = document.createElement('button'); edit.type = 'button'; edit.className = 'vc-edit'; edit.textContent = 'Editar'; edit.addEventListener('click', function () { setEditor(row, true); });
    var del = document.createElement('button'); del.type = 'button'; del.className = 'vc-delete'; del.textContent = 'Excluir'; del.addEventListener('click', function () { var original = row.querySelector(t.remove); if (original) original.click(); else if (window.confirm('Confirmar exclusão?')) row.remove(); schedule(); });
    var close = document.createElement('button'); close.type = 'button'; close.className = 'vc-close'; close.textContent = 'Fechar'; close.addEventListener('click', function () { setEditor(row, false); });
    var editor = document.createElement('div'); editor.className = 'vc-editor'; editor.hidden = true;
    var kids = Array.prototype.slice.call(row.childNodes); kids.forEach(function (n) { editor.appendChild(n); });
    var actions = document.createElement('div'); actions.className = 'vc-actions'; actions.appendChild(view); actions.appendChild(edit); actions.appendChild(del); actions.appendChild(close);
    row.appendChild(preview); row.appendChild(editor); row.appendChild(actions); row.appendChild(open);
    updatePreview(row, t);
  }
  function setEditor(row, open) { var editor = row.querySelector('.vc-editor'); if (!editor) return; editor.hidden = !open; row.classList.toggle('is-editing', open); if (open) { var first = editor.querySelector('input,textarea,select'); if (first) first.focus(); } }
  function updatePreview(row, t) {
    var preview = row.querySelector('.vc-preview'); if (!preview) return;
    var image = val(row, t.image), title = val(row, t.title), text = val(row, t.text), order = val(row, [t.order]);
    preview.querySelector('strong').textContent = title || 'Sem título'; preview.querySelector('small').textContent = text; preview.querySelector('.vc-meta').textContent = order ? 'Ordem ' + order : '';
    var thumb = preview.querySelector('.vc-thumb'); var img = thumb.querySelector('img');
    if (image) { if (!img) { thumb.innerHTML = ''; img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; thumb.appendChild(img); } img.src = image; } else if (img) { img.remove(); thumb.innerHTML = '<span aria-hidden="true">+</span>'; }
  }
  function applyFilter(host, t) { var toolbar = host.parentElement && host.parentElement.querySelector('.vc-toolbar'); var query = toolbar && toolbar.querySelector('.vc-search'); var filter = toolbar && toolbar.querySelector('.vc-filter'); var q = query ? query.value.toLowerCase() : ''; var f = filter ? filter.value : ''; Array.prototype.slice.call(host.querySelectorAll(t.row)).forEach(function (row) { var hay = (row.textContent + ' ' + val(row, t.title)).toLowerCase(); var ok = (!q || hay.indexOf(q) !== -1) && (!f || hay.indexOf(f.toLowerCase()) !== -1); row.hidden = !ok; }); }
  function ensureToolbar(host, t) {
    if (!host.parentElement || host.previousElementSibling && host.previousElementSibling.classList.contains('vc-toolbar')) return;
    var bar = document.createElement('div'); bar.className = 'vc-toolbar'; bar.innerHTML = '<input class="vc-search" type="search" placeholder="Pesquisar" aria-label="Pesquisar"><select class="vc-filter" aria-label="Filtrar"><option value="">Todos</option></select><button type="button" class="vc-add">+ Adicionar</button>';
    bar.querySelector('.vc-search').addEventListener('input', function () { applyFilter(host, t); });
    bar.querySelector('.vc-filter').addEventListener('change', function () { applyFilter(host, t); });
    var add = bar.querySelector('.vc-add'); add.addEventListener('click', function () { var original = document.getElementById(t.id === 'galleryPreview' ? 'fGallery' : t.id === 'servicesAdmin' ? 'serviceAdd' : t.id === 'teamAdmin' ? 'teamAdd' : t.id === 'partnersAdmin' ? 'partnerAdd' : 'reviewAdd'); if (original) original.click(); else host.parentElement.querySelector('button').click(); });
    host.parentElement.insertBefore(bar, host);
  }
  function init() { TARGETS.forEach(function (t) { var host = $(t.id); if (host) ensureToolbar(host, t); }); schedule(); if (!observer) { observer = new MutationObserver(schedule); observer.observe(document.getElementById('panel') || document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src', 'value', 'hidden'] }); } }
  document.addEventListener('DOMContentLoaded', init); document.addEventListener('igor:saved', schedule); document.addEventListener('igor:cms-restored', schedule); document.addEventListener('igor:logos-admin-rendered', schedule); document.addEventListener('igor:saved', schedule); window.IgorVisualCatalog = { refresh: schedule };
})();
