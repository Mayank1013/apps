/* Lets pages first built as Claude pages run on GitHub Pages.
   Provides the "downloads" capability as an ordinary browser download.
   Other Claude capabilities (saved data, sign-in) are not available here, so a page falls back to its own browser storage. */
(function () {
  if (window.claude && window.claude.use) { return; }
  var TYPES = {
    csv: 'text/csv', json: 'application/json', txt: 'text/plain', md: 'text/markdown', pdf: 'application/pdf',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
  var downloads = {
    save: function (o) {
      return new Promise(function (resolve, reject) {
        try {
          var ext = String(o.filename || '').split('.').pop().toLowerCase();
          var blob = (o.data instanceof Blob) ? o.data : new Blob([o.data], { type: TYPES[ext] || 'application/octet-stream' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = o.filename || 'download';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          resolve({ filename: o.filename });
        } catch (e) { reject(e); }
      });
    }
  };
  window.claude = { use: function (name) { return Promise.resolve(name === 'downloads' ? downloads : null); } };
})();
