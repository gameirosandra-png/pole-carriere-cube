// Parcours de la page /reponse/<jeton>, avec une base simulée (aucune réponse réelle enregistrée).
const { chromium } = require('playwright');
const out = process.argv[2] || require('os').tmpdir();
const BASE = (process.env.URL || 'http://127.0.0.1:4173/').replace(/\/$/, '');
const JETON = '0a1b2c3d-1111-4222-8333-444455556666';
const verifier = (ok, quoi) => {
  if (!ok) throw new Error('ÉCART : ' + quoi);
  console.log('ok', quoi);
};
(async () => {
  const nav = await chromium.launch();
  const page = await nav.newPage({ viewport: { width: 390, height: 700 } });
  // En ligne, vercel.json sert reponse.html ; ici on fait pareil.
  await page.route('**/reponse/*', async (r) => r.fulfill({ response: await r.fetch({ url: `${BASE}/reponse.html` }) }));
  await page.route('https://fonts.*/**', (r) => r.abort());
  let vue = { cote: 'alumni', titre: 'Consultant IA', entreprise: 'Exemple SAS', personne: 'Camille', appel: null, decision: null, clos: false };
  const envois = [];
  let casse = false;
  await page.route('**/rest/v1/rpc/*', (r) => {
    if (casse) return r.fulfill({ status: 500, body: '{}' });
    if (r.request().method() === 'POST' && r.request().url().endsWith('match_repondre')) {
      const c = r.request().postDataJSON();
      envois.push(c);
      vue = { ...vue, appel: c.p_appel, decision: c.p_decision };
    }
    return r.fulfill({ json: vue });
  });
  await page.goto(`${BASE}/reponse/${JETON}`);
  await page.getByRole('heading', { name: 'As-tu échangé avec Exemple SAS' }).waitFor();
  verifier(envois.length === 0, "ouvrir le lien n'enregistre rien");
  await page.screenshot({ path: `${out}/reponse-1.png` });
  casse = true;
  await page.getByRole('button', { name: "Oui, l'échange a eu lieu" }).click();
  await page.getByRole('alert').waitFor();
  verifier(true, 'une panne est annoncée');
  casse = false;
  await page.getByRole('button', { name: "Oui, l'échange a eu lieu" }).click();
  await page.getByRole('heading', { name: 'Ton profil est-il retenu' }).waitFor();
  await page.getByRole('button', { name: 'Oui', exact: true }).click();
  await page.getByText('ta réponse est enregistrée').waitFor();
  verifier(envois.length === 2 && envois[1].p_decision === 'oui' && envois[1].p_jeton === JETON, 'les deux réponses partent');
  await page.screenshot({ path: `${out}/reponse-2.png` });
  const html = (await page.content()).toLowerCase();
  verifier(!/h[ée]lice|douce|ladn/.test(html), 'aucun autre nom que le pôle carrière dans la page');
  vue = { ...vue, cote: 'client', appel: null, decision: null };
  await page.reload();
  await page.getByRole('heading', { name: 'Avez-vous échangé avec Camille' }).waitFor();
  verifier(true, 'une entreprise est vouvoyée');
  await page.goto(`${BASE}/reponse/abc`);
  await page.getByRole('heading', { name: 'Lien non reconnu' }).waitFor();
  verifier(true, 'un mauvais lien est expliqué');
  await nav.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
