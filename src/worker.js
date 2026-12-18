export default {
  async fetch(request) {
    const html = '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Plateforme de sante</title></head><body><h1>Plateforme de sante - En construction</h1><p>Le build fonctionne.</p></body></html>';
    return new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=UTF-8' },
    });
  },
};
