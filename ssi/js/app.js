// Simulateur SSI – QSE NORD. Application principale (interface).
import { Sim, ACTIONS, fmtTime } from './engine.js';
import { SITE, SCENARIOS, NATURE, evaluate } from './scenarios.js';
import { FICHES } from './learn.js';
import { QUESTIONS, NATURE_Q, shuffle } from './quiz.js';
import { Sounds } from './audio.js';
import * as store from './store.js';

const APP_VERSION = '1.0.0';

// ---------------------------------------------------------------- DOM
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
const $ = (s) => document.querySelector(s);
const clear = (el) => { el.replaceChildren(); return el; };
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4000); }
// Confirmation intégrée à la page (les fenêtres confirm() sont bloquées dans certains cadres d'affichage).
function ask(text, okLabel) {
  return new Promise((resolve) => {
    const dlg = $('#sheet'); const body = clear($('#sheetBody'));
    const done = (v) => { dlg.close(); resolve(v); };
    body.append(h('h2', { id: 'sheetTitle' }, text),
      h('div', { class: 'actions' }, h('button', { class: 'primary', type: 'button', onclick: () => done(true) }, okLabel), h('button', { class: 'ghost', type: 'button', onclick: () => done(false) }, 'Annuler')));
    dlg.addEventListener('cancel', () => resolve(false), { once: true });
    dlg.showModal();
  });
}
const led = (color, on, blink) => h('span', { class: `led ${color}${on ? ' on' : ''}${on && blink ? ' blink' : ''}`, 'aria-hidden': 'true' });

// ---------------------------------------------------------------- navigation
const VIEWS = ['learn', 'sim', 'quiz', 'bilan', 'info'];
function show(view) {
  if (!VIEWS.includes(view)) view = 'learn';
  for (const v of VIEWS) $(`#v-${v}`).hidden = v !== view;
  for (const b of document.querySelectorAll('.tabs button')) b.toggleAttribute('aria-current', b.dataset.view === view);
  if (view === 'bilan') renderBilan();
  if (location.hash.slice(1) !== view) history.replaceState(null, '', '#' + view);
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
window.addEventListener('hashchange', () => show(location.hash.slice(1)));

// ---------------------------------------------------------------- Apprendre
function renderLearn() {
  const root = clear($('#learn'));
  root.append(
    h('div', { class: 'card note' },
      h('p', {}, h('b', {}, 'Comment utiliser cette application ? '), 'Lisez les fiches, entraînez-vous sur le simulateur en mode guidé, puis passez en mode évaluation et faites le quiz. Le relevé de vos résultats est dans l’onglet Bilan.'),
      h('p', { class: 'small muted' }, 'Le simulateur reproduit un SSI générique. Votre centrale a ses propres libellés et touches : complétez toujours par une prise en main sur l’installation réelle, avec la notice du constructeur.'))
  );
  for (const f of FICHES) {
    const body = h('div', { class: 'fiche' });
    body.innerHTML = f.html; // contenu statique de l'application
    root.append(h('details', { class: 'card sheet-card', id: 'f-' + f.id }, h('summary', {}, h('span', { class: 'ico' }, f.icon), f.titre), body));
  }
  root.append(h('div', { class: 'actions' }, h('button', { class: 'primary big', type: 'button', onclick: () => show('sim') }, '🎛️ Passer au simulateur')));
}

// ---------------------------------------------------------------- Simulateur
const sounds = new Sounds();
let sim = null, mode = 'guide', loop = null, last = 0, armEvac = 0, fieldKey = '';

function renderPicker() {
  stopLoop(); sim = null;
  const root = clear($('#sim'));
  root.append(
    h('div', { class: 'card note' },
      h('p', {}, h('b', {}, SITE.nom), ' – ', SITE.desc),
      h('p', { class: 'small muted' }, `Temporisation de l’exercice : ${fmtTime(SITE.tempo)}. Sur votre site, la durée est fixée à la mise en service : renseignez-vous.`)),
    h('h2', { class: 'section' }, 'Mode'),
    h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Mode' },
      ...[['guide', '🧭 Guidé', 'Un conseil s’affiche à chaque étape'], ['eval', '🎓 Évaluation', 'Aucune aide, notation à la fin']].map(([id, l, d]) =>
        h('button', { type: 'button', role: 'radio', 'aria-checked': String(mode === id), onclick: () => { mode = id; renderPicker(); } }, h('b', {}, l), h('small', {}, d)))),
    h('h2', { class: 'section' }, 'Scénarios'),
    h('ul', { class: 'list' }, ...SCENARIOS.map((s) => {
      const best = bestOf(s.id);
      return h('li', { class: 'scn card' },
        h('div', { class: 'scn-head' }, h('b', {}, s.titre), h('span', { class: 'badge' }, s.niveau), h('span', { class: 'muted small' }, '⏱ ', s.duree)),
        h('p', {}, s.resume),
        best ? h('p', { class: 'small' }, best.acquis ? '✅ ' : '🔁 ', `Meilleur résultat : ${best.score} %`, best.mode === 'eval' ? ' (évaluation)' : ' (guidé)') : null,
        h('button', { class: 'primary', type: 'button', onclick: () => brief(s) }, 'Lancer ce scénario'));
    }))
  );
}

