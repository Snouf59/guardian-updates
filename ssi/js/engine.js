// Moteur du simulateur SSI (catégorie A générique : SDI + CMSI + DAS + UGA).
// Module pur, sans DOM : il est testé par tools/test-ssi.mjs.
//
// Modèle volontairement générique : chaque marque de centrale a ses libellés, ses touches
// et ses niveaux d'accès. Le simulateur enseigne la LOGIQUE (lire, lever le doute, décider,
// réarmer dans l'ordre, tracer), pas les touches d'un modèle précis.

export const ACTIONS = {
  // ECS (équipement de contrôle et de signalisation)
  arretBuzzer: { label: 'Arrêt signal sonore (ECS)', level: 1 },
  essaiVoyants: { label: 'Essai voyants', level: 1 },
  cle: { label: 'Clé niveau 2', level: 1 },
  rearmECS: { label: 'Réarmement ECS', level: 2 },
  horsService: { label: 'Mise hors service d’une zone', level: 2 },
  enService: { label: 'Remise en service d’une zone', level: 2 },
  // CMSI (centralisateur de mise en sécurité incendie)
  evacuation: { label: 'Évacuation générale (manuelle)', level: 1 },
  arretEvac: { label: 'Arrêt évacuation', level: 2 },
  rearmCMSI: { label: 'Réarmement CMSI', level: 2 },
  attenteDAS: { label: 'Remise en position d’attente des DAS', level: 2 }
};

