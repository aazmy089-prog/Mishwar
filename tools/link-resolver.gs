// Mishwar link resolver: Google Apps Script web app (free, runs on the owner's Google account).
// Follows the redirects of short map links (maps.app.goo.gl, maps.apple/p ...) and returns the URLs + page,
// so the app can read the place's coordinates. Only map hosts are allowed, so it can't be used as an open proxy.
function doGet(e) {
  var url = String((e && e.parameter && e.parameter.url) || '');
  var ok = /^https:\/\/([a-z0-9-]+\.)*(goo\.gl|g\.co|share\.google|maps\.apple|maps\.apple\.com|google\.[a-z.]+|waze\.com)\//i;
  if (!ok.test(url)) return ContentService.createTextOutput('bad url');
  var out = [], body = '';
  for (var i = 0; i < 8; i++) {
    out.push(url);
    var r = UrlFetchApp.fetch(url, {followRedirects: false, muteHttpExceptions: true, headers: {'User-Agent': 'Mozilla/5.0'}});
    var h = r.getAllHeaders(), loc = h['Location'] || h['location'];
    if (!loc) { body = r.getContentText().slice(0, 300000); break; }
    if (!/^https?:/i.test(loc)) loc = url.match(/^https?:\/\/[^\/]+/i)[0] + loc;
    url = loc;
    if (/[!@]3d-?\d|@-?\d+\.\d+,-?\d+\.\d+|[?&](coordinate|ll|q|center)=-?\d+\.\d+,/i.test(url)) break;
  }
  return ContentService.createTextOutput(out.join('\n') + '\n' + body).setMimeType(ContentService.MimeType.TEXT);
}
