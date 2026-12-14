// Fiches « Apprendre ». Contenu statique écrit par QSE NORD (inséré en HTML : aucune donnée externe).
// Les étiquettes distinguent : [Obligation] texte réglementaire, [Norme] norme / notice, [Bonne pratique], [Terrain] retour d'expérience.

const tag = (k) => ({ O: '<span class="tag o">Obligation</span>', N: '<span class="tag n">Norme / notice</span>', B: '<span class="tag b">Bonne pratique</span>', T: '<span class="tag t">Retour terrain</span>' }[k]);

export const FICHES = [
  {
    id: 'role', icon: '🎯', titre: 'À quoi sert un SSI ?',
    html: `
<p>Le <b>système de sécurité incendie (SSI)</b> regroupe tout ce qui permet de <b>détecter</b> un incendie, de <b>mettre le bâtiment en sécurité</b> et de <b>faire évacuer</b> les occupants. Il ne combat pas le feu : il vous fait gagner du temps.</p>
<div class="duo">
  <div><h4>SDI – Système de détection incendie</h4><ul>
    <li><b>Détecteurs automatiques</b> (fumée, chaleur, flamme)</li>
    <li><b>Déclencheurs manuels</b> (DM, boîtiers rouges)</li>
    <li><b>ECS</b> : équipement de contrôle et de signalisation, le « cerveau » qui affiche les zones</li></ul></div>
  <div><h4>SMSI – Système de mise en sécurité</h4><ul>
    <li><b>CMSI</b> : centralisateur qui commande la mise en sécurité</li>
    <li><b>DAS</b> : dispositifs actionnés de sécurité (portes coupe-feu, désenfumage, arrêt ventilation, déverrouillage…)</li>
    <li><b>UGA</b> : unité de gestion d’alarme et ses diffuseurs sonores (l’alarme générale)</li></ul></div>
</div>
<p class="muted small">Le tout est secouru par une <b>alimentation de sécurité</b> (batteries) en cas de coupure secteur.</p>`
  },
  {
    id: 'categories', icon: '🔢', titre: 'Les catégories A à E',
    html: `
<p>Le règlement de sécurité ERP (arrêté du 25 juin 1980, articles MS 53 et suivants) classe les SSI en <b>5 catégories</b>, de la plus complète (A) à la plus simple (E). La catégorie de votre établissement est fixée selon son type, sa catégorie et l’avis de la commission de sécurité. ${tag('O')}</p>
<table class="tbl"><thead><tr><th>Cat.</th><th>Ce qu’elle comprend</th><th>Alarme associée</th></tr></thead><tbody>
<tr><td><b>A</b></td><td>Détection automatique + déclencheurs manuels + CMSI : la détection commande automatiquement la mise en sécurité</td><td>Type 1</td></tr>
<tr><td><b>B</b></td><td>Déclencheurs manuels + CMSI (pas de détection automatique)</td><td>Type 2a</td></tr>
<tr><td><b>C</b></td><td>DAS commandés depuis un dispositif de commande avec signalisation (DCS)</td><td>Selon l’établissement</td></tr>
<tr><td><b>D</b></td><td>DAS commandés manuellement (DCM)</td><td>Selon l’établissement</td></tr>
<tr><td><b>E</b></td><td>DAS autocommandés (ex. porte coupe-feu à fermeture automatique sur détecteur autonome)</td><td>Selon l’établissement</td></tr>
</tbody></table>
<p class="muted small">Le simulateur reproduit un SSI de catégorie A, le plus complet : qui sait conduire un A comprend les autres.</p>`
  },
  {
    id: 'vocabulaire', icon: '📖', titre: 'Le vocabulaire à maîtriser',
    html: `
<dl class="gloss">
<dt>Zone de détection (ZD)</dt><dd>Partie du bâtiment surveillée par un groupe de détecteurs. C’est ce que l’ECS affiche : <i>« FEU ZD03 Restaurant »</i>.</dd>
<dt>Alarme restreinte</dt><dd>Signal sonore et visuel <b>au poste de sécurité / à la centrale</b> uniquement. Le public n’entend rien.</dd>
<dt>Temporisation</dt><dd>Délai entre l’alarme restreinte et l’alarme générale, réglé à la mise en service. Il sert à <b>lever le doute</b>. Sur votre site, la durée est indiquée dans les consignes : connaissez-la.</dd>
<dt>Alarme générale (évacuation)</dt><dd>Les diffuseurs sonores retentissent dans tout l’établissement (ou la zone d’alarme) : tout le monde évacue.</dd>
<dt>Levée de doute (reconnaissance)</dt><dd>Aller voir sur place ce qui a déclenché, <b>sans s’exposer</b>.</dd>
<dt>Position d’attente / de sécurité</dt><dd>Un DAS est « en attente » en temps normal (porte ouverte sur ventouse) et « en sécurité » sur incendie (porte fermée).</dd>
<dt>Réarmement</dt><dd>Remise en veille de l’installation après disparition de la cause.</dd>
<dt>Dérangement</dt><dd>Défaut technique (coupure de ligne, défaut secteur, batterie…) : une partie de la sécurité n’est plus garantie.</dd>
<dt>Hors service</dt><dd>Zone volontairement neutralisée (travaux…) : elle ne détecte plus rien.</dd>
</dl>`
  },
  {
    id: 'voyants', icon: '🚦', titre: 'Lire les voyants',
    html: `
<p>Les couleurs suivent les normes européennes et françaises des centrales (série EN 54 / NF S 61-9xx). Les libellés exacts dépendent du constructeur. ${tag('N')}</p>
<ul class="leds">
<li><span class="led r on"></span><b>Rouge – Feu / Évacuation</b> : une alarme feu est en cours ou l’évacuation est déclenchée.</li>
<li><span class="led y on"></span><b>Jaune – Dérangement, hors service, essai</b> : la sécurité est dégradée quelque part.</li>
<li><span class="led g on"></span><b>Vert – Sous tension</b> : l’installation est alimentée. Vert seul = situation normale.</li>
</ul>
<p>Sur le CMSI, chaque fonction de mise en sécurité indique en plus la <b>position des DAS</b> : <i>attente</i>, <i>sécurité</i>, ou <i>défaut</i> (le DAS n’a pas atteint sa position).</p>
<p>${tag('B')} À chaque prise de poste : <b>essai voyants</b> et lecture de l’affichage. Un voyant qui ne s’allume pas à l’essai se signale au mainteneur.</p>`
  },
  {
    id: 'acces', icon: '🔑', titre: 'Les niveaux d’accès',
    html: `
<p>Toutes les commandes ne sont pas accessibles à tout le monde. ${tag('N')}</p>
<table class="tbl"><tbody>
<tr><td><b>Niveau 1</b></td><td>Personnel présent : lire l’affichage, arrêter le signal sonore de la centrale, essai voyants, déclencher l’évacuation manuellement.</td></tr>
<tr><td><b>Niveau 2</b></td><td>Personnel <b>formé et autorisé</b> par l’exploitant (clé ou code) : réarmement, arrêt de l’évacuation, mise hors service / en service de zones.</td></tr>
<tr><td><b>Niveau 3</b></td><td>Mainteneur : configuration, modifications.</td></tr>
</tbody></table>
<p>${tag('B')} La clé niveau 2 ne reste pas sur la centrale. On revient au niveau 1 après chaque intervention.</p>`
  },
  {
    id: 'conduite', icon: '🚨', titre: 'Conduite à tenir sur alarme feu',
    html: `
<ol class="steps">
<li><b>Arrêter le signal sonore de la centrale.</b> Ça n’arrête rien d’autre : la temporisation continue.</li>
<li><b>Lire et localiser.</b> Quelle zone, quel détecteur, où sur le plan ? Une ou plusieurs zones ?</li>
<li><b>Faire lever le doute</b>, de préférence à deux, avec une radio ou un téléphone, sans s’exposer. ${tag('B')}</li>
<li><b>Feu confirmé :</b> appeler les sapeurs-pompiers (18 ou 112), <b>déclencher l’évacuation sans attendre</b> la fin de la temporisation, attaquer le feu seulement s’il est petit et sans risque, accueillir et guider les secours. Ne rien réarmer.</li>
<li><b>Pas de feu :</b> identifier et <b>supprimer la cause</b> (fumée de cuisson, poussières de travaux, déclencheur enfoncé…).</li>
<li><b>Réarmer dans l’ordre</b> (voir fiche suivante).</li>
<li><b>Consigner</b> : heure, zone, cause, actions, personnes prévenues. Informer le responsable.</li>
</ol>
<div class="callout">⏱️ Pas de nouvelles de la levée de doute avant la fin de la temporisation ? L’alarme générale part toute seule. C’est voulu : dans le doute, on évacue.</div>`
  },
  {
    id: 'rearmement', icon: '🔄', titre: 'Réarmer dans le bon ordre',
    html: `
<p>Le principe est toujours le même, quelle que soit la marque. ${tag('N')}</p>
<ol class="steps">
<li><b>Supprimer la cause</b> sur place : aérer, réarmer le déclencheur manuel à la clé, attendre que la fumée se dissipe…</li>
<li><b>Réarmer l’ECS</b> (niveau 2). Si la zone repasse en feu, c’est que la cause est toujours là.</li>
<li><b>Arrêter l’évacuation</b> si elle a été déclenchée, avec l’accord des secours ou du responsable.</li>
<li><b>Réarmer le CMSI.</b></li>
<li><b>Remettre les DAS en position d’attente</b> : depuis le CMSI, et <b>sur le terrain</b> pour ceux qui se réarment à la main (portes coupe-feu à rouvrir, volets, ouvrants de désenfumage…).</li>
<li><b>Vérifier</b> que la centrale est revenue en veille (voyant vert seul) et <b>revenir au niveau 1</b>.</li>
</ol>
<p>${tag('T')} L’oubli classique : la centrale est en veille, mais les portes coupe-feu sont restées fermées ou le désenfumage ouvert. Le bâtiment n’est alors plus dans sa configuration normale.</p>`
  },
  {
    id: 'derangement', icon: '🟨', titre: 'Dérangements et mises hors service',
    html: `
<h4>Un dérangement apparaît</h4>
<ul>
<li>Arrêter le buzzer, <b>lire le libellé</b>, aller constater sans toucher à l’installation.</li>
<li>Un essai de réarmement au plus. S’il persiste : <b>mainteneur</b>.</li>
<li>Tant que ce n’est pas réparé : <b>mesures compensatoires</b> (rondes, surveillance renforcée) et information du responsable.</li>
<li><b>Consigner</b> au registre de sécurité.</li>
</ul>
<h4>Mettre une zone hors service (travaux)</h4>
<ul>
<li>Seulement la zone concernée, pour une durée connue, avec l’accord du responsable.</li>
<li>Avec permis de feu pour les travaux par point chaud, et surveillance pendant et après.</li>
<li><b>Remettre en service</b> à la fin et tracer les deux opérations.</li>
</ul>
<p>${tag('T')} « On l’a mise hors service parce qu’elle sonnait tout le temps » : c’est la phrase qu’on ne veut pas entendre après un sinistre.</p>`
  },
  {
    id: 'reglementation', icon: '⚖️', titre: 'Ce que dit la réglementation',
    html: `
<p class="muted small">Résumé à vérifier sur Légifrance pour votre situation précise. Il ne remplace pas la lecture des textes ni l’avis de la commission de sécurité.</p>
<h4>Tous les employeurs (Code du travail)</h4>
<ul>
<li>Une <b>consigne de sécurité incendie</b> doit être établie et affichée dans les cas prévus (art. R4227-37 et R4227-38). ${tag('O')}</li>
<li>Elle prévoit des <b>essais et visites périodiques</b> du matériel et des <b>exercices</b> au cours desquels les travailleurs apprennent à reconnaître le signal d’alarme générale et à exécuter les manœuvres nécessaires, <b>au moins tous les six mois</b> (art. R4227-39). ${tag('O')}</li>
</ul>
<h4>Établissements recevant du public</h4>
<ul>
<li>Catégories de SSI et règles de fonctionnement : règlement de sécurité, articles MS 53 et suivants. ${tag('O')}</li>
<li>Le personnel doit être <b>instruit</b> de la conduite à tenir et des manœuvres des installations de sécurité (service de sécurité incendie, article MS 46). ${tag('O')}</li>
<li>Les installations doivent être <b>entretenues et vérifiées</b> ; un SSI de catégorie A ou B fait l’objet d’un <b>contrat de maintenance</b>, et l’exploitation et la maintenance relèvent de la norme NF S 61-933. ${tag('N')}</li>
<li>Vérifications, travaux et exercices sont tracés au <b>registre de sécurité</b>. ${tag('O')}</li>
</ul>
<h4>Ce qui relève des bonnes pratiques</h4>
<ul><li>Levée de doute à deux avec radio, main courante de chaque alarme, essai voyants à la prise de poste, retour systématique au niveau 1. ${tag('B')}</li></ul>`
  }
];