function bestOf(id) {
  const r = store.load().resultats.filter((x) => x.type === 'scenario' && x.id === id);
  return r.sort((a, b) => b.score - a.score)[0];
}

function brief(scn) {
  const root = clear($('#sim'));
  root.append(
    h('button', { class: 'ghost', type: 'button', onclick: renderPicker }, '← Scénarios'),
    h('h2', {}, scn.titre),
    h('div', { class: 'card' }, h('h3', {}, 'Situation'), h('p', {}, scn.contexte)),
    h('div', { class: 'card' }, h('h3', {}, 'Objectifs'), h('ul', {}, ...scn.objectifs.map((o) => h('li', {}, o)))),
    h('div', { class: 'card note small' },
      h('p', {}, h('b', {}, mode === 'guide' ? 'Mode guidé' : 'Mode évaluation'), mode === 'guide' ? ' : suivez les conseils affichés.' : ' : aucune aide. Vous êtes noté(e) à la fin.'),
      h('p', {}, 'Le temps est réel. Les actions sur la centrale (ECS, CMSI) se font sur la façade ; ce qui se passe dans le bâtiment se fait avec les « actions terrain ». Terminez l’exercice quand la situation vous semble réglée.')),
    h('button', { class: 'primary big', type: 'button', onclick: () => start(scn) }, '▶ Commencer'));
}

function start(scn) {
  sounds.unlock();
  sim = new Sim(SITE, scn);
  fieldKey = '';
  buildPanel();
  sim.on((k) => {
    if (k === 'alarme') navigator.vibrate?.(200);
    if (k !== 'tick') updatePanel();
  });
  last = performance.now();
  loop = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(1, (now - last) / 1000); last = now;
    sim.tick(dt); updatePanel();
  }, 250);
  updatePanel();
}

function stopLoop() { clearInterval(loop); loop = null; sounds.set(null); }

