// ============================================================================
// MRIDAK — saving files on the farmer's phone
// Browser: normal download. Android app: the native share sheet (WhatsApp, Drive,
// Files…), because a WebView cannot download blobs. Also makes the advice slip PDF:
// the page is drawn on a canvas, so every Indian script is shaped by the phone itself,
// and stored as one picture per page in a small PDF.
// ============================================================================
(function () {
  'use strict';
  function T(s) { return window.KrishiI18n ? window.KrishiI18n.t(s) : s; }
  function bytesToBase64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }

  // Returns 'android' | 'download' | 'unsupported' (old Android app without saveFile)
  function save(name, mime, u8) {
    var B = window.AndroidBridge;
    if (B) {
      if (typeof B.saveFile !== 'function') return 'unsupported';
      B.saveFile(name, mime, bytesToBase64(u8));
      return 'android';
    }
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([u8], { type: mime }));
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    return 'download';
  }

  // ---- one JPEG per page → PDF
  function pdfFromJpegs(pages) {
    var enc = new TextEncoder(), parts = [], len = 0, offs = [];
    function put(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
    function obj(n, head, stream) { offs[n] = len; put(n + ' 0 obj\n' + head); if (stream) { put('\nstream\n'); put(stream); put('\nendstream'); } put('\nendobj\n'); }
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(function (p, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>');
    pages.forEach(function (p, i) {
      var n = 3 + i * 3, c = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ' + (n + 1) + ' 0 R >> >> /Contents ' + (n + 2) + ' 0 R >>');
      obj(n + 1, '<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>', p.jpeg);
      obj(n + 2, '<< /Length ' + c.length + ' >>', enc.encode(c));
    });
    var xref = len, total = offs.length;
    put('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (var i = 1; i < total; i++) put(('000000000' + offs[i]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(len), at = 0;
    parts.forEach(function (b) { out.set(b, at); at += b.length; });
    return out;
  }
  function jpegBytes(canvas) {
    var bin = atob(canvas.toDataURL('image/jpeg', 0.88).split(',')[1]), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  // blocks: {t:'h1'|'h2'|'p'|'small', s:text} | {t:'img', el:HTMLImageElement} | {t:'line'}
  var W = 1240, H = 1754, M = 90, STYLE = { h1: [46, 700, '#14532d', 18], h2: [34, 700, '#14532d', 12], p: [30, 400, '#1f2937', 16], small: [24, 400, '#4b5563', 10] };
  // opts.watermark: faint diagonal text drawn under every page (e.g. "नमूना • SAMPLE")
  function makePdf(blocks, opts) {
    var pages = [], cv, g, y, wm = opts && opts.watermark;
    function page() {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H; g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      if (wm) {
        g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 5); g.fillStyle = 'rgba(220, 38, 38, 0.09)';
        g.font = '700 120px "Noto Sans Devanagari", "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (var r = -3; r <= 3; r++) g.fillText(wm, 0, r * 300);
        g.restore();
      }
      g.textBaseline = 'top'; y = M;
    }
    function done() { pages.push({ w: W, h: H, jpeg: jpegBytes(cv) }); }
    function room(h) { if (y + h > H - M) { done(); page(); } }
    page();
    blocks.forEach(function (b) {
      if (b.t === 'line') { room(30); g.fillStyle = '#d1d5db'; g.fillRect(M, y + 8, W - 2 * M, 2); y += 30; return; }
      if (b.t === 'img') {
        var iw = b.el && b.el.naturalWidth, ih = b.el && b.el.naturalHeight;
        if (!iw || !ih) return;
        var k = Math.min(1, 520 / iw, 400 / ih) || 1; k = Math.min(520 / iw, 400 / ih);
        room(ih * k + 24);
        try { g.drawImage(b.el, M, y, iw * k, ih * k); y += ih * k + 24; } catch (e) {}
        return;
      }
      var st = STYLE[b.t] || STYLE.p, lh = Math.round(st[0] * 1.5), text = String(b.s || '').trim();
      if (!text) return;
      var font = st[1] + ' ' + st[0] + 'px "Noto Sans Devanagari", "Noto Sans", system-ui, sans-serif';
      text.split('\n').forEach(function (para) {
        var line = '';
        function out() { room(lh); g.font = font; g.fillStyle = st[2]; g.fillText(line, M, y); y += lh; line = ''; }
        g.font = font;
        para.split(/\s+/).forEach(function (w) {
          var next = line ? line + ' ' + w : w;
          if (line && g.measureText(next).width > W - 2 * M) { out(); g.font = font; line = w; } else line = next;
        });
        if (line) out();
      });
      y += st[3];
    });
    done();
    return pdfFromJpegs(pages);
  }

  window.KrishiFiles = { save: save, makePdf: makePdf, T: T };
})();
