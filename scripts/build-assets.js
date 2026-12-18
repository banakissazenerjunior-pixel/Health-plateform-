const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><title>Plateforme de santé</title></head>
<body><h1>Plateforme de santé - En construction</h1><p>Le build fonctionne.</p></body>
</html>`;

fs.writeFileSync(path.join(distDir, 'index.html'), html);
console.log('Build OK - dist/index.html créé');