// --- construction de la façade
const P = {};
function buildPanel() {
  const root = clear($('#sim'));
  const scn = sim.scn;
  P.clock = h('b', { class: 'mono' });
  P.mute = h('button', { class: 'ghost icon', type: 'button', 'aria-label': 'Son', onclick: () => { sounds.setMuted(!sounds.muted); updatePanel(); } });
  P.hint = h('div', { class: 'hint', role: 'status', 'aria-live': 'polite' });
  P.feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });

  // ECS
  P.lcd1 = h('div'); P.lcd2 = h('div');
  P.ledsECS = h('div', { class: 'ledrow' });
  P.zones = h('ul', { class: 'zones' });
  P.keyBtn = h('button', { type: 'button', class: 'key', onclick: () => act('cle') });
  const ecs = h('section', { class: 'facade', 'aria-label': 'Équipement de contrôle et de signalisation (ECS)' },
    h('h3', {}, 'ECS ', h('small', {}, 'contrôle et signalisation')),
    h('div', { class: 'lcd', 'aria-live': 'polite' }, P.lcd1, P.lcd2),
    P.ledsECS,
    P.zones,
    h('div', { class: 'keys' },
      btn('arretBuzzer', '🔕 Arrêt signal sonore'),
      btn('rearmECS', '🔄 Réarmement'),
      h('button', { type: 'button', class: 'pk', onclick: () => pick('Mettre hors service', (z) => !z.hs, (id) => act('horsService', id)) }, '⛔ Hors service'),
      h('button', { type: 'button', class: 'pk', onclick: () => pick('Remettre en service', (z) => z.hs, (id) => act('enService', id)) }, '✅ En service'),
      btn('essaiVoyants', '💡 Essai voyants'),
      P.keyBtn));

  // CMSI
  P.tempo = h('div', { class: 'tempo' });
  P.ledsCMSI = h('div', { class: 'ledrow' });
  P.das = h('ul', { class: 'das' });
  P.evacBtn = h('button', { type: 'button', class: 'pk evac', onclick: evacClick }, '📢 Évacuation générale');
  const cmsi = h('section', { class: 'facade', 'aria-label': 'Centralisateur de mise en sécurité incendie (CMSI)' },
    h('h3', {}, 'CMSI ', h('small', {}, 'mise en sécurité')),
    P.tempo, P.ledsCMSI, P.das,
    h('div', { class: 'keys' },
      P.evacBtn,
      btn('arretEvac', '🔇 Arrêt évacuation'),
      btn('rearmCMSI', '🔄 Réarmement CMSI'),
      btn('attenteDAS', '🚪 DAS en attente')));

  P.field = h('div', { class: 'field' });
  P.radio = h('ol', { class: 'feed' });
  P.journal = h('ol', { class: 'feed small' });

  root.append(
    h('div', { class: 'sticky' },
      h('div', { class: 'simbar' },
        h('span', {}, h('b', {}, scn.titre), h('small', { class: 'muted' }, mode === 'guide' ? ' · guidé' : ' · évaluation')),
        h('span', { class: 'grow' }), P.clock, P.mute,
        h('button', { class: 'primary', type: 'button', onclick: finish }, 'Terminer')),
      mode === 'guide' ? P.hint : null,
      P.feedback),
    h('div', { class: 'panel' }, ecs, cmsi),
    h('div', { class: 'panel' },
      h('section', { class: 'card' }, h('h3', {}, 'Actions terrain'), h('p', { class: 'small muted' }, 'Ce que vous faites faire dans le bâtiment.'), P.field),
      h('section', { class: 'card' }, h('h3', {}, 'Messages'), P.radio,
        h('details', {}, h('summary', {}, 'Historique de la centrale'), P.journal))));
}

function btn(a, label) {
  const lvl = ACTIONS[a].level;
  return h('button', { type: 'button', class: 'pk', 'data-a': a, onclick: () => act(a) }, label, lvl === 2 ? h('small', { class: 'lvl' }, 'N2') : null);
}

function act(a, arg) {
  if (!sim) return;
  const r = sim.act(a, arg);
  feedback(r.msg, r.ok);
}
function feedback(msg, ok = true) {
  if (!msg) return;
  P.feedback.textContent = msg;
  P.feedback.className = 'feedback ' + (ok ? 'ok' : 'ko');
}

function evacClick() {
  // capot de protection : deux appuis
  const now = Date.now();
  if (now - armEvac < 4000) { armEvac = 0; act('evacuation'); return; }
  armEvac = now;
  feedback('Capot levé : appuyez à nouveau dans les 4 secondes pour déclencher l’évacuation générale.', true);
  updatePanel();
}

function pick(title, filter, cb) {
  const dlg = $('#sheet'); const body = clear($('#sheetBody'));
  const zones = sim.zones.filter(filter);
  body.append(
    h('button', { class: 'close', type: 'button', 'aria-label': 'Fermer', onclick: () => dlg.close() }, '✕'),
    h('h2', { id: 'sheetTitle' }, title),
    zones.length ? h('ul', { class: 'pick' }, ...zones.map((z) => h('li', {}, h('button', { type: 'button', onclick: () => { dlg.close(); cb(z.id); } },
      h('b', {}, z.code, ' – ', z.nom), h('small', {}, z.lieu))))) : h('p', {}, 'Aucune zone concernée.'));
  dlg.showModal();
}

function fieldAct(f) {
  // le retour du terrain s'affiche aussi en haut (sur téléphone, la liste des messages est loin)
  if (f.needsZone) { pick(f.label, () => true, (id) => { const r = sim.field(f.id, id); feedback('📻 ' + r.msg, r.ok !== false); }); return; }
  const r = sim.field(f.id);
  feedback((r.ok === false ? '⚠️ ' : '📻 ') + r.msg, r.ok !== false);
}

