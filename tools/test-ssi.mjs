// Tests du simulateur SSI : node tools/test-ssi.mjs
// Chaque scénario est joué « parfaitement » (doit être acquis à 100 %) puis avec des erreurs typiques.
import assert from 'node:assert/strict';
import { Sim } from '../ssi/js/engine.js';
import { SITE, SCENARIOS, evaluate } from '../ssi/js/scenarios.js';
import { QUESTIONS } from '../ssi/js/quiz.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const scn = (id) => SCENARIOS.find((s) => s.id === id);
const run = (id, steps) => {
  const s = new Sim(SITE, scn(id));
  for (const st of steps) {
    if (typeof st === 'number') { for (let i = 0; i < st * 4; i++) s.tick(0.25); continue; }
    const [kind, a, arg] = st;
    if (kind === 'c') s.act(a, arg); else s.field(a, arg);
  }
  return s;
};
const REARM = [['c', 'cle'], ['c', 'rearmECS'], ['c', 'rearmCMSI'], ['c', 'attenteDAS'], ['f', 'consigner'], ['c', 'cle']];

t('cohérence des données', () => {
  const das = new Set(SITE.das.map((d) => d.id));
  for (const z of SITE.zones) for (const d of z.das) assert.ok(das.has(d), `${z.id} → ${d}`);
  for (const s of SCENARIOS) {
    assert.ok(s.criteres.length >= 5, s.id);
    for (const c of s.criteres) assert.ok(['oblig', 'norme', 'bp'].includes(c.nature), `${s.id}/${c.id}`);
  }
  for (const q of QUESTIONS) { assert.ok(q.a >= 0 && q.a < q.c.length); assert.ok('ONBT'.includes(q.n)); }
});

t('détection : DAS en sécurité, temporisation, évacuation en fin de temporisation', () => {
  const s = run('cuisine', [4]);
  assert.equal(s.zone('Z3').etat, 'feu');
  assert.ok(s.buzzer && s.processus && s.tempo);
  assert.equal(s.das.find((d) => d.id === 'C1').pos, 'securite');
  assert.equal(s.das.find((d) => d.id === 'S').pos, 'attente');
  for (let i = 0; i < 4 * 200; i++) s.tick(0.25);
  assert.ok(s.evac); assert.equal(s.evacSource, 'tempo');
  assert.equal(s.das.find((d) => d.id === 'S').pos, 'securite');
});

t('niveau 2 exigé pour réarmer', () => {
  const s = run('cuisine', [4]);
  const r = s.act('rearmECS');
  assert.equal(r.ok, false); assert.equal(s.zone('Z3').etat, 'feu');
});

t('cuisine : parcours idéal = acquis 100 %', () => {
  const s = run('cuisine', [4, ['c', 'arretBuzzer'], ['f', 'leveeDoute', 'Z3'], 5, ['f', 'aerer'], ...REARM]);
  assert.ok(!s.feu && !s.processus && s.das.every((d) => d.pos === 'attente'));
  const r = evaluate(s); assert.equal(r.score, 100); assert.ok(r.acquis);
});

t('cuisine : réarmer sans lever le doute ni supprimer la cause = non acquis', () => {
  const s = run('cuisine', [4, ['c', 'cle'], ['c', 'rearmECS']]);
  assert.equal(s.zone('Z3').etat, 'feu'); // la cause est toujours là
  const r = evaluate(s); assert.ok(!r.acquis);
  assert.ok(r.critiques.some((c) => c.id === 'ld'));
});

t('ordre de réarmement imposé', () => {
  const s = run('cuisine', [4, ['f', 'leveeDoute', 'Z3'], ['f', 'aerer'], ['c', 'cle']]);
  assert.equal(s.act('rearmCMSI').ok, false);
  assert.equal(s.act('attenteDAS').ok, false);
  assert.equal(s.act('rearmECS').ok, true);
  assert.equal(s.act('attenteDAS').ok, false);
  assert.equal(s.act('rearmCMSI').ok, true);
  assert.equal(s.act('attenteDAS').ok, true);
});

t('réserve : feu confirmé, 18 + évacuation immédiate = acquis', () => {
  const s = run('reserve', [4, ['c', 'arretBuzzer'], ['f', 'leveeDoute', 'Z4'], 3, ['f', 'appel18'], ['c', 'evacuation'], ['c', 'evacuation'], ['f', 'pmr'], ['f', 'accueil']]);
  assert.equal(s.evacSource, 'manuel');
  const r = evaluate(s); assert.ok(r.acquis, JSON.stringify(r.critiques)); assert.equal(r.score, 100);
});

t('réserve : attendre la fin de la temporisation et ouvrir la porte = non acquis', () => {
  const s = run('reserve', [4, ['f', 'leveeDoute', 'Z4'], ['f', 'extincteur'], ['f', 'appel18'], 200]);
  const r = evaluate(s); assert.ok(!r.acquis);
  assert.ok(r.critiques.some((c) => c.id === 'evac')); assert.ok(r.critiques.some((c) => c.id === 'porte'));
});

t('déclencheur manuel : réarmement refusé tant que le DM est enfoncé', () => {
  const s = run('dm', [4, ['f', 'leveeDoute', 'Z1'], ['c', 'cle']]);
  assert.equal(s.act('rearmECS').ok, false);
  s.field('rearmDM');
  assert.equal(s.act('rearmECS').ok, true);
  s.act('rearmCMSI'); s.act('attenteDAS'); s.field('consigner'); s.act('cle');
  const r = evaluate(s); assert.ok(r.acquis); assert.ok(r.score >= 90); // un réarmement raté pendant l'apprentissage reste visible
});

t('dérangement : parcours idéal = acquis, et pas de processus feu', () => {
  const s = run('derangement', [4, ['c', 'arretBuzzer'], ['f', 'leveeDoute', 'Z6'], ['f', 'mainteneur'], ['f', 'ronde'], ['f', 'consigner'], ['f', 'responsable']]);
  assert.ok(!s.processus && !s.evac && s.derangement);
  const r = evaluate(s); assert.equal(r.score, 100);
});

t('travaux : zone neutralisée = pas d’alarme ; oubli de remise en service = critique', () => {
  const good = run('travaux', [2, ['f', 'permis'], ['c', 'cle'], ['c', 'horsService', 'Z4'], ['f', 'surv'], ['f', 'consigner'], 50]);
  assert.ok(!good.feu && good.flags.masque_Z4);
  good.field('fin'); good.field('post'); good.act('enService', 'Z4'); good.field('consigner'); good.act('cle');
  assert.equal(evaluate(good).score, 100);

  const bad = run('travaux', [2, ['f', 'permis'], ['c', 'cle'], ['c', 'horsService', 'Z4'], ['c', 'horsService', 'Z3'], ['f', 'fin']]);
  const r = evaluate(bad); assert.ok(!r.acquis);
  assert.ok(r.critiques.some((c) => c.id === 'enService')); assert.ok(r.critiques.some((c) => c.id === 'seule'));
});

t('travaux : sans neutralisation, la soudure déclenche une alarme', () => {
  const s = run('travaux', [55]);
  assert.equal(s.zone('Z4').etat, 'feu');
});

console.log(`\n${n} tests réussis`);
