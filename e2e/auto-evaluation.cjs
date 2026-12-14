// Parcours de la page /auto-evaluation, avec une réponse d'analyse simulée (aucun appel IA réel).
const { chromium } = require('playwright');
const out = process.argv[2] || require('os').tmpdir();
const BASE = (process.env.URL || 'http://127.0.0.1:4173/').replace(/\/$/, '');
const REPONSE = {
  synthese: "Ton titre dit clairement ton métier. Chantier n°1 : montrer tes projets avec un résultat.",
  noteGlobale: 59,
  avertissement: "Ta page est construite en JavaScript (Lovable, Bolt…) : l'IA n'en a lu que le titre et la description. Pour une analyse complète, colle le texte de ta page dans le champ prévu.",
  criteres: [
    { id: 'titre', libelle: 'Titre du profil', support: 'linkedin', note: 3, niveau: 'Solide', constat: '« Product Builder No-Code » est clair.', conseil: 'Ajoute pour qui tu travailles.' },
    { id: 'resume', libelle: 'Infos (résumé)', support: 'linkedin', note: 2, niveau: 'À renforcer', constat: 'Ta reconversion est citée sans résultat.', conseil: 'Ajoute un chiffre.' },
    { id: 'projets', libelle: 'Expériences et projets', support: 'linkedin', note: 1, niveau: 'À construire', constat: 'Aucun projet décrit.', conseil: 'Décris ton projet de certification.' },
    { id: 'preuves', libelle: 'Compétences et preuves', support: 'linkedin', note: 2, niveau: 'À renforcer', constat: 'Outils listés, pas de lien.', conseil: 'Ajoute ta démo.' },
    { id: 'proposition', libelle: 'Proposition de valeur', support: 'landing', note: 3, niveau: 'Solide', constat: 'Titre clair.', conseil: 'Parle du problème client.' },
    { id: 'credibilite', libelle: 'Preuves sur la page', support: 'landing', note: 2, niveau: 'À renforcer', constat: 'Pas de capture.', conseil: 'Ajoute 2 captures.' },
    { id: 'action', libelle: "Appel à l'action", support: 'landing', note: 3, niveau: 'Solide', constat: 'Bouton visible.', conseil: 'Garde un seul bouton.' },
    { id: 'coherence', libelle: 'Cohérence LinkedIn ↔ page', support: 'les-deux', note: 3, niveau: 'Solide', constat: 'Même métier.', conseil: 'Reprends les mêmes mots.' },
  ],
  actions: [
    { titre: 'Décris ton projet de certification', pourquoi: "C'est ta meilleure preuve.", exemple: 'PlayOff : app de réservation sportive, Supabase + Make, [X] réservations testées.' },
    { titre: 'Mets un résultat dans ton résumé', pourquoi: 'Un recruteur cherche un impact.', exemple: "J'ai automatisé [X] heures de saisie par semaine." },
    { titre: 'Ajoute ta démo', pourquoi: 'Une preuve en un clic.', exemple: 'Section Sélection : lien vers ta démo.' },
  ],
  reecritures: { titreLinkedin: 'Product Builder No-Code | Je crée des outils internes pour les PME | Make · Airtable · Supabase', propositionValeur: "J'aide les PME à gagner du temps grâce à des outils no-code sur mesure." },
};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) process.exitCode = 1; };
  let envoye = null;
  await p.route('**/functions/v1/auto-evaluation', async (route) => {
    envoye = JSON.parse(route.request().postData() || '{}');
    if (envoye.email === 'inconnu@exemple.fr') return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ erreur: 'Cette adresse ne correspond à aucun compte Grimp de l\'École Cube.' }) });
    await new Promise((r) => setTimeout(r, 400));
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(REPONSE) });
  });

  await p.goto(BASE + '/auto-evaluation');
  ok((await p.title()).includes('Auto-évaluation'), 'titre de la page');
  ok(await p.getByRole('heading', { name: /prêt pour les recruteurs/ }).isVisible(), 'en-tête visible');
  await p.screenshot({ path: out + '/ae-formulaire.png', fullPage: true });

  await p.click('button[type=submit]');
  ok((await p.textContent('[role=alert]')).includes('au moins'), 'erreur si rien n\'est fourni');

  await p.getByLabel('Mail de ton compte Grimp').fill('inconnu@exemple.fr');
  await p.click('text=Coller le texte');
  await p.getByLabel('Texte de ton profil').fill('Product Builder No-Code | J’automatise les opérations des PME avec Make et Airtable. Projet de certification : PlayOff.');
  await p.getByLabel('Adresse de la page').fill('https://exemple.lovable.app');
  await p.click('button[type=submit]');
  await p.waitForSelector('[role=alert]');
  ok((await p.textContent('[role=alert]')).includes('compte Grimp'), 'mail inconnu refusé avec un message clair');

  await p.getByLabel('Mail de ton compte Grimp').fill('lea@exemple.fr');
  await p.click('button[type=submit]');
  await p.waitForSelector('#ae-resultat');
  ok(envoye && envoye.linkedinTexte.startsWith('Product Builder') && envoye.linkedinPdf === '' && envoye.landingUrl === 'https://exemple.lovable.app', 'la demande envoie le texte et l\'adresse');
  ok((await p.textContent('.ae-score')).includes('59'), 'note globale affichée');
  ok((await p.locator('.ae-actions > li').count()) === 3, '3 actions prioritaires');
  ok((await p.locator('.ae-critere').count()) === 8, '8 critères détaillés');
  ok(await p.getByLabel('Texte de ta page').isVisible(), 'avertissement Lovable : le champ texte de la page s\'ouvre');
  await p.screenshot({ path: out + '/ae-resultat.png', fullPage: true });

  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: out + '/ae-mobile.png', fullPage: true });
  ok(errs.length === 0, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close();
})();