// --- mise à jour
function updatePanel() {
  if (!sim || !P.lcd1) return;
  const s = sim, T = s.test;
  P.clock.textContent = '⏱ ' + fmtTime(s.t);
  P.mute.textContent = sounds.muted ? '🔇' : '🔊';
  P.mute.setAttribute('aria-label', sounds.muted ? 'Activer le son' : 'Couper le son');

  const [l1, l2] = s.display;
  P.lcd1.textContent = l1; P.lcd2.textContent = l2;
  P.lcd1.parentElement.classList.toggle('alarm', s.feu);

  clear(P.ledsECS).append(
    h('span', {}, led('g', true), 'Sous tension'),
    h('span', {}, led('r', T || s.feu, true), 'Feu'),
    h('span', {}, led('y', T || s.derangement, s.buzzer), 'Dérangement'),
    h('span', {}, led('y', T || s.horsService), 'Hors service'),
    h('span', {}, led('y', T || !s.secteur), 'Défaut secteur'),
    h('span', {}, led('y', T || s.level === 2), 'Niveau 2'));

  clear(P.zones).append(...s.zones.map((z) => h('li', { class: z.etat === 'feu' ? 'feu' : '' },
    led(z.etat === 'feu' ? 'r' : 'y', T || z.etat !== 'veille' || z.hs, z.etat === 'feu'),
    h('b', {}, z.code), h('span', {}, z.nom),
    h('small', {}, z.hs ? 'HORS SERVICE' : z.etat === 'feu' ? 'FEU' : z.etat === 'derang' ? 'DÉRANGEMENT' : z.type === 'DM' ? 'DM' : 'Détection'))));

  P.keyBtn.textContent = s.level === 2 ? '🔑 Niveau 2 (rendre)' : '🔑 Clé niveau 2';
  P.keyBtn.classList.toggle('on', s.level === 2);

  // CMSI
  if (s.tempo) { P.tempo.hidden = false; P.tempo.textContent = `Temporisation : ${fmtTime(s.tempo.reste)} avant évacuation générale`; P.tempo.classList.toggle('urgent', s.tempo.reste < 30); }
  else if (s.evac) { P.tempo.hidden = false; P.tempo.textContent = '📢 ÉVACUATION GÉNÉRALE EN COURS'; P.tempo.classList.add('urgent'); }
  else P.tempo.hidden = true;
  clear(P.ledsCMSI).append(
    h('span', {}, led('g', true), 'Sous tension'),
    h('span', {}, led('r', T || s.processus, !s.evac), 'Alarme restreinte'),
    h('span', {}, led('y', T || !!s.tempo, true), 'Temporisation'),
    h('span', {}, led('r', T || s.evac, true), 'Évacuation'),
    h('span', {}, led('y', T || s.das.some((d) => d.pos === 'defaut'), true), 'Défaut DAS'));
  clear(P.das).append(...s.das.map((d) => h('li', { title: d.aide },
    h('span', {}, h('b', {}, d.nom), h('small', {}, d.fonction)),
    h('span', { class: 'pos ' + d.pos }, d.pos === 'attente' ? 'Attente' : d.pos === 'securite' ? 'Sécurité' : 'Défaut'))));
  P.evacBtn.classList.toggle('armed', Date.now() - armEvac < 4000);

  // terrain (reconstruit seulement si la liste change)
  const list = s.fieldActions();
  const key = list.map((f) => f.id).join('|');
  if (key !== fieldKey) {
    fieldKey = key;
    clear(P.field).append(...list.map((f) => h('button', { type: 'button', class: 'ghost fa', onclick: () => fieldAct(f) }, h('span', {}, f.icon || '•'), f.label)));
  }
  const fmtLine = (m) => h('li', { class: m.kind }, h('time', {}, fmtTime(m.t)), ' ', m.text);
  if (P.radio.childElementCount !== s.radio.length) clear(P.radio).append(...(s.radio.length ? s.radio.map(fmtLine) : [h('li', { class: 'muted' }, 'Aucun message pour l’instant.')]));
  if (P.journal.childElementCount !== s.journal.length) clear(P.journal).append(...s.journal.map(fmtLine));

  if (mode === 'guide') P.hint.textContent = '🧭 ' + hint(s);
  sounds.set(s.evac ? 'evac' : s.buzzer ? 'buzzer' : null);
}

