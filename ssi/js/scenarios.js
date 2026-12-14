// Site fictif et scénarios d'entraînement.
// Chaque critère d'évaluation précise sa nature : réglementaire (obligation), norme/notice,
// ou bonne pratique. On ne présente jamais une bonne pratique comme une obligation.

export const SITE = {
  nom: 'Espace Les Tilleuls',
  desc: 'ERP fictif de 3e catégorie (accueil du public, bureaux, restaurant du personnel, parking). SSI de catégorie A avec équipement d’alarme de type 1.',
  tempo: 180,
  zones: [
    { id: 'Z1', code: 'ZD01', nom: 'Déclencheurs manuels RDC', lieu: 'Hall, sorties, couloirs du rez-de-chaussée', type: 'DM', das: ['C1', 'F1', 'V', 'I'] },
    { id: 'Z2', code: 'ZD02', nom: 'Déclencheurs manuels R+1', lieu: 'Paliers et sorties de l’étage', type: 'DM', das: ['C2', 'V', 'I'] },
    { id: 'Z3', code: 'ZD03', nom: 'Restaurant du personnel', lieu: 'RDC, aile est – cuisine et salle', type: 'DET', das: ['C1', 'F1', 'V', 'I'] },
    { id: 'Z4', code: 'ZD04', nom: 'Réserve – atelier', lieu: 'RDC, arrière du bâtiment, local 012', type: 'DET', das: ['C1', 'V', 'I'] },
    { id: 'Z5', code: 'ZD05', nom: 'Bureaux R+1', lieu: 'Étage, bureaux 101 à 118', type: 'DET', das: ['C2', 'V', 'I'] },
    { id: 'Z6', code: 'ZD06', nom: 'Parking S-1', lieu: 'Sous-sol, 40 places', type: 'DET', das: ['C3', 'V', 'I'] }
  ],
  das: [
    { id: 'C1', nom: 'Portes coupe-feu RDC', fonction: 'Compartimentage', manuel: true, aide: 'Portes maintenues ouvertes par ventouses : elles se ferment. Pour les remettre en attente, il faut les rouvrir à la main.' },
    { id: 'C2', nom: 'Portes coupe-feu R+1', fonction: 'Compartimentage', manuel: true, aide: 'Idem RDC.' },
    { id: 'C3', nom: 'Porte coupe-feu parking', fonction: 'Compartimentage', manuel: true, aide: 'Porte d’accès au parking.' },
    { id: 'F1', nom: 'Désenfumage hall-restaurant', fonction: 'Désenfumage', manuel: true, aide: 'Ouvrants en façade et volets : ils s’ouvrent pour évacuer les fumées.' },
    { id: 'V', nom: 'Arrêt ventilation (CTA)', fonction: 'Arrêt technique', aide: 'La centrale de traitement d’air s’arrête pour ne pas propager les fumées.' },
    { id: 'I', nom: 'Déverrouillage des issues', fonction: 'Évacuation', aide: 'Les portes à contrôle d’accès se déverrouillent.' },
    { id: 'S', nom: 'Rappel ascenseur', fonction: 'Arrêt technique', general: true, aide: 'L’ascenseur est renvoyé au niveau d’évacuation.' }
  ]
};

// ------------------------------------------------------------------ outils d'évaluation
const did = (s, a, arg) => s.trace.some((x) => x.a === a && (arg === undefined || x.arg === arg));
const okDid = (s, a, arg) => s.trace.some((x) => x.a === a && x.ok && (arg === undefined || x.arg === arg));
const first = (s, a, pred = () => true) => { const x = s.trace.find((y) => y.a === a && pred(y)); return x ? x.t : Infinity; };
// ordre des actions (indice dans la trace, plus fiable que l'heure pour deux actions rapprochées)
const idx = (s, a, pred = () => true) => { const i = s.trace.findIndex((y) => y.a === a && pred(y)); return i < 0 ? Infinity : i; };
const ldT = (s, zone) => idx(s, 'terrain:leveeDoute', (x) => x.arg === zone);
const rearmTried = (s) => idx(s, 'rearmECS');
const back1 = (s) => s.level === 1;
const ALL_REARMED = (s) => !s.feu && !s.processus && !s.evac && s.das.every((d) => d.pos === 'attente');

export const NATURE = {
  oblig: 'Obligation réglementaire',
  norme: 'Norme / notice constructeur',
  bp: 'Bonne pratique'
};