const fmt = (sec) => {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
export { fmt as fmtTime };

export class Sim {
  constructor(site, scenario) {
    this.site = site;
    this.scn = scenario;
    this.t = 0;
    this.level = 1;
    this.buzzer = false;
    this.test = false;
    this.zones = site.zones.map((z) => ({ ...z, etat: 'veille', hs: false, cause: false, label2: '' }));
    this.das = site.das.map((d) => ({ ...d, pos: 'attente' }));
    this.secteur = true;
    this.processus = false;      // CMSI : processus d'alarme engagé
    this.tempo = null;           // { reste, total }
    this.evac = false;
    this.evacSource = null;      // 'tempo' | 'manuel'
    this.journal = [];           // historique de la centrale (ce que l'ECS affiche)
    this.radio = [];             // messages terrain (levée de doute, appels…)
    this.trace = [];             // actions du stagiaire, pour l'évaluation
    this.flags = {};             // faits de scénario (feu confirmé, permis vu…)
    this.timeline = [...(scenario.timeline || [])].sort((a, b) => a.at - b.at);
    this.ended = false;
    this.listeners = new Set();
    scenario.setup?.(this);
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(kind, data) { for (const fn of this.listeners) fn(kind, data); }

  zone(id) { return this.zones.find((z) => z.id === id); }
  get feu() { return this.zones.some((z) => z.etat === 'feu'); }
  get derangement() { return !this.secteur || this.zones.some((z) => z.etat === 'derang') || this.das.some((d) => d.pos === 'defaut'); }
  get horsService() { return this.zones.some((z) => z.hs); }
  get dasSecurite() { return this.das.some((d) => d.pos === 'securite'); }

  log(text, kind = 'info') { this.journal.unshift({ t: this.t, text, kind }); this.emit('log', text); }
  say(text, kind = 'radio') { this.radio.unshift({ t: this.t, text, kind }); this.emit('radio', text); }
  record(a, arg, ok, note) { this.trace.push({ a, arg, ok, t: this.t, note, ctx: { feu: this.feu, evac: this.evac, processus: this.processus, level: this.level } }); }

  // ------------------------------------------------------------ temps
  tick(dt) {
    if (this.ended) return;
    this.t += dt;
    while (this.timeline.length && this.timeline[0].at <= this.t) {
      const ev = this.timeline.shift();
      if (!ev.when || ev.when(this)) ev.run(this);
    }
    if (this.tempo && !this.evac) {
      this.tempo.reste -= dt;
      if (this.tempo.reste <= 0) {
        this.tempo = null;
        this.startEvac('tempo');
      }
    }
    this.emit('tick');
  }

  // ------------------------------------------------------------ événements « physiques »
  // Une zone détecte (détecteur automatique ou déclencheur manuel).
  detect(zoneId, label2 = '') {
    const z = this.zone(zoneId);
    if (!z || z.hs) { if (z) this.flags[`masque_${zoneId}`] = true; return false; }
    z.cause = true;
    if (z.etat === 'feu') return true;
    z.etat = 'feu';
    z.label2 = label2;
    this.buzzer = true;
    this.log(`FEU ${z.code} – ${z.nom}${label2 ? ' – ' + label2 : ''}`, 'feu');
    this.engage(z);
    this.emit('alarme', z);
    return true;
  }

  // Le CMSI reçoit l'information feu : DAS de la zone en sécurité + temporisation.
  engage(z) {
    for (const id of z.das || []) {
      const d = this.das.find((x) => x.id === id);
      if (!d || d.pos === 'securite') continue;
      if (d.panne) { d.pos = 'defaut'; this.log(`DÉFAUT DAS ${d.nom} : position de sécurité non atteinte`, 'derang'); }
      else { d.pos = 'securite'; this.log(`DAS ${d.nom} : position de sécurité`, 'cmsi'); }
    }
    if (!this.processus) {
      this.processus = true;
      if (!this.evac) {
        const total = this.scn.tempo ?? this.site.tempo;
        this.tempo = { reste: total, total };
        this.log(`Alarme restreinte – temporisation ${fmt(total)} avant évacuation générale`, 'cmsi');
      }
    }
  }

  fault(zoneId, text) {
    const z = this.zone(zoneId);
    z.etat = 'derang'; z.label2 = text; this.buzzer = true;
    this.log(`DÉRANGEMENT ${z.code} – ${z.nom} – ${text}`, 'derang');
    this.emit('alarme', z);
  }

  powerFail() {
    this.secteur = false; this.buzzer = true;
    this.log('DÉRANGEMENT ALIMENTATION – défaut secteur, fonctionnement sur batteries', 'derang');
    this.emit('alarme');
  }

  startEvac(source) {
    if (this.evac) return;
    this.evac = true; this.evacSource = source; this.tempo = null;
    this.log(source === 'tempo' ? 'ÉVACUATION GÉNÉRALE – fin de temporisation' : 'ÉVACUATION GÉNÉRALE – commande manuelle', 'feu');
    for (const d of this.das) if (d.general && d.pos === 'attente') { d.pos = 'securite'; this.log(`DAS ${d.nom} : position de sécurité`, 'cmsi'); }
    this.emit('evac');
  }

  // ------------------------------------------------------------ actions du stagiaire sur la centrale
  // Retourne { ok, msg } ; toute action est tracée.
  act(a, arg) {
    if (this.ended) return { ok: false, msg: 'Exercice terminé.' };
    const def = ACTIONS[a];
    if (def && def.level > this.level) {
      const msg = 'Accès refusé : niveau d’accès 2 requis (clé ou code de l’exploitant).';
      this.record(a, arg, false, 'niveau');
      return { ok: false, msg };
    }
    const r = this['_' + a](arg) || { ok: true };
    this.record(a, arg, r.ok, r.note);
    this.emit('change');
    return r;
  }

  _arretBuzzer() {
    if (!this.buzzer) return { ok: true, msg: 'Aucun signal sonore en cours.' };
    this.buzzer = false;
    this.log('Arrêt signal sonore ECS (le processus d’alarme continue)', 'action');
    return { ok: true, msg: 'Buzzer de la centrale arrêté. L’alarme, elle, n’est pas annulée : la temporisation continue.' };
  }

  _essaiVoyants() {
    this.test = true; setTimeout(() => { this.test = false; this.emit('change'); }, 2500);
    return { ok: true, msg: 'Essai voyants : tous les voyants doivent s’allumer. Un voyant éteint = à signaler au mainteneur.' };
  }

  _cle() {
    this.level = this.level === 1 ? 2 : 1;
    this.log(`Accès niveau ${this.level}`, 'action');
    return { ok: true, msg: this.level === 2 ? 'Niveau 2 : réarmements et mises hors service autorisés. Pensez à revenir au niveau 1.' : 'Retour au niveau 1.' };
  }

  _rearmECS() {
    const feux = this.zones.filter((z) => z.etat === 'feu');
    if (!feux.length && !this.zones.some((z) => z.etat === 'derang')) {
      this.buzzer = false;
      return { ok: true, msg: 'ECS réarmé : aucune alarme en cours.' };
    }
    let refeu = [];
    for (const z of feux) {
      if (z.cause) refeu.push(z);
      else { z.etat = 'veille'; z.label2 = ''; this.log(`Réarmement ${z.code} : retour en veille`, 'action'); }
    }
    for (const z of this.zones.filter((x) => x.etat === 'derang')) {
      if (this.flags[`repare_${z.id}`]) { z.etat = 'veille'; z.label2 = ''; this.log(`Réarmement ${z.code} : défaut disparu`, 'action'); }
      else this.log(`Réarmement ${z.code} : le défaut est toujours présent`, 'derang');
    }
    if (refeu.length) {
      this.buzzer = true;
      for (const z of refeu) this.log(`FEU ${z.code} – ${z.nom} : la cause est toujours présente, la zone repasse en alarme`, 'feu');
      return { ok: false, note: 'cause', msg: `Réarmement sans effet : ${refeu.map((z) => z.code).join(', ')} repasse en alarme feu. La cause (fumée, déclencheur enfoncé…) est toujours là.` };
    }
    this.buzzer = this.derangement && this.buzzer;
    return { ok: true, msg: this.processus ? 'ECS réarmé. Le CMSI reste à réarmer, puis les DAS à remettre en attente.' : 'ECS réarmé.' };
  }

  _horsService(id) {
    const z = this.zone(id);
    if (!z) return { ok: false, msg: 'Choisissez une zone.' };
    if (z.hs) return { ok: false, msg: `${z.code} est déjà hors service.` };
    z.hs = true;
    if (z.etat === 'feu') { z.etat = 'veille'; this.flags.hsSurFeu = true; }
    this.log(`MISE HORS SERVICE ${z.code} – ${z.nom}`, 'hs');
    return { ok: true, msg: `${z.code} hors service : plus aucune détection dans cette zone. Mesures compensatoires et traçabilité obligatoires.` };
  }

  _enService(id) {
    const z = this.zone(id);
    if (!z || !z.hs) return { ok: false, msg: 'Cette zone n’est pas hors service.' };
    z.hs = false;
    this.log(`REMISE EN SERVICE ${z.code} – ${z.nom}`, 'action');
    return { ok: true, msg: `${z.code} remise en service.` };
  }

  _evacuation() {
    if (this.evac) return { ok: true, msg: 'L’évacuation générale est déjà en cours.' };
    this.startEvac('manuel');
    return { ok: true, msg: 'Évacuation générale déclenchée : les diffuseurs sonores retentissent dans tout l’établissement.' };
  }

  _arretEvac() {
    if (!this.evac) return { ok: true, msg: 'Pas d’évacuation en cours.' };
    this.evac = false;
    this.log('Arrêt évacuation (diffuseurs sonores arrêtés)', 'action');
    return { ok: true, msg: 'Diffuseurs arrêtés. Le retour dans les locaux se décide avec les secours ou le responsable, pas avant.' };
  }

  _rearmCMSI() {
    if (!this.processus && !this.evac) return { ok: true, msg: 'Le CMSI est déjà en veille.' };
    if (this.feu) return { ok: false, note: 'ordre', msg: 'Réarmement CMSI refusé : une zone est encore en alarme feu sur l’ECS. Réarmez d’abord l’ECS.' };
    if (this.evac) return { ok: false, note: 'ordre', msg: 'Réarmement CMSI refusé : l’évacuation générale est en cours. Arrêtez d’abord l’évacuation (niveau 2).' };
    this.processus = false; this.tempo = null;
    this.log('Réarmement CMSI', 'action');
    return { ok: true, msg: this.dasSecurite ? 'CMSI réarmé. Les DAS restent en position de sécurité tant qu’ils ne sont pas remis en attente.' : 'CMSI réarmé.' };
  }

  _attenteDAS() {
    if (this.processus || this.evac) return { ok: false, note: 'ordre', msg: 'Impossible : le CMSI doit d’abord être réarmé.' };
    const list = this.das.filter((d) => d.pos === 'securite');
    const ko = this.das.filter((d) => d.pos === 'defaut');
    if (!list.length && !ko.length) return { ok: true, msg: 'Tous les DAS sont déjà en position d’attente.' };
    for (const d of list) { d.pos = 'attente'; this.log(`DAS ${d.nom} : position d’attente`, 'action'); }
    const manuels = list.filter((d) => d.manuel).map((d) => d.nom);
    let msg = 'DAS remis en position d’attente.';
    if (manuels.length) msg += ` Sur le terrain, vérifiez/réarmez à la main : ${manuels.join(', ')}.`;
    if (ko.length) msg += ` ${ko.map((d) => d.nom).join(', ')} reste en défaut : mainteneur.`;
    return { ok: true, msg };
  }

  // ------------------------------------------------------------ actions terrain (définies par le scénario)
  field(id, arg) {
    if (this.ended) return { ok: false, msg: 'Exercice terminé.' };
    const f = this.scn.field?.find((x) => x.id === id) || COMMON_FIELD.find((x) => x.id === id);
    if (!f) return { ok: false, msg: 'Action inconnue.' };
    const r = f.run(this, arg) || { ok: true };
    this.record('terrain:' + id, arg, r.ok !== false, r.note);
    if (r.msg) this.say(r.msg, r.kind || 'radio');
    this.emit('change');
    return r;
  }

  fieldActions() {
    const list = [...COMMON_FIELD, ...(this.scn.field || [])];
    return list.filter((f) => !f.show || f.show(this));
  }

  end() { this.ended = true; this.emit('end'); }

  // ------------------------------------------------------------ état pour l'affichage
  get display() {
    if (this.test) return ['ESSAI VOYANTS', 'Tous les voyants doivent être allumés'];
    const feu = this.zones.filter((z) => z.etat === 'feu');
    if (feu.length) {
      const z = feu[0];
      return [`FEU ${z.code}  ${z.nom}`, feu.length > 1 ? `+ ${feu.length - 1} autre(s) zone(s) en feu` : (z.label2 || z.lieu)];
    }
    const d = this.zones.find((x) => x.etat === 'derang');
    if (d) return [`DÉRANGEMENT ${d.code}`, d.label2];
    if (!this.secteur) return ['DÉRANGEMENT ALIM.', 'Défaut secteur – sur batteries'];
    const hs = this.zones.filter((x) => x.hs);
    if (hs.length) return ['VEILLE – HORS SERVICE', hs.map((z) => z.code).join(' ') + ' hors service'];
    return ['VEILLE', `${this.site.nom}`];
  }
}

// Actions terrain présentes dans tous les scénarios.
export const COMMON_FIELD = [
  {
    id: 'leveeDoute', label: 'Envoyer en levée de doute', needsZone: true, icon: '🔦',
    hint: 'Choisir la zone à reconnaître',
    run(s, zoneId) {
      const z = s.zone(zoneId);
      if (!z) return { ok: false, msg: 'Indiquez la zone à reconnaître.' };
      s.flags.ld = s.flags.ld || {};
      s.flags.ld[zoneId] = true;
      const out = s.scn.recon?.(s, z);
      return { msg: out || `${z.code} ${z.nom} : rien d’anormal constaté sur place (pas de fumée, pas d’odeur, pas de chaleur).` };
    }
  },
  {
    id: 'appel18', label: 'Appeler les sapeurs-pompiers (18 / 112)', icon: '📞',
    run(s) {
      s.flags.appel18 = true;
      return { msg: 'CTA-CODIS : « Sapeurs-pompiers, j’écoute. » Message passé : établissement, adresse, nature du sinistre, localisation, personnes concernées, accès. Ne raccrochez pas le premier.', kind: 'appel' };
    }
  },
  {
    id: 'consigner', label: 'Consigner (main courante / registre de sécurité)', icon: '📝',
    run(s) { s.flags.consigne = (s.flags.consigne || 0) + 1; return { msg: 'Consigné : heure, zone, cause, actions réalisées, état de l’installation, personnes prévenues.', kind: 'note' }; }
  },
  {
    id: 'mainteneur', label: 'Appeler le mainteneur', icon: '🛠️',
    run(s) { s.flags.mainteneur = true; return { msg: s.scn.mainteneur?.(s) || 'Mainteneur : « Si le défaut persiste ou si un équipement n’a pas fonctionné, on passe. Notez-le au registre. »', kind: 'appel' }; }
  }
];