// --- conseils du mode guidé
function hint(s) {
  const scn = s.scn, f = s.flags, ld = f.ld || {};
  if (s.t < 3 && !s.feu && !s.derangement) return 'Observez la centrale : tout est en veille (voyants verts). Lisez la situation en haut si besoin.';
  if (scn.id === 'travaux') {
    if (f.phase === 'avant') {
      if (!f.permis) return 'Avant toute neutralisation, vérifiez le permis de feu (action terrain).';
      if (!s.zone('Z4').hs && !s.feu) return s.level < 2 ? 'Prenez la clé niveau 2 pour pouvoir mettre une zone hors service.' : 'Mettez hors service uniquement la zone ZD04.';
      if (s.feu) return 'Trop tard : la soudure a déclenché la zone. Levée de doute, puis traitez l’alarme.';
      if (!f.surv) return 'Organisez la surveillance pendant les travaux.';
      if ((f.consigne || 0) < 1) return 'Tracez la mise hors service (consigner).';
      return 'Tout est prêt : passez à la fin des travaux (avance rapide).';
    }
    if (!f.post) return 'Les travaux sont finis : organisez la surveillance après travaux.';
    if (s.zones.some((z) => z.hs)) return 'Remettez la zone ZD04 en service.';
    if ((f.consigne || 0) < 2) return 'Tracez la remise en service.';
  }
  if (scn.id === 'derangement' && !s.feu) {
    if (s.buzzer) return 'Un voyant jaune : arrêtez le buzzer et lisez le libellé. Ce n’est pas un feu.';
    if (!f.vuParking) return 'Allez constater sur place (levée de doute en ZD06), sans toucher à l’installation.';
    if (!f.mainteneur) return 'Un défaut de ligne ne se répare pas depuis la centrale : appelez le mainteneur.';
    if (!f.ronde) return 'La zone ne détecte plus rien : organisez des rondes.';
    if (!f.consigne) return 'Consignez au registre de sécurité.';
    if (!f.info) return 'Informez le responsable.';
    return 'Situation sous contrôle en attendant le mainteneur : terminez l’exercice.';
  }
  const feux = s.zones.filter((z) => z.etat === 'feu');
  if (f.feuConfirme) {
    if (!f.appel18) return 'Feu confirmé : appelez immédiatement les sapeurs-pompiers.';
    if (!s.evac) return 'Déclenchez l’évacuation générale sans attendre la fin de la temporisation (bouton sous capot : deux appuis).';
    if (scn.id === 'reserve' && !f.pmr) return 'Pensez à la personne en fauteuil au R+1.';
    if (scn.id === 'reserve' && !f.accueil) return 'Organisez l’accueil des secours.';
    return 'Ne touchez plus à la centrale : elle reste en l’état pour les secours. Terminez l’exercice.';
  }
  if (feux.length) {
    const z = feux[0];
    if (s.buzzer) return `Alarme feu ${z.code} : arrêtez le signal sonore de la centrale, puis lisez l’afficheur.`;
    if (!ld[z.id]) return `Faites lever le doute en ${z.code} (${z.lieu}). La temporisation tourne.`;
    if (z.cause) return f.causeVue || scn.id === 'travaux' ? 'La cause est identifiée : supprimez-la sur place (action terrain) avant de réarmer.' : 'Attendez le retour de la levée de doute.';
    if (s.level < 2) return 'Cause supprimée : prenez la clé niveau 2 pour réarmer.';
    return 'Réarmez l’ECS.';
  }
  if (s.evac) return 'Pas de feu : arrêtez l’évacuation (niveau 2) avec l’accord du responsable.';
  if (s.processus) return s.level < 2 ? 'Prenez la clé niveau 2.' : 'L’ECS est en veille : réarmez maintenant le CMSI.';
  if (s.dasSecurite) return 'Remettez les DAS en position d’attente (et vérifiez sur le terrain).';
  if (!f.consigne) return 'Consignez l’événement (main courante / registre).';
  if (s.level === 2) return 'Rendez la clé : retour au niveau 1.';
  return 'L’installation est en veille. Terminez l’exercice pour voir votre bilan.';
}

