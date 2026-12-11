// يحوّل src/map.html لملف mapHtml.js اللي التطبيق بيقراه
const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'src/map.html'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'mapHtml.js'), '// اتعمل أوتوماتيك من src/map.html (شغّل: node build.js)\nexport default ' + JSON.stringify(html) + ';\n');
console.log('mapHtml.js', html.length);
