// Pulsanti di condivisione degli articoli.
//
// LinkedIn e Facebook sono link normali con l'URL dell'articolo gia' codificato
// nell'HTML: funzionano senza JavaScript e non caricano nessuno SDK, nessun iframe
// e nessun cookie di terze parti. Questo file serve solo al pulsante "Copia link".
(function () {
  'use strict';

  function dict() {
    var lang = document.documentElement.getAttribute('data-lang') || 'it';
    return (typeof I18N !== 'undefined' && I18N[lang]) ? I18N[lang] : {};
  }

  function t(key, fallback) {
    var d = dict();
    return d[key] !== undefined ? d[key] : fallback;
  }

  // Appunti: l'API moderna richiede un contesto sicuro (https o localhost),
  // quindi resta il ripiego con la textarea nascosta.
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject();
    });
  }

  // Il messaggio va scritto in una live region che esiste gia' nel DOM, altrimenti
  // gli screen reader non lo annunciano.
  function feedback(btn, key, fallback, done) {
    var label  = btn.querySelector('[data-share-label]');
    var icon   = btn.querySelector('[data-share-icon]');
    var check  = btn.querySelector('[data-share-icon-done]');
    var status = btn.closest('[data-share]');
    status = status && status.querySelector('[data-share-status]');
    var msg = t(key, fallback);
    if (label) label.textContent = msg;
    if (status) status.textContent = msg;
    if (done && icon && check) { icon.classList.add('hidden'); check.classList.remove('hidden'); }
    clearTimeout(btn._shareTimer);
    btn._shareTimer = setTimeout(function () {
      if (label) label.textContent = t('post.share.copy', 'Copia link');
      if (status) status.textContent = '';
      if (icon && check) { icon.classList.remove('hidden'); check.classList.add('hidden'); }
    }, 2500);
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-share-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var canonical = document.querySelector('link[rel="canonical"]');
        var url = btn.getAttribute('data-share-url') ||
                  (canonical && canonical.getAttribute('href')) ||
                  window.location.href;
        copy(url).then(
          function () { feedback(btn, 'post.share.copied', 'Link copiato', true); },
          function () { feedback(btn, 'post.share.copyfail', 'Copia non riuscita', false); }
        );
      });
    });
  });
})();