// --- fin et débriefing
async function finish() {
  if (!sim) return;
  if (!(await ask('Terminer l’exercice et afficher le bilan ?', 'Terminer'))) return;
  if (!sim) return;
  stopLoop(); sim.end();
  const r = evaluate(sim);
  store.addResult({ type: 'scenario', id: sim.scn.id, titre: sim.scn.titre, mode, score: r.score, acquis: r.acquis, duree: r.duree });
  const scn = sim.scn;
  const root = clear($('#sim'));
  root.append(
    h('h2', {}, 'Bilan – ', scn.titre),
    h('div', { class: `card result ${r.acquis ? 'ok' : 'ko'}` },
      h('div', { class: 'score' }, `${r.score} %`),
      h('div', {}, h('b', {}, r.acquis ? '✅ Objectifs atteints' : '🔁 À retravailler'),
        h('p', { class: 'small' }, `Durée : ${fmtTime(r.duree)} · mode ${mode === 'guide' ? 'guidé' : 'évaluation'}`),
        r.critiques.length ? h('p', { class: 'small' }, 'Point(s) critique(s) manqué(s) : ', r.critiques.map((c) => c.label).join(' ; ')) : null)),
    h('div', { class: 'card' }, h('h3', {}, 'Critères'),
      h('ul', { class: 'crit' }, ...r.res.map((c) => h('li', { class: c.reussi ? 'ok' : 'ko' },
        h('span', { 'aria-hidden': 'true' }, c.reussi ? '✔' : '✘'),
        h('span', {}, c.label, c.critique ? h('b', { class: 'crit-tag' }, ' critique') : null, h('small', { class: 'nat' }, NATURE[c.nature]))))),
      h('p', { class: 'small muted' }, 'Acquis = aucun point critique manqué et au moins 70 % des points.')),
    h('div', { class: 'card note' }, h('h3', {}, 'À retenir'), h('ul', {}, ...scn.debrief.map((d) => h('li', {}, d)))),
    h('details', { class: 'card' }, h('summary', {}, 'Revoir le déroulé (historique de la centrale)'),
      h('ol', { class: 'feed small' }, ...[...sim.journal].reverse().map((m) => h('li', { class: m.kind }, h('time', {}, fmtTime(m.t)), ' ', m.text)))),
    h('div', { class: 'actions' },
      h('button', { class: 'primary', type: 'button', onclick: () => brief(scn) }, '↻ Rejouer'),
      h('button', { class: 'ghost', type: 'button', onclick: renderPicker }, 'Autre scénario'),
      h('button', { class: 'ghost', type: 'button', onclick: () => show('bilan') }, 'Mon bilan')));
  sim = null; P.lcd1 = null;
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- Quiz
let quiz = null;
function renderQuizHome() {
  const root = clear($('#quiz'));
  root.append(
    h('div', { class: 'card note' }, h('p', {}, `${QUESTIONS.length} questions sur la conduite d’un SSI. Chaque réponse est expliquée et indique s’il s’agit d’une obligation, d’une norme, d’une bonne pratique ou d’un retour terrain.`)),
    h('div', { class: 'actions' },
      h('button', { class: 'primary big', type: 'button', onclick: () => startQuiz(10) }, 'Quiz rapide (10 questions)'),
      h('button', { class: 'ghost big', type: 'button', onclick: () => startQuiz(QUESTIONS.length) }, `Quiz complet (${QUESTIONS.length} questions)`)));
}
function startQuiz(n) {
  quiz = { qs: shuffle(QUESTIONS).slice(0, n).map((q) => ({ ...q, order: shuffle(q.c.map((_, i) => i)) })), i: 0, good: 0, answered: false };
  renderQuestion();
}
function renderQuestion() {
  const root = clear($('#quiz'));
  const q = quiz.qs[quiz.i];
  const expl = h('div', { class: 'expl', role: 'status', 'aria-live': 'polite' });
  const next = h('button', { class: 'primary big', type: 'button', hidden: true, onclick: () => { quiz.i++; quiz.answered = false; quiz.i < quiz.qs.length ? renderQuestion() : endQuiz(); } }, quiz.i + 1 < quiz.qs.length ? 'Question suivante →' : 'Voir le résultat');
  const choices = q.order.map((ci) => h('button', { type: 'button', class: 'choice', onclick: (e) => {
    if (quiz.answered) return; quiz.answered = true;
    const ok = ci === q.a; if (ok) quiz.good++;
    for (const b of choices) { b.disabled = true; if (Number(b.dataset.ci) === q.a) b.classList.add('right'); }
    if (!ok) e.currentTarget.classList.add('wrong');
    expl.append(h('p', {}, h('b', {}, ok ? '✔ Bonne réponse. ' : '✘ Non. '), q.e), h('span', { class: 'tag ' + q.n.toLowerCase() }, NATURE_Q[q.n]));
    next.hidden = false; next.focus();
  }, 'data-ci': String(ci) }, q.c[ci]));
  root.append(
    h('p', { class: 'muted' }, `Question ${quiz.i + 1} / ${quiz.qs.length}`),
    h('progress', { max: String(quiz.qs.length), value: String(quiz.i) }),
    h('h2', { class: 'q' }, q.q), h('div', { class: 'choices' }, ...choices), expl, next);
}
function endQuiz() {
  const score = Math.round((quiz.good / quiz.qs.length) * 100);
  store.addResult({ type: 'quiz', id: 'quiz', titre: `Quiz (${quiz.qs.length} questions)`, score, acquis: score >= 80, detail: `${quiz.good}/${quiz.qs.length}` });
  const root = clear($('#quiz'));
  root.append(
    h('div', { class: `card result ${score >= 80 ? 'ok' : 'ko'}` }, h('div', { class: 'score' }, `${quiz.good}/${quiz.qs.length}`),
      h('div', {}, h('b', {}, score >= 80 ? '✅ Bien maîtrisé' : '🔁 À revoir'), h('p', { class: 'small' }, 'Seuil de réussite : 80 %. Relisez les fiches « Apprendre » sur les points manqués.'))),
    h('div', { class: 'actions' }, h('button', { class: 'primary', type: 'button', onclick: renderQuizHome }, 'Recommencer'), h('button', { class: 'ghost', type: 'button', onclick: () => show('bilan') }, 'Mon bilan')));
}

// ---------------------------------------------------------------- Bilan
function renderBilan() {
  const d = store.load();
  const root = clear($('#bilan'));
  const nom = h('input', { id: 'nom', value: d.stagiaire, autocomplete: 'name', maxlength: '80' });
  const eta = h('input', { id: 'eta', value: d.etablissement, autocomplete: 'organization', maxlength: '120' });
  const persist = () => { const x = store.load(); x.stagiaire = nom.value.trim(); x.etablissement = eta.value.trim(); store.save(x); $('#printWho').textContent = `${x.stagiaire || '—'} · ${x.etablissement || '—'}`; };
  nom.addEventListener('change', persist); eta.addEventListener('change', persist);

  const byScn = SCENARIOS.map((s) => {
    const r = d.resultats.filter((x) => x.type === 'scenario' && x.id === s.id);
    const ev = r.filter((x) => x.mode === 'eval');
    const best = (ev.length ? ev : r).sort((a, b) => b.score - a.score)[0];
    return { s, n: r.length, best };
  });
  const quizzes = d.resultats.filter((x) => x.type === 'quiz');
  const bestQuiz = [...quizzes].sort((a, b) => b.score - a.score)[0];
  const fmtD = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

  root.append(
    h('div', { class: 'print-only print-head' }, h('img', { src: 'icons/qsenord-logo.png', alt: 'QSE NORD', width: '129', height: '40' }),
      h('div', {}, h('b', {}, 'Relevé d’entraînement – Simulateur SSI'), h('div', { id: 'printWho' }, `${d.stagiaire || '—'} · ${d.etablissement || '—'}`), h('small', {}, 'Édité le ', new Date().toLocaleDateString('fr-FR')))),
    h('div', { class: 'card no-print' },
      h('label', { for: 'nom' }, 'Nom et prénom'), nom,
      h('label', { for: 'eta' }, 'Établissement'), eta,
      h('p', { class: 'small muted' }, 'Ces informations et vos résultats restent sur cet appareil. Rien n’est envoyé.')),
    h('h2', { class: 'section' }, 'Scénarios'),
    h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Scénario'), h('th', {}, 'Essais'), h('th', {}, 'Meilleur résultat'), h('th', {}, 'Statut'))),
      h('tbody', {}, ...byScn.map(({ s, n, best }) => h('tr', {}, h('td', {}, s.titre), h('td', {}, String(n)),
        h('td', {}, best ? `${best.score} % (${best.mode === 'eval' ? 'évaluation' : 'guidé'}, ${fmtD(best.date)})` : '—'),
        h('td', {}, !best ? 'Non fait' : best.acquis && best.mode === 'eval' ? '✅ Acquis' : best.acquis ? '🟡 Réussi en guidé' : '🔁 À revoir'))))),
    h('h2', { class: 'section' }, 'Quiz'),
    h('p', {}, bestQuiz ? `Meilleur score : ${bestQuiz.detail} (${bestQuiz.score} %) le ${fmtD(bestQuiz.date)} – ${quizzes.length} tentative(s).` : 'Pas encore de quiz réalisé.'),
    h('p', { class: 'small muted' }, 'Ce relevé retrace l’utilisation d’un outil d’entraînement. Il ne constitue ni une attestation de formation ni une habilitation à intervenir sur un SSI : l’exploitant reste responsable de désigner et de former son personnel sur l’installation réelle.'),
    h('div', { class: 'actions no-print' },
      h('button', { class: 'primary', type: 'button', onclick: () => { persist(); try { window.print(); } catch { toast('Impression indisponible ici : ouvrez l’application dans le navigateur.'); } } }, '🖨️ Imprimer / PDF'),
      h('button', { class: 'ghost', type: 'button', onclick: async () => { if (await ask('Effacer tous les résultats enregistrés sur cet appareil ?', 'Effacer')) { store.reset(); renderBilan(); } } }, 'Effacer les résultats')));
}