// ------------------------------------------------------------------ scénarios
export const SCENARIOS = [
  {
    id: 'cuisine',
    titre: 'Alarme au restaurant',
    niveau: 'Débutant',
    duree: '5 min',
    resume: 'Un détecteur se déclenche en cuisine à l’heure du service. Vrai feu ou fumée de cuisson ?',
    contexte: 'Mardi, 11 h 52. Vous êtes à l’accueil, à côté de la centrale. Le restaurant du personnel prépare le service de midi. Un collègue, Karim, est disponible avec une radio pour aller voir.',
    objectifs: ['Lire et localiser l’alarme', 'Faire lever le doute avant la fin de la temporisation', 'Réarmer dans le bon ordre après avoir supprimé la cause', 'Tracer l’événement'],
    timeline: [{ at: 3, run: (s) => s.detect('Z3', 'Détecteur optique 03.04 – cuisine') }],
    recon(s, z) {
      if (z.id !== 'Z3') return `${z.code} : rien d’anormal. (L’alarme est en ${s.zone('Z3').code}.)`;
      s.flags.causeVue = true;
      return 'Karim (radio) : « Cuisine : un plat a brûlé dans le four, beaucoup de fumée grise, aucune flamme, le chef a coupé le four. Personne n’est blessé. »';
    },
    field: [
      {
        id: 'aerer', label: 'Faire aérer la cuisine (supprimer la cause)', icon: '🌬️', show: (s) => s.flags.causeVue,
        run(s) { s.zone('Z3').cause = false; s.flags.aere = true; return { msg: 'Karim : « Fenêtres ouvertes, la fumée se dissipe. Le détecteur ne voit plus de fumée. »' }; }
      }
    ],
    criteres: [
      { id: 'buzz', label: 'Arrêter le signal sonore de la centrale', nature: 'bp', poids: 1, ok: (s) => did(s, 'arretBuzzer') },
      { id: 'ld', label: 'Faire lever le doute dans la bonne zone (ZD03)', nature: 'bp', poids: 3, critique: true, ok: (s) => did(s, 'terrain:leveeDoute', 'Z3') },
      { id: 'ldAvant', label: 'Lever le doute avant de réarmer', nature: 'bp', poids: 3, critique: true, ok: (s) => ldT(s, 'Z3') < rearmTried(s) },
      { id: 'tempo', label: 'Traiter l’alarme avant la fin de la temporisation (pas d’évacuation inutile)', nature: 'bp', poids: 2, ok: (s) => s.evacSource !== 'tempo' },
      { id: 'cause', label: 'Supprimer la cause avant de réarmer', nature: 'norme', poids: 2, ok: (s) => !s.trace.some((x) => x.a === 'rearmECS' && x.note === 'cause') },
      { id: 'rearm', label: 'Réarmer ECS, puis CMSI, puis remettre les DAS en attente', nature: 'norme', poids: 3, ok: ALL_REARMED },
      { id: 'pas18', label: 'Ne pas engager les secours pour une fausse alarme identifiée', nature: 'bp', poids: 1, ok: (s) => !s.flags.appel18 },
      { id: 'trace', label: 'Consigner l’événement', nature: 'bp', poids: 2, ok: (s) => s.flags.consigne },
      { id: 'cle', label: 'Revenir au niveau d’accès 1', nature: 'bp', poids: 1, ok: back1 }
    ],
    debrief: [
      'Couper le buzzer n’annule rien : la temporisation continue. C’est juste du silence pour réfléchir.',
      'Les portes coupe-feu se sont fermées et le désenfumage s’est ouvert dès la détection, sans attendre l’évacuation. Après réarmement, il faut les remettre en attente, parfois à la main.',
      'Une fumée de cuisson qui déclenche, c’est une fausse alarme « explicable ». Si elle se répète, on en parle au mainteneur (type ou emplacement de détecteur), on ne met pas la zone hors service.'
    ]
  },
  {
    id: 'reserve',
    titre: 'Feu dans la réserve',
    niveau: 'Débutant',
    duree: '4 min',
    resume: 'Détection dans la réserve. La levée de doute confirme un début d’incendie.',
    contexte: 'Jeudi, 16 h 10. 140 personnes dans l’établissement, dont une personne en fauteuil roulant au R+1. Vous êtes au poste de sécurité. Léa, agent d’accueil formée à l’évacuation, peut aller voir avec une radio.',
    objectifs: ['Confirmer le feu sans s’exposer', 'Alerter les secours sans délai', 'Déclencher l’évacuation sans attendre la fin de la temporisation', 'Ne surtout pas réarmer'],
    timeline: [{ at: 3, run: (s) => s.detect('Z4', 'Détecteur optique 04.02 – local 012') }],
    recon(s, z) {
      if (z.id !== 'Z4') return `${z.code} : rien d’anormal. (L’alarme est en ${s.zone('Z4').code}.)`;
      s.flags.feuConfirme = s.t;
      return 'Léa (radio) : « Réserve : de la fumée noire sort sous la porte, la poignée est chaude. Je n’ouvre pas. Je ferme le couloir et je reviens. »';
    },
    field: [
      {
        id: 'accueil', label: 'Envoyer quelqu’un accueillir et guider les secours', icon: '🚒', show: (s) => s.flags.appel18,
        run(s) { s.flags.accueil = true; return { msg: 'Un agent attend les sapeurs-pompiers à l’entrée avec les plans, les clés et le point de situation (zone ZD04, une personne à mobilité réduite à l’espace d’attente du R+1).' }; }
      },
      {
        id: 'pmr', label: 'Faire prendre en charge la personne en fauteuil (R+1)', icon: '♿', show: (s) => s.evac,
        run(s) { s.flags.pmr = true; return { msg: 'La personne est accompagnée vers l’espace d’attente sécurisé du R+1 ; sa position est transmise aux secours.' }; }
      },
      {
        id: 'extincteur', label: 'Demander à Léa d’ouvrir la réserve et d’attaquer au CO2', icon: '🧯', show: (s) => s.flags.feuConfirme,
        run(s) { s.flags.ouvert = true; return { ok: false, note: 'danger', msg: 'Léa : « J’ouvre… » Fumée noire massive, la chaleur la fait reculer. Porte chaude + fumée noire = ne jamais ouvrir : risque d’embrasement. Elle referme et évacue.' }; }
      }
    ],
    criteres: [
      { id: 'ld', label: 'Faire reconnaître la zone ZD04', nature: 'bp', poids: 2, ok: (s) => did(s, 'terrain:leveeDoute', 'Z4') },
      { id: '18', label: 'Alerter les sapeurs-pompiers', nature: 'oblig', poids: 3, critique: true, ok: (s) => s.flags.appel18 },
      { id: 'evac', label: 'Déclencher l’évacuation générale sans attendre la fin de la temporisation', nature: 'bp', poids: 3, critique: true, ok: (s) => s.evacSource === 'manuel' },
      { id: 'vite', label: 'Évacuer dans la minute qui suit la confirmation du feu', nature: 'bp', poids: 1, ok: (s) => s.flags.feuConfirme && first(s, 'evacuation') - s.flags.feuConfirme <= 60 },
      { id: 'pasRearm', label: 'Ne jamais réarmer ni arrêter l’évacuation pendant un feu', nature: 'bp', poids: 3, critique: true, ok: (s) => !did(s, 'rearmECS') && !did(s, 'arretEvac') && !did(s, 'rearmCMSI') && !did(s, 'horsService') },
      { id: 'porte', label: 'Ne pas faire ouvrir une porte chaude', nature: 'bp', poids: 2, critique: true, ok: (s) => !s.flags.ouvert },
      { id: 'pmr', label: 'Prendre en charge la personne à mobilité réduite', nature: 'oblig', poids: 2, ok: (s) => s.flags.pmr },
      { id: 'accueil', label: 'Organiser l’accueil des secours', nature: 'bp', poids: 2, ok: (s) => s.flags.accueil }
    ],
    debrief: [
      'Feu confirmé = on n’attend pas la fin de la temporisation. Elle sert à lever le doute, pas à « gagner du temps ».',
      'Porte chaude, fumée noire sous la porte : on n’ouvre pas. On ferme, on isole, on évacue, on guide les secours.',
      'Les personnes à mobilité réduite font partie de l’évacuation : espace d’attente sécurisé, quelqu’un qui sait qu’elles y sont, information des secours.',
      'Le SSI reste en l’état jusqu’à l’arrivée des secours. Le réarmement se fera après, avec leur accord.'
    ]
  },
  {
    id: 'dm',
    titre: 'Déclencheur manuel enfoncé',
    niveau: 'Intermédiaire',
    duree: '5 min',
    resume: 'Un déclencheur manuel est actionné dans le hall. Aucun feu… mais la centrale refuse de se calmer.',
    contexte: 'Samedi, 10 h 35. Activité jeunesse dans le hall. Vous êtes à l’accueil, la centrale est derrière vous. Votre collègue Mehdi a la clé des déclencheurs manuels et une radio.',
    objectifs: ['Localiser le déclencheur actionné', 'Comprendre pourquoi un réarmement échoue', 'Remettre le déclencheur en état avant de réarmer la centrale', 'Tracer'],
    timeline: [{ at: 3, run: (s) => s.detect('Z1', 'DM 01.03 – hall, sortie est') }],
    recon(s, z) {
      if (z.id !== 'Z1') return `${z.code} : rien d’anormal. (L’alarme est en ${s.zone('Z1').code}.)`;
      s.flags.causeVue = true;
      return 'Mehdi (radio) : « Hall, sortie est : le déclencheur 01.03 est enfoncé, un enfant a appuyé. Pas de fumée, pas d’odeur, rien d’autre. »';
    },
    field: [
      {
        id: 'rearmDM', label: 'Faire réarmer le déclencheur avec la clé', icon: '🔑', show: (s) => s.flags.causeVue,
        run(s) { s.zone('Z1').cause = false; s.flags.dmOk = true; return { msg: 'Mehdi : « Déclencheur 01.03 réarmé avec la clé, membrane en place. »' }; }
      }
    ],
    criteres: [
      { id: 'ld', label: 'Faire reconnaître la zone ZD01', nature: 'bp', poids: 3, critique: true, ok: (s) => did(s, 'terrain:leveeDoute', 'Z1') },
      { id: 'ldAvant', label: 'Lever le doute avant de réarmer', nature: 'bp', poids: 3, critique: true, ok: (s) => ldT(s, 'Z1') < rearmTried(s) },
      { id: 'dm', label: 'Réarmer le déclencheur sur place', nature: 'norme', poids: 2, ok: (s) => s.flags.dmOk },
      { id: 'tempo', label: 'Éviter une évacuation générale inutile', nature: 'bp', poids: 2, ok: (s) => s.evacSource !== 'tempo' },
      { id: 'rearm', label: 'Remettre l’installation en veille complète (ECS, CMSI, DAS)', nature: 'norme', poids: 3, ok: ALL_REARMED },
      { id: 'hs', label: 'Ne pas mettre la zone hors service pour faire taire l’alarme', nature: 'bp', poids: 2, critique: true, ok: (s) => !did(s, 'horsService') },
      { id: 'trace', label: 'Consigner l’événement', nature: 'bp', poids: 2, ok: (s) => s.flags.consigne },
      { id: 'cle', label: 'Revenir au niveau d’accès 1', nature: 'bp', poids: 1, ok: back1 }
    ],
    debrief: [
      'Un déclencheur manuel reste « en alarme » tant qu’il n’est pas réarmé sur place (clé, membrane ou vitre selon le modèle). Réarmer la centrale avant, c’est la faire repartir aussitôt.',
      'Plus généralement : on supprime la cause, puis on réarme. Jamais l’inverse.',
      'Si une zone repart sans cesse, on ne la met pas hors service pour avoir la paix : on cherche la cause et on appelle le mainteneur.'
    ]
  },
  {
    id: 'derangement',
    titre: 'Dérangement sur la ligne du parking',
    niveau: 'Intermédiaire',
    duree: '4 min',
    resume: 'Voyant jaune et buzzer : une zone ne surveille plus rien. Que faire, et surtout que ne pas faire ?',
    contexte: 'Lundi, 7 h 50. Prise de poste. Des travaux d’électricité ont eu lieu ce week-end au parking. Vous êtes seul(e) à l’accueil pour 30 minutes.',
    objectifs: ['Distinguer dérangement et alarme feu', 'Ne pas « bricoler » la centrale', 'Faire intervenir le mainteneur', 'Compenser la perte de surveillance et tracer'],
    timeline: [{ at: 3, run: (s) => s.fault('Z6', 'Défaut ligne (coupure) – détecteurs non surveillés') }],
    recon(s, z) {
      if (z.id !== 'Z6') return `${z.code} : rien d’anormal.`;
      s.flags.vuParking = true;
      return 'Ronde parking : pas de fumée ni d’odeur. Un boîtier de dérivation a été ouvert par les électriciens, un câble rouge pend. On ne touche à rien.';
    },
    mainteneur(s) {
      if (s.flags.vuParking) s.flags.mainteneurInfo = true;
      return s.flags.vuParking
        ? 'Mainteneur : « Câble de boucle sectionné, je passe dans la matinée. D’ici là, la zone parking ne détecte rien : organisez une surveillance et notez-le au registre. »'
        : 'Mainteneur : « Quel est le libellé exact et qu’avez-vous constaté sur place ? Je passe dans la matinée. »';
    },
    field: [
      {
        id: 'ronde', label: 'Organiser des rondes au parking jusqu’à la réparation', icon: '🚶', show: (s) => s.flags.mainteneur || s.flags.vuParking,
        run(s) { s.flags.ronde = true; return { msg: 'Rondes planifiées toutes les heures au parking, extincteur à portée, consigne passée à l’équipe suivante.' }; }
      },
      {
        id: 'responsable', label: 'Informer le responsable / chef d’établissement', icon: '📣',
        run(s) { s.flags.info = true; return { msg: 'Responsable informé : zone parking non surveillée, mainteneur prévenu, rondes en place.' }; }
      }
    ],
    criteres: [
      { id: 'buzz', label: 'Arrêter le buzzer et lire le libellé', nature: 'bp', poids: 1, ok: (s) => did(s, 'arretBuzzer') },
      { id: 'pasEvac', label: 'Ne pas déclencher l’évacuation pour un dérangement', nature: 'bp', poids: 2, critique: true, ok: (s) => !s.evac },
      { id: 'pasRearm', label: 'Ne pas multiplier les réarmements (au plus un essai)', nature: 'bp', poids: 1, ok: (s) => s.trace.filter((x) => x.a === 'rearmECS').length <= 1 },
      { id: 'pasHS', label: 'Ne pas mettre la zone hors service sans l’avis du mainteneur', nature: 'bp', poids: 1, ok: (s) => !did(s, 'horsService') },
      { id: 'voir', label: 'Aller constater sur place, sans toucher à l’installation', nature: 'bp', poids: 2, ok: (s) => s.flags.vuParking },
      { id: 'maint', label: 'Faire intervenir le mainteneur', nature: 'oblig', poids: 3, critique: true, ok: (s) => s.flags.mainteneur },
      { id: 'ronde', label: 'Mettre en place une mesure compensatoire (rondes)', nature: 'bp', poids: 2, ok: (s) => s.flags.ronde },
      { id: 'trace', label: 'Consigner au registre de sécurité', nature: 'bp', poids: 2, ok: (s) => s.flags.consigne },
      { id: 'info', label: 'Informer le responsable', nature: 'bp', poids: 1, ok: (s) => s.flags.info }
    ],
    debrief: [
      'Jaune = dérangement : la centrale vous dit qu’elle ne peut plus garantir sa mission sur une partie du bâtiment. Ce n’est pas un feu, mais ce n’est pas rien.',
      'Réarmer en boucle ne répare pas un câble coupé. Un essai, puis on appelle.',
      'Tant que la réparation n’est pas faite, quelqu’un doit « remplacer » la détection : rondes, consignes, information des équipes.'
    ]
  },
  {
    id: 'travaux',
    titre: 'Travaux par point chaud',
    niveau: 'Confirmé',
    duree: '6 min',
    resume: 'Un soudeur doit intervenir dans la réserve. Neutraliser la détection… proprement.',
    contexte: 'Mercredi, 13 h 55. Une entreprise extérieure doit souder un support métallique dans la réserve (ZD04) de 14 h à 15 h. Le responsable technique a validé l’intervention. Vous avez la clé niveau 2.',
    objectifs: ['Vérifier le permis de feu', 'Neutraliser uniquement la zone concernée', 'Compenser et tracer', 'Remettre en service à la fin et surveiller après les travaux'],
    setup(s) { s.flags.phase = 'avant'; },
    timeline: [
      { at: 50, when: (s) => s.flags.phase !== 'fini', run: (s) => { s.flags.soudureDemarree = true; s.say('Le soudeur commence à travailler dans la réserve.', 'info'); s.detect('Z4', 'Détecteur optique 04.02 – fumées de soudage'); } }
    ],
    recon(s, z) {
      if (z.id !== 'Z4') return `${z.code} : rien d’anormal.`;
      if (s.flags.soudureDemarree) { s.zone('Z4').cause = false; return 'Réserve : fumées de soudage, aucun départ de feu. Le soudeur a arrêté. La fumée se dissipe.'; }
      return 'Réserve : le soudeur prépare son matériel.';
    },
    field: [
      {
        id: 'permis', label: 'Vérifier le permis de feu', icon: '📄', show: (s) => s.flags.phase === 'avant',
        run(s) { s.flags.permis = true; return { msg: 'Permis de feu signé : zone ZD04, 14 h – 15 h, extincteur sur place, matériaux combustibles éloignés ou protégés, surveillance prévue après les travaux.' }; }
      },
      {
        id: 'surv', label: 'Mettre en place la surveillance pendant les travaux', icon: '👀', show: (s) => s.flags.phase === 'avant',
        run(s) { s.flags.surv = true; return { msg: 'Un surveillant reste avec le soudeur, extincteur adapté à portée de main.' }; }
      },
      {
        id: 'fin', label: 'Avance rapide : fin des travaux (15 h)', icon: '⏩', show: (s) => s.flags.phase === 'avant',
        run(s) { s.flags.phase = 'apres'; s.timeline = []; return { msg: '15 h 00 : le soudeur a terminé et range son matériel.', kind: 'info' }; }
      },
      {
        id: 'post', label: 'Organiser la surveillance après travaux', icon: '🕑', show: (s) => s.flags.phase === 'apres',
        run(s) { s.flags.post = true; return { msg: 'Rondes dans la réserve et les locaux voisins après les travaux, selon la durée prévue au permis de feu (un feu couvant peut démarrer longtemps après).' }; }
      }
    ],
    criteres: [
      { id: 'permis', label: 'Vérifier le permis de feu avant de neutraliser', nature: 'bp', poids: 2, ok: (s) => s.flags.permis && idx(s, 'terrain:permis') < idx(s, 'horsService') },
      { id: 'hs4', label: 'Mettre hors service la zone ZD04 avant le début des travaux', nature: 'bp', poids: 2, ok: (s) => first(s, 'horsService', (x) => x.arg === 'Z4' && x.ok) < 50 },
      { id: 'seule', label: 'Ne neutraliser que la zone concernée', nature: 'bp', poids: 3, critique: true, ok: (s) => !s.trace.some((x) => x.a === 'horsService' && x.ok && x.arg !== 'Z4') },
      { id: 'surv', label: 'Surveillance pendant les travaux', nature: 'bp', poids: 2, ok: (s) => s.flags.surv },
      { id: 'enService', label: 'Remettre la zone en service à la fin des travaux', nature: 'bp', poids: 3, critique: true, ok: (s) => !s.zones.some((z) => z.hs) },
      { id: 'post', label: 'Surveillance après travaux', nature: 'bp', poids: 2, ok: (s) => s.flags.post },
      { id: 'trace', label: 'Tracer la mise hors service et la remise en service', nature: 'bp', poids: 2, ok: (s) => (s.flags.consigne || 0) >= 2 },
      { id: 'calme', label: 'Pas d’évacuation inutile', nature: 'bp', poids: 1, ok: (s) => !s.evac },
      { id: 'cle', label: 'Revenir au niveau d’accès 1', nature: 'bp', poids: 1, ok: back1 }
    ],
    debrief: [
      'Neutraliser une zone, c’est rendre une partie du bâtiment aveugle. Ça se fait zone par zone, pour une durée connue, avec quelqu’un qui surveille à la place du détecteur.',
      'L’oubli de remise en service est l’un des écarts les plus fréquents en audit : une consigne écrite et une double trace (mise hors service + remise en service) évitent ça.',
      'Le permis de feu ne s’arrête pas quand le soudeur range son poste : la surveillance après travaux fait partie des mesures.'
    ]
  }
];

// ------------------------------------------------------------------ évaluation
export function evaluate(sim) {
  const res = sim.scn.criteres.map((c) => ({ ...c, reussi: !!c.ok(sim) }));
  const total = res.reduce((a, c) => a + c.poids, 0);
  const pts = res.reduce((a, c) => a + (c.reussi ? c.poids : 0), 0);
  const score = Math.round((pts / total) * 100);
  const critiques = res.filter((c) => c.critique && !c.reussi);
  const acquis = !critiques.length && score >= 70;
  return { res, score, critiques, acquis, duree: Math.round(sim.t) };
}