// ---------------------------------------------------------------- Infos
function renderInfo() {
  const root = clear($('#info'));
  const p = (...k) => h('p', {}, ...k);
  root.append(
    h('div', { class: 'card qse' },
      h('img', { class: 'qse-logo', src: 'icons/qsenord-logo.png', alt: 'QSE NORD – Prévenir, Former, Protéger', width: '220', height: '68' }),
      p('Application d’entraînement proposée par ', h('b', {}, 'QSE NORD'), ', organisme de formation et de conseil en prévention des risques (Hauts-de-France).'),
      p('« Je ne vous aide pas à être en règle. Je vous aide à être prêt. »'),
      h('a', { class: 'primary', href: 'https://www.qsenord.com', target: '_blank', rel: 'noopener' }, 'Former votre équipe sur votre SSI')),
    h('div', { class: 'card warn' }, h('h3', {}, 'Avertissement'),
      p('Ce simulateur reproduit un SSI de catégorie A générique. Les libellés, touches, niveaux d’accès, durées de temporisation et procédures de réarmement varient selon les fabricants et les installations. Seules font foi la notice d’exploitation de votre matériel, les consignes de votre établissement et les indications de votre mainteneur.'),
      p('Il complète une formation encadrée ; il ne la remplace pas. Il ne forme pas au métier d’agent de sécurité incendie (SSIAP).')),
    h('div', { class: 'card' }, h('h3', {}, 'Sources'), h('ul', { class: 'notes' },
      h('li', {}, 'Code du travail, articles R4227-34 à R4227-41 (alarme, consignes, exercices) – Légifrance.'),
      h('li', {}, 'Règlement de sécurité contre l’incendie dans les ERP (arrêté du 25 juin 1980 modifié), articles MS 46, MS 53 et suivants.'),
      h('li', {}, 'Normes NF S 61-931 à 61-940 (SSI), NF S 61-933 (exploitation et maintenance), série EN 54 (détection), NF S 32-001 (signal d’évacuation).'),
      h('li', {}, 'INRS, brochure ED 990 « Incendie et lieu de travail ».'))),
    h('div', { class: 'card' }, h('h3', {}, 'Vie privée'),
      p('Aucun compte, aucun cookie, aucune mesure d’audience. Les résultats et le nom saisi restent dans le navigateur de cet appareil. L’application fonctionne hors connexion une fois ouverte.')),
    h('p', { class: 'small muted center' }, `Simulateur SSI v${APP_VERSION}`));
}

// ---------------------------------------------------------------- démarrage
renderLearn(); renderPicker(); renderQuizHome(); renderInfo();
show(location.hash.slice(1) || 'learn');
window.addEventListener('beforeunload', (e) => { if (sim && !sim.ended) { e.preventDefault(); e.returnValue = ''; } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
