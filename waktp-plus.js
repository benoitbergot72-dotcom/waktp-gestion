/* WAKTP Gestion — extension fonctionnelle v3
   Compatible avec la base locale existante (waktp_manager_v1).
   Les données restent dans le navigateur ; aucun secret n'est inscrit dans ce fichier public. */
(() => {
  'use strict';

  const BASE_RENDER = window.render;
  const BASE_SAVE = window.save;
  const DATE_NOW = () => new Date().toISOString().slice(0, 10);
  const todayLabel = () => new Date().toLocaleDateString('fr-FR');
  const daysFrom = n => { const d = new Date(); d.setDate(d.getDate() + Number(n || 0)); return d.toISOString().slice(0,10); };
  const money = n => Number(n || 0).toLocaleString('fr-FR', {style:'currency',currency:'EUR'});
  const s = v => safe(v ?? '');
  const arr = v => Array.isArray(v) ? v : [];
  const asNum = v => Math.max(0, Number(v) || 0);
  const dateFr = v => v ? new Date(`${v}T00:00:00`).toLocaleDateString('fr-FR') : '—';
  const statusColor = {
    'Jamais visité':'#818892', 'Visité':'#d7b45e', 'À relancer':'#72a9dc',
    'Bon contact':'#83c49a', 'Refus':'#d98989'
  };

  // Migration douce : on complète le schéma sans toucher aux données existantes.
  db.clients = arr(db.clients);
  db.dossiers = arr(db.dossiers);
  db.devis = arr(db.devis);
  db.factures = arr(db.factures);
  db.factures.forEach(inv => { if (inv.status === 'Payée' && !arr(inv.payments).length) inv.legacyPaid = true; });
  db.avoirs = arr(db.avoirs);
  db.appointments = arr(db.appointments);
  db.prospects = arr(db.prospects);
  db.settings = db.settings || {};
  Object.assign(db.settings, {
    companyName: db.settings.companyName || 'WAKTP',
    legalName: db.settings.legalName || '',
    companyAddress: db.settings.companyAddress || '',
    companyEmail: db.settings.companyEmail || 'contact.waktp@gmail.com',
    companyPhone: db.settings.companyPhone || '',
    companySiret: db.settings.companySiret || '',
    companySiren: db.settings.companySiren || '',
    hourlyRate: db.settings.hourlyRate || 45,
    paymentTermsDays: db.settings.paymentTermsDays || 15,
    depositPercent: db.settings.depositPercent || 30,
    latePenaltyRate: db.settings.latePenaltyRate || 12.40,
    vatMention: db.settings.vatMention || 'TVA non applicable, art. 293 B du CGI',
    paymentMethods: db.settings.paymentMethods || 'Virement bancaire, chèque',
    reviewLink: db.settings.reviewLink || 'https://g.page/r/CVrt87evvjdoEBM/review',
    reviewDelayDays: db.settings.reviewDelayDays ?? 3,
    iban: db.settings.iban || '',
    bic: db.settings.bic || '',
    platformName: db.settings.platformName || '',
    platformUrl: db.settings.platformUrl || ''
  });

  const initialProspects = [
    ['Pompes Funèbres ELIES','134 Avenue de la Libération, 29000 Quimper','02 98 70 56 79'],
    ['Pompes Funèbres DONVAL – Quimper','1 Rue de Saint-Alor, 29000 Quimper','02 98 90 20 05'],
    ["Pompes Funèbres de l’Odet",'1 Rue de Penker, 29700 Pluguffan','02 98 94 02 86'],
    ['Pompes Funèbres Le Carré','Impasse de Lenhesq, 29500 Ergué-Gabéric','02 29 20 78 10'],
    ['Pompes Funèbres Le Squere','62 Rue de Trégunc, 29900 Concarneau','02 98 97 70 22'],
    ['Pompes Funèbres PFG – Quimper','5 Avenue de Ti Douar, 29000 Quimper','02 98 55 09 29'],
    ['Pompes Funèbres de Mescoden – Landerneau','35 Rue Hervé de Guébriant, 29800 Landerneau','02 98 46 35 40'],
    ['Pompes Funèbres DONVAL – Pont-l’Abbé','ZA de Kermaria, 6 Rue Normant des Varannes, 29120 Pont-l’Abbé','02 98 10 81 82'],
    ['Pompes Funèbres Clément-Guiton','33 Rue de Kerourgue, 29170 Fouesnant','02 98 74 59 93'],
    ['Pompes Funèbres TANGUY','38 bis Rampe Saint-Nicolas, 29600 Morlaix','02 98 62 85 65'],
    ['Castrec Marbrerie Pompes Funèbres','26 bis Rue Laënnec, 29100 Douarnenez','02 98 92 05 85'],
    ['Pompes Funèbres Alain Jolec','ZA de Penn ar Roz, 29150 Châteaulin','02 98 92 00 27'],
    ['Service Funéraire Public – PFCA Lesneven','2 Rue de la Libération, 29260 Lesneven','02 98 83 03 75'],
    ['La Maison des Obsèques – Cadiou-Garandel-Chauvel','16 Rue Ernest Renan, 29270 Carhaix-Plouguer','02 98 93 22 91'],
    ['Pompes Funèbres de l’Ouest – Brest','245 Rue Général Paulet, 29200 Brest','02 98 01 14 14'],
    ['Pompes Funèbres PFG – Douarnenez','Route de Brest, 29100 Douarnenez','02 98 92 10 45'],
    ['Marbrerie Druais','63 Rue Graveran, 29150 Châteaulin','02 98 86 05 79'],
    ['Pompes Funèbres An Avel','11 bis Rue Alain Fergent, 29260 Lesneven','02 98 44 11 86'],
    ['Services Funéraires Mollet','15 Rue de Brest, 29270 Carhaix-Plouguer','02 55 02 03 48'],
    ['Pompes Funèbres Provost – PFG Brest','265 Rue du Vern, 29200 Brest','02 98 02 51 95'],
    ['Pompes Funèbres Roc Eclerc Brest','285 Rue du Vern, 29200 Brest','02 19 29 04 56'],
    ['Pompes Funèbres PFG Brest','210 Rue Francis Thomas, 29200 Brest','02 98 43 47 47'],
    ['Pompes Funèbres Métropole Brestoise','30 Rue Victor Eusen, 29200 Brest','Téléphone à vérifier'],
    ['Pompes Funèbres Bretonnes','16 Rue de Quimper, 29200 Brest','Téléphone à vérifier'],
    ['Service Funéraire Public – PFCA Brest','345 Le Vern, 29200 Brest','Téléphone à vérifier'],
    ['Pompes Funèbres Christian Lezoualc’h','7 Rue des 4 Frères Kérivel, 29100 Douarnenez','02 29 40 64 79'],
    ['Pompes Funèbres PFG Lesneven','19 Place Maréchal Foch, 29260 Lesneven','02 29 61 75 56'],
    ['Pompes Funèbres Keraval','14 Rue du Dr Menguy, 29270 Carhaix-Plouguer','02 98 26 34 34']
  ];
  if (!db.prospects.length) {
    db.prospects = initialProspects.map(([name,address,phone]) => ({
      id: uid(), name, address, phone, email:'', status:'Jamais visité', lastVisit:'', nextFollowUp:'', notes:'Coordonnées issues d’annuaires et de recherches publiques. À vérifier avant déplacement ou démarchage.', lat:null, lon:null, created: new Date().toISOString(), source:'Recherche publique – décembre 2026'
    }));
  }

  // Panneaux ajoutés dans les onglets, sans reconstruire la navigation ni l'identité visuelle existante.
  const tabs = $('tabs');
  if (tabs && !$('tabAgenda')) tabs.insertAdjacentHTML('beforeend',
    '<button class="tab" id="tabAgenda" data-tab="agenda">Agenda</button><button class="tab" id="tabProspection" data-tab="prospection">Prospection</button>');

  const main = document.querySelector('main');
  if (!$('agenda')) (document.querySelector('footer') || main).insertAdjacentHTML('beforebegin', `
    <section id="agenda" class="hidden">
      <div class="between"><h1>Agenda des interventions</h1><button class="primary" onclick="newAppointment()">+ Planifier</button></div>
      <div class="grid" id="agendaMetrics"></div>
      <div class="card"><h2>Interventions à venir et rappels</h2><div class="list" id="appointmentsList"></div></div>
      <div class="card"><h2>Demandes d’avis à préparer</h2><div class="list" id="reviewsDueList"></div></div>
    </section>
    <section id="prospection" class="hidden">
      <div class="between"><h1>Prospection – Finistère</h1><button class="primary" onclick="newProspect()">+ Ajouter un contact</button></div>
      <div class="grid" id="prospectMetrics"></div>
      <div class="card"><div class="between"><h2>Carte du Finistère</h2><button class="small" onclick="geocodeAllProspects()">Placer / actualiser les points</button></div>
        <p class="tiny">Carte OpenStreetMap. Les points sont géolocalisés à partir de l’adresse enregistrée ; une connexion Internet est nécessaire. Le géocodage est lancé à ta demande.</p>
        <div id="prospectMap" style="height:390px;border-radius:12px;overflow:hidden;background:#101215;border:1px solid var(--line)"><div class="empty">La carte se chargera à l’ouverture de cet onglet.</div></div>
        <p class="tiny" id="mapProgress">Adresses à positionner : ${db.prospects.filter(p=>!p.lat||!p.lon).length}</p>
        <div class="row" style="gap:12px;flex-wrap:wrap"><span class="tiny"><i class="statusDot" style="background:#818892"></i> Jamais visité</span><span class="tiny"><i class="statusDot" style="background:#d7b45e"></i> Visité</span><span class="tiny"><i class="statusDot" style="background:#72a9dc"></i> À relancer</span><span class="tiny"><i class="statusDot" style="background:#83c49a"></i> Bon contact</span><span class="tiny"><i class="statusDot" style="background:#d98989"></i> Refus</span></div>
      </div>
      <div class="card"><div class="between"><h2>Fichier de prospection</h2><input id="prospectSearch" style="max-width:230px" placeholder="Rechercher une agence…" oninput="renderProspects()"></div>
        <div class="row"><select id="prospectFilter" style="max-width:210px" onchange="renderProspects()"><option value="">Tous les statuts</option><option>Jamais visité</option><option>Visité</option><option>À relancer</option><option>Bon contact</option><option>Refus</option></select><span class="tiny" id="prospectCount"></span></div>
        <div class="list" id="prospectsList"></div>
      </div>
    </section>`);

  if (!$('dashboardAlerts')) $('dashboard').insertAdjacentHTML('beforeend', `
    <div class="card" id="dashboardAlerts"><h2>Rappels et suivi</h2><div class="two">
      <div><h3>Interventions à venir</h3><div id="dashUpcoming" class="list"></div></div>
      <div><h3>Devis à relancer</h3><div id="dashQuotes" class="list"></div></div>
      <div><h3>Factures en retard</h3><div id="dashUnpaid" class="list"></div></div>
      <div><h3>Avis à préparer</h3><div id="dashReviews" class="list"></div></div>
    </div></div>`);

  // Paramètres avancés intégrés à l'écran existant, sans exposer de secrets dans le code public.
  const oldSettingsCard = [...document.querySelectorAll('#backup .card')].find(el => el.textContent.includes("Informations de l'entreprise"));
  if (oldSettingsCard) oldSettingsCard.innerHTML = `
    <h2>Informations légales et paramètres</h2>
    <form id="plusSettingsForm">
      <div class="two">
        <div><label>Nom commercial</label><input id="pCompanyName" name="companyName"></div>
        <div><label>Identité légale</label><input id="pLegalName" name="legalName" placeholder="Nom Prénom – Entrepreneur individuel"></div>
        <div><label>Adresse de l’entreprise</label><input id="pCompanyAddress" name="companyAddress"></div>
        <div><label>Téléphone</label><input id="pCompanyPhone" name="companyPhone"></div>
        <div><label>Email</label><input id="pCompanyEmail" name="companyEmail" type="email"></div>
        <div><label>SIRET (14 chiffres)</label><input id="pCompanySiret" name="companySiret" inputmode="numeric" maxlength="14"></div>
        <div><label>SIREN (9 premiers chiffres)</label><input id="pCompanySiren" name="companySiren" inputmode="numeric" maxlength="9"></div>
        <div><label>Taux horaire par défaut (€ / h)</label><input id="pHourlyRate" name="hourlyRate" type="number" min="0" step="0.01"></div>
        <div><label>Délai de paiement (jours)</label><input id="pPaymentTerms" name="paymentTermsDays" type="number" min="0"></div>
        <div><label>Acompte par défaut (%)</label><input id="pDepositPercent" name="depositPercent" type="number" min="0" max="100"></div>
        <div><label>Pénalités de retard B2B (%)</label><input id="pPenaltyRate" name="latePenaltyRate" type="number" min="8.25" step="0.01"></div>
        <div><label>Modes de règlement acceptés</label><input id="pPaymentMethods" name="paymentMethods"></div>
        <div><label>IBAN (stocké uniquement dans ce navigateur)</label><input id="pIban" name="iban" autocomplete="off" placeholder="FR…"></div>
        <div><label>BIC (facultatif)</label><input id="pBic" name="bic" autocomplete="off"></div>
        <div><label>Lien d’avis Google</label><input id="pReviewLink" name="reviewLink" type="url"></div>
        <div><label>Délai avant demande d’avis (jours)</label><input id="pReviewDelay" name="reviewDelayDays" type="number" min="0"></div>
        <div><label>Plateforme agréée choisie (facturation électronique)</label><input id="pPlatformName" name="platformName" placeholder="À renseigner après choix de la plateforme"></div>
        <div><label>Adresse du portail de la plateforme</label><input id="pPlatformUrl" name="platformUrl" type="url" placeholder="https://…"></div>
      </div>
      <label>Mention de TVA à afficher</label><textarea id="pVatMention" name="vatMention" rows="2"></textarea>
      <div class="actions"><button class="primary" type="submit">Enregistrer les paramètres</button></div>
    </form>
    <hr>
    <h3>Importer les paramètres privés WAKTP</h3>
    <p class="tiny">Le fichier privé séparé permet de préremplir les coordonnées et le compte bancaire. Ne l’ajoute jamais au dépôt GitHub public. Après import, ces éléments restent dans le stockage local de ce navigateur.</p>
    <input type="file" id="privateSettingsFile" accept=".json,application/json">
    <div class="actions"><button class="small" type="button" onclick="importPrivateSettings()">Importer le fichier de paramètres privés</button></div>
    <p class="tiny">Le SIRET est enregistré tel que fourni ; sa clé de contrôle est valide, mais l’existence et l’état actif de l’établissement restent à vérifier auprès de l’INSEE.</p>
    <hr><h3>Facturation électronique – échéances légales</h3>
    <div class="notice">Depuis le 1er septembre 2026, l’entreprise doit pouvoir recevoir les factures électroniques via une plateforme agréée. Pour une petite entreprise / entreprise individuelle, l’émission B2B électronique et l’e-reporting sont prévus au plus tard le 1er septembre 2027. Le PDF imprimé depuis cette application n’est pas, à lui seul, une facture électronique réglementaire. Le choix et la connexion d’une plateforme agréée restent à effectuer.</div>`;

  // Styles additionnels assortis à l’interface d’origine.
  const style = document.createElement('style');
  style.textContent = `
    .statusDot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px}
    .prospectStatus{font-size:11px;border:1px solid var(--line);border-radius:20px;padding:3px 8px}
    .metricMini{background:var(--panel);border:1px solid var(--line);border-radius:13px;padding:12px;min-width:0}
    .metricMini strong{display:block;font-size:23px;margin-top:3px}
    .mapAction{display:inline-flex;align-items:center;gap:4px}
    .item .tiny{line-height:1.55}
    @media(max-width:700px){#prospectMap{height:320px!important}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media print{.no-print,#tabs,header,footer{display:none!important}}
  `;
  document.head.appendChild(style);

  function fillSettingsForm() {
    const ids = {pCompanyName:'companyName',pLegalName:'legalName',pCompanyAddress:'companyAddress',pCompanyPhone:'companyPhone',pCompanyEmail:'companyEmail',pCompanySiret:'companySiret',pCompanySiren:'companySiren',pHourlyRate:'hourlyRate',pPaymentTerms:'paymentTermsDays',pDepositPercent:'depositPercent',pPenaltyRate:'latePenaltyRate',pPaymentMethods:'paymentMethods',pIban:'iban',pBic:'bic',pVatMention:'vatMention',pReviewLink:'reviewLink',pReviewDelay:'reviewDelayDays',pPlatformName:'platformName',pPlatformUrl:'platformUrl'};
    for (const [id,key] of Object.entries(ids)) if ($(id)) $(id).value = db.settings[key] ?? '';
  }
  fillSettingsForm();
  $('plusSettingsForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    for (const k of ['hourlyRate','paymentTermsDays','depositPercent','latePenaltyRate','reviewDelayDays']) fd[k] = Number(fd[k] || 0);
    fd.companySiret = String(fd.companySiret || '').replace(/\D/g,'');
    fd.companySiren = String(fd.companySiren || fd.companySiret.slice(0,9)).replace(/\D/g,'');
    db.settings = {...db.settings, ...fd};
    save(); fillSettingsForm(); alert('Paramètres enregistrés sur cet appareil.');
  });

  window.importPrivateSettings = function() {
    const file = $('privateSettingsFile')?.files?.[0];
    if (!file) return alert('Sélectionne le fichier de paramètres privés.');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(reader.result);
        if (payload.version !== 1 || !payload.settings || typeof payload.settings !== 'object') throw new Error('format');
        if (!confirm('Importer les informations privées dans ce navigateur ? Les paramètres actuels correspondants seront remplacés.')) return;
        db.settings = {...db.settings, ...payload.settings};
        save(); fillSettingsForm();
        alert('Paramètres privés importés dans le stockage local de cet appareil. Ne téléverse pas ce fichier sur GitHub.');
      } catch (e) { alert('Fichier de paramètres invalide.'); }
    };
    reader.readAsText(file);
  };

  // Sauvegarde de secours locale distincte de l'export manuel, sans remplacer la clé historique.
  window.save = function() {
    const ok = BASE_SAVE();
    if (ok) {
      try { localStorage.setItem('waktp_manager_autobackup_v1', JSON.stringify({savedAt:new Date().toISOString(),data:db})); } catch (e) { console.warn('Copie de secours locale impossible', e); }
    }
    return ok;
  };

  // Génération de numéros par série et année ; ne dépend pas du nombre d’éléments supprimés.
  function nextNumber(collection, prefix) {
    const year = new Date().getFullYear();
    const nums = [...arr(collection).map(x => String(x.number || '')), ...arr(db.settings.deletedDocumentNumbers)].filter(n => n.startsWith(`${prefix}-${year}-`)).map(n => Number(n.split('-').pop())).filter(Number.isFinite);
    return `${prefix}-${year}-${String(Math.max(0,...nums)+1).padStart(3,'0')}`;
  }
  function clientFor(id) { return db.clients.find(c => c.id === id) || null; }
  function clientOptionsPlus() { return [{value:'',label:'— Client non associé —'}, ...db.clients.filter(c=>!c.archived).map(c=>({value:c.id,label:`${c.name}${c.phone?' — '+c.phone:''}`}))]; }
  function paymentSum(inv) { return arr(inv.payments).reduce((sum,p)=>sum+asNum(p.amount),0); }
  function creditSum(inv) { return db.avoirs.filter(a=>a.invoiceId===inv.id).reduce((sum,a)=>sum+asNum(a.amount),0); }
  function outstanding(inv) {
    const effective = Math.max(0,asNum(inv.amount)-creditSum(inv));
    const paid = inv.legacyPaid && !arr(inv.payments).length ? effective : paymentSum(inv);
    return Math.max(0,effective-paid);
  }
  function refreshInvoiceStatus(inv) {
    if (outstanding(inv) <= 0.009) inv.status = 'Payée';
    else if (paymentSum(inv) > 0) inv.status = 'Partiellement payée';
    else if (inv.due && inv.due < DATE_NOW()) inv.status = 'En retard';
    else inv.status = 'À payer';
  }

  // Module Clients enrichi : particulier / professionnel et identifiant professionnel.
  window.newClient = function() {
    showTab('clients');
    modalForm('Nouveau client',[
      {name:'type',label:'Type de client',type:'select',options:[{value:'Particulier',label:'Particulier'},{value:'Professionnel',label:'Professionnel'}]},
      {name:'name',label:'Nom / société',required:true},{name:'siren',label:'SIREN du client professionnel (si applicable)'},
      {name:'phone',label:'Téléphone'},{name:'email',label:'Email',type:'email'},{name:'address',label:'Adresse complète'},{name:'notes',label:'Notes',type:'textarea'}
    ],{type:'Particulier'},d=>db.clients.push({id:uid(),...d,created:new Date().toISOString()}));
  };
  window.editClient = function(id) {
    const c=clientFor(id); if(!c)return;
    modalForm('Modifier client',[
      {name:'type',label:'Type de client',type:'select',options:[{value:'Particulier',label:'Particulier'},{value:'Professionnel',label:'Professionnel'}]},
      {name:'name',label:'Nom / société',required:true},{name:'siren',label:'SIREN du client professionnel (si applicable)'},
      {name:'phone',label:'Téléphone'},{name:'email',label:'Email',type:'email'},{name:'address',label:'Adresse complète'},{name:'notes',label:'Notes',type:'textarea'}
    ],{type:'Particulier',...c},d=>Object.assign(c,d));
  };

  // Dossiers de chantier détaillés : surface, déchets, durée, équipe, déplacements et consommables.
  const dossierFields = () => [
    {name:'title',label:'Intitulé du chantier',required:true},{name:'clientId',label:'Client',type:'select',options:clientOptionsPlus()},
    {name:'serviceType',label:'Type de prestation',type:'select',options:['Nettoyage après décès','Nettoyage Diogène / insalubrité','Débarras','Désodorisation','Autre'].map(x=>({value:x,label:x}))},
    {name:'address',label:'Adresse du chantier'},{name:'surface',label:'Surface (m²)',type:'number'},{name:'volume',label:'Volume de déchets (m³)',type:'number'},
    {name:'level',label:'Niveau d’insalubrité',type:'select',options:['Niveau 1 – Encombrement','Niveau 2 – Insalubrité','Niveau 3 – Insalubrité extrême'].map(x=>({value:x,label:x}))},
    {name:'workers',label:'Nombre d’intervenants',type:'number'},{name:'durationHours',label:'Durée totale estimée / réalisée (heures)',type:'number'},
    {name:'travelKm',label:'Déplacement (km aller-retour)',type:'number'},{name:'travelCost',label:'Coût déplacement (€)',type:'number'},
    {name:'disposalCost',label:'Coût déchèterie / déchets (€)',type:'number'},{name:'consumablesCost',label:'Produits et consommables (€)',type:'number'},
    {name:'equipmentCost',label:'Matériel / location (€)',type:'number'},{name:'consumables',label:'Produits, EPI et consommables utilisés',type:'textarea'},
    {name:'risk',label:'Risques biologiques, nuisibles, accès, EPI spécifiques',type:'textarea'},
    {name:'status',label:'Statut',type:'select',options:['À visiter','Devis à faire','Devis envoyé','Planifié','En cours','Terminé','Annulé'].map(x=>({value:x,label:x}))},
    {name:'date',label:'Date prévue / intervention',type:'date'},{name:'quoteId',label:'Numéro du devis lié'},{name:'invoiceId',label:'Numéro de facture lié'},
    {name:'notes',label:'Observations et compte rendu',type:'textarea'}
  ];
  window.newDossier = function() {
    showTab('dossiers');
    if(!db.clients.length){alert('Ajoute d’abord un client.');return;}
    modalForm('Nouveau dossier chantier',dossierFields(),{clientId:db.clients[0].id,status:'À visiter',level:'Niveau 2 – Insalubrité'},d=>{
      const c=d.clientId?clientFor(d.clientId):null;
      db.dossiers.push({id:uid(),...d,clientName:c?.name||'',created:new Date().toISOString()});
    });
  };
  window.editDossier = function(id) {
    const x=db.dossiers.find(v=>v.id===id);if(!x)return;
    modalForm('Modifier le dossier chantier',dossierFields(),x,d=>{
      const c=d.clientId?clientFor(d.clientId):null;Object.assign(x,d,{clientName:c?.name||x.clientName||''});
    });
  };

  function quoteFields(initial={}) {
    const schedule = initial.schedule || `${db.settings.depositPercent||30},${100-(db.settings.depositPercent||30)}`;
    return [
      {name:'number',label:'Numéro de devis',required:true},{name:'clientId',label:'Client enregistré',type:'select',options:clientOptionsPlus()},
      {name:'clientName',label:'Nom du client / société',required:true},{name:'clientType',label:'Type de client',type:'select',options:[{value:'Particulier',label:'Particulier'},{value:'Professionnel',label:'Professionnel'}]},
      {name:'clientSiren',label:'SIREN du client professionnel'},{name:'clientAddress',label:'Adresse client'},
      {name:'description',label:'Détail des prestations',type:'textarea'},{name:'amount',label:'Montant total du devis (€)',type:'number',required:true},
      {name:'dateIssue',label:'Date d’émission',type:'date'},{name:'validity',label:'Valable jusqu’au',type:'date'},
      {name:'schedule',label:'Échéancier de facturation en % (ex. 30,40,30)'},
      {name:'status',label:'Statut',type:'select',options:['Brouillon','Envoyé','En attente','Relance','Accepté','Refusé'].map(x=>({value:x,label:x}))},
      {name:'followUpDate',label:'Date de prochaine relance',type:'date'},{name:'notes',label:'Notes internes',type:'textarea'}
    ];
  }
  window.newDevis = function(amount) {
    showTab('devis');
    const initial={number:nextNumber(db.devis,'DEV'),amount:amount||'',status:'Brouillon',dateIssue:DATE_NOW(),schedule:`${db.settings.depositPercent||30},${100-(db.settings.depositPercent||30)}`,clientType:'Particulier'};
    modalForm('Nouveau devis',quoteFields(initial),initial,d=>{
      d.created=new Date().toISOString(); d.amount=asNum(d.amount); d.followUps=[];
      if(d.clientId){const c=clientFor(d.clientId);if(c){d.clientName=d.clientName||c.name;d.clientAddress=d.clientAddress||c.address;d.clientType=c.type||d.clientType;d.clientSiren=d.clientSiren||c.siren;}}
      db.devis.push({id:uid(),...d});
    });
  };
  window.editQuote = function(id) {
    const q=db.devis.find(x=>x.id===id);if(!q)return;
    modalForm('Modifier le devis',quoteFields(q),q,d=>{
      const num=q.number; Object.assign(q,d,{number:num,amount:asNum(d.amount)});
      if(q.status==='Envoyé'&&!q.sentDate)q.sentDate=DATE_NOW();
    });
  };
  window.setQuoteStatus = function(id,status) {
    const q=db.devis.find(x=>x.id===id);if(!q)return;
    q.status=status;
    if(status==='Envoyé'&&!q.sentDate)q.sentDate=DATE_NOW();
    if(status==='Accepté')q.acceptedDate=DATE_NOW();
    if(status==='Relance'){
      q.followUps=arr(q.followUps);q.followUps.push({date:DATE_NOW(),note:'Relance enregistrée'});
      q.followUpDate=daysFrom(7);
    }
    save();render();
  };
  window.remindQuote = function(id) {
    const q=db.devis.find(x=>x.id===id);if(!q)return;
    q.status='Relance';q.followUps=arr(q.followUps);q.followUps.push({date:DATE_NOW(),note:'Relance à effectuer'});
    q.followUpDate=daysFrom(7);save();render();
  };

  // Facturation avec échéancier : chaque étape facture uniquement sa part du devis.
  function dueDateFrom(date, days) { const d=new Date(`${date||DATE_NOW()}T00:00:00`); d.setDate(d.getDate()+Number(days||15)); return d.toISOString().slice(0,10); }
  window.newFacture = function() {
    showTab('factures');
    const issue=DATE_NOW();
    modalForm('Nouvelle facture',[
      {name:'clientId',label:'Client enregistré',type:'select',options:clientOptionsPlus()},
      {name:'clientName',label:'Nom du client / société',required:true},{name:'clientType',label:'Type de client',type:'select',options:[{value:'Particulier',label:'Particulier'},{value:'Professionnel',label:'Professionnel'}]},
      {name:'clientSiren',label:'SIREN du client professionnel'},{name:'clientAddress',label:'Adresse client'},
      {name:'description',label:'Prestations facturées',type:'textarea'},{name:'amount',label:'Montant total (€)',type:'number',required:true},
      {name:'dateIssue',label:'Date d’émission',type:'date'},{name:'serviceDate',label:'Date de réalisation',type:'date'},{name:'due',label:'Date d’échéance',type:'date'},
      {name:'paymentMethod',label:'Mode de règlement',type:'select',options:[{value:'Virement bancaire',label:'Virement bancaire'},{value:'Chèque',label:'Chèque'},{value:'Espèces',label:'Espèces'},{value:'Carte bancaire',label:'Carte bancaire'}]}
    ],{dateIssue:issue,due:dueDateFrom(issue,db.settings.paymentTermsDays),amount:'',clientType:'Particulier'},d=>{
      const c=d.clientId?clientFor(d.clientId):null;
      db.factures.push({id:uid(),number:nextNumber(db.factures,'FAC'),...d,clientName:d.clientName||(c?.name||''),clientAddress:d.clientAddress||(c?.address||''),clientType:c?.type||d.clientType,clientSiren:d.clientSiren||(c?.siren||''),amount:asNum(d.amount),payments:[],created:new Date().toISOString(),status:'À payer',kind:'Facture'});
    });
  };
  window.invoiceFromQuote = function(id) {
    const q=db.devis.find(x=>x.id===id);if(!q)return;
    const schedule=String(q.schedule||`${db.settings.depositPercent||30},${100-(db.settings.depositPercent||30)}`).split(',').map(x=>Number(x.trim())).filter(x=>x>0);
    const sum=schedule.reduce((a,b)=>a+b,0);
    if(Math.round(sum)!==100){alert('L’échéancier du devis doit totaliser 100 %. Corrige-le avant de facturer.');return;}
    const linked=db.factures.filter(f=>f.quoteId===id);
    const index=linked.length;
    if(index>=schedule.length){alert('Toutes les étapes prévues sur ce devis sont déjà facturées.');return;}
    if(q.status!=='Accepté'&&!confirm('Le devis n’est pas marqué comme accepté. Créer quand même la facture ?'))return;
    const stageAmount=Math.round(asNum(q.amount)*schedule[index])/100;
    const priorBilled=linked.reduce((a,f)=>a+asNum(f.amount),0);
    const amount=Math.max(0,Math.min(stageAmount,asNum(q.amount)-priorBilled));
    if(amount<=0){alert('Le solde du devis est déjà entièrement facturé.');return;}
    const issue=DATE_NOW();
    const kind=index===0?'Acompte':(index===schedule.length-1?'Solde':'Situation');
    const invoice={
      id:uid(),number:nextNumber(db.factures,'FAC'),quoteId:id,stageIndex:index,stagePercent:schedule[index],kind,
      clientId:q.clientId||'',clientName:q.clientName,clientType:q.clientType||'Particulier',clientSiren:q.clientSiren||'',clientAddress:q.clientAddress,
      description:`${kind} – ${q.description||'Prestations prévues au devis'}\nDevis ${q.number} – étape ${index+1}/${schedule.length} (${schedule[index]} % du montant du devis)`,
      amount,contractTotal:asNum(q.amount),dateIssue:issue,serviceDate:q.serviceDate||'',due:dueDateFrom(issue,db.settings.paymentTermsDays),
      paymentMethod:'Virement bancaire',payments:[],status:'À payer',created:new Date().toISOString()
    };
    db.factures.push(invoice); save(); showTab('factures');
  };
  window.registerPayment = function(id) {
    const inv=db.factures.find(x=>x.id===id);if(!inv)return;
    const remaining=outstanding(inv);if(remaining<=0){alert('Cette facture est déjà soldée.');return;}
    modalForm('Enregistrer un règlement',[
      {name:'amount',label:`Montant encaissé (€) – restant : ${money(remaining)}`,type:'number',required:true},
      {name:'date',label:'Date du règlement',type:'date'},
      {name:'method',label:'Mode de règlement',type:'select',options:[{value:'Virement bancaire',label:'Virement bancaire'},{value:'Chèque',label:'Chèque'},{value:'Espèces',label:'Espèces'},{value:'Carte bancaire',label:'Carte bancaire'}]},
      {name:'reference',label:'Référence / numéro de chèque'},{name:'notes',label:'Notes',type:'textarea'}
    ],{amount:remaining,date:DATE_NOW(),method:'Virement bancaire'},d=>{
      const val=asNum(d.amount);if(!val||val>remaining+0.009){alert('Montant invalide ou supérieur au solde restant.');return;}
      inv.payments=arr(inv.payments);inv.payments.push({...d,amount:val,id:uid()});refreshInvoiceStatus(inv);
    });
  };
  window.createCreditNote = function(id) {
    const inv=db.factures.find(x=>x.id===id);if(!inv)return;
    const remaining=asNum(inv.amount)-creditSum(inv);
    if(remaining<=0){alert('Cette facture a déjà été intégralement créditée.');return;}
    modalForm('Créer un avoir lié à la facture',[
      {name:'amount',label:`Montant de l’avoir (€) – maximum : ${money(remaining)}`,type:'number',required:true},
      {name:'description',label:'Motif de l’avoir',type:'textarea',required:true},
      {name:'dateIssue',label:'Date d’émission',type:'date'}
    ],{amount:remaining,dateIssue:DATE_NOW()},d=>{
      const val=asNum(d.amount);if(!val||val>remaining+0.009){alert('Montant d’avoir invalide.');return;}
      db.avoirs.push({id:uid(),number:nextNumber(db.avoirs,'AV'),invoiceId:id,clientName:inv.clientName,clientAddress:inv.clientAddress,clientType:inv.clientType,description:d.description,amount:val,dateIssue:d.dateIssue,created:new Date().toISOString()});
      refreshInvoiceStatus(inv);
    });
  };
  window.editDoc = function(type,id) {
    if(type==='devis')return editQuote(id);
    if(type==='factures') { alert('Une facture émise ne se modifie pas librement. En cas d’erreur, établis un avoir puis une nouvelle facture rectifiée.'); return; }
  };
  window.deleteItem = function(type,id) {
    if(type==='factures'||type==='avoirs') { alert('Une facture ou un avoir émis doit être conservé dans l’historique. Utilise un avoir pour corriger une facture.'); return; }
    if(!confirm('Archiver / supprimer cet élément ?'))return;
    if(Array.isArray(db[type]))db[type]=db[type].filter(x=>x.id!==id);
    save();render();
  };
  window.togglePaid = function(id) {
    const inv=db.factures.find(x=>x.id===id);if(!inv)return;
    if(outstanding(inv)>0){return registerPayment(id);} alert('Cette facture est déjà soldée.');
  };

  // Edition PDF par la boîte d'impression du navigateur (choisir « Enregistrer en PDF »).
  window.printDoc = function(type,id) {
    let x=null;
    if(type==='devis')x=db.devis.find(v=>v.id===id);
    else if(type==='avoirs')x=db.avoirs.find(v=>v.id===id);
    else x=db.factures.find(v=>v.id===id);
    if(!x)return;
    const st=db.settings;
    const isQuote=type==='devis'; const isCredit=type==='avoirs';
    const isPro=(x.clientType||'Particulier')==='Professionnel';
    const issued=x.dateIssue||x.created?.slice(0,10)||DATE_NOW();
    const due=x.due||'';
    const paid=isCredit?0:paymentSum(x);
    const credits=isCredit?0:creditSum(x);
    const balance=isCredit?0:outstanding(x);
    const logo=document.querySelector('.brand-logo')?.src||'';
    const details=(x.description||'').split('\n').map(line=>`<div>${s(line)}</div>`).join('');
    const payments=isCredit?'':`<h3>Suivi des règlements</h3><table><tr><th>Date</th><th>Mode</th><th>Référence</th><th>Montant</th></tr>${arr(x.payments).map(p=>`<tr><td>${dateFr(p.date)}</td><td>${s(p.method)}</td><td>${s(p.reference)}</td><td>${money(p.amount)}</td></tr>`).join('')||'<tr><td colspan="4">Aucun règlement enregistré</td></tr>'}</table>`;
    const legalPenalty=isPro?`<p>En cas de retard de paiement : pénalités au taux annuel de ${Number(st.latePenaltyRate||12.4).toLocaleString('fr-FR')} %, exigibles dès le lendemain de la date d’échéance, ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement.</p>`:`<p>En cas de retard de paiement, des pénalités de retard pourront être appliquées conformément aux dispositions légales applicables.</p>`;
    const totalLabel=isCredit?'Montant de l’avoir':(isQuote?'Total du devis':'Total de la facture');
    const docTitle=isQuote?'DEVIS':(isCredit?'AVOIR':(x.kind==='Acompte'?'FACTURE D’ACOMPTE':(x.kind==='Solde'?'FACTURE DE SOLDE':'FACTURE')));
    const html=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${s(x.number)}</title><style>
      body{font:13px/1.5 Arial,sans-serif;color:#171717;margin:0;padding:32px} .head{display:flex;align-items:center;gap:20px;border-bottom:2px solid #222;padding-bottom:16px}.logo{width:95px;height:95px;object-fit:contain}h1{font-size:24px;letter-spacing:4px;margin:0}h2{font-size:19px;margin:28px 0 8px}h3{font-size:14px;margin:24px 0 8px}.muted{color:#555;font-size:11px}.row{display:flex;justify-content:space-between;gap:25px;margin-top:24px}.panel{flex:1;background:#f4f4f4;padding:13px;border-radius:6px}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{text-align:left;padding:10px 7px;border-bottom:1px solid #ccc}th{background:#f4f4f4}.total{text-align:right;font-size:20px;font-weight:bold;margin:24px 0}.terms{font-size:11px;margin-top:25px}.signature{margin-top:55px}.foot{margin-top:40px;padding-top:12px;border-top:1px solid #aaa;font-size:10px;color:#555}@media print{body{padding:10mm}}
      </style></head><body>
      <div class="head">${logo?`<img class="logo" src="${logo}">`:''}<div><h1>${s(st.companyName||'WAKTP')}</h1><b>${s(st.legalName)}</b><div>${s(st.companyAddress)}</div><div>${s(st.companyPhone)} · ${s(st.companyEmail)}</div><div>SIRET : ${s(st.companySiret)}${st.companySiren?` · SIREN : ${s(st.companySiren)}`:''}</div></div></div>
      <h2>${docTitle} ${s(x.number)}</h2>
      <div class="row"><div class="panel"><b>Client</b><div>${s(x.clientName)}</div><div>${s(x.clientAddress)}</div>${isPro&&x.clientSiren?`<div>SIREN client : ${s(x.clientSiren)}</div>`:''}</div><div class="panel"><b>Date d’émission :</b> ${dateFr(issued)}<br>${x.serviceDate?`<b>Date de réalisation :</b> ${dateFr(x.serviceDate)}<br>`:''}${isQuote?`<b>Validité jusqu’au :</b> ${dateFr(x.validity)}<br><b>Échéancier :</b> ${s(x.schedule||'À définir')} %<br>`:`<b>Date d’échéance :</b> ${dateFr(due)}<br><b>Conditions :</b> règlement à ${Number(st.paymentTermsDays||15)} jours`}</div></div>
      <h3>Détail des prestations</h3><div style="padding:12px 0;min-height:90px">${details}</div>
      <table><tr><th>Désignation</th><th style="text-align:right">Montant</th></tr><tr><td>${isCredit?'Avoir sur facture '+s(db.factures.find(f=>f.id===x.invoiceId)?.number||''):(isQuote?'Prestations décrites ci-dessus':s(x.kind||'Prestations facturées'))}</td><td style="text-align:right">${money(isCredit?-x.amount:x.amount)}</td></tr></table>
      <div class="total">${totalLabel} : ${isCredit?'-'+money(x.amount):money(x.amount)}</div>
      ${!isCredit&&!isQuote?`<p>Déjà réglé : ${money(paid)} · Avoirs : ${money(credits)} · <b>Reste à payer : ${money(balance)}</b></p>`:''}
      <p>${s(st.vatMention||'TVA non applicable, art. L. 223 et s. du CIBS')}<br>Escompte pour paiement anticipé : néant.</p>
      ${!isQuote&&!isCredit?`<p><b>Modes de règlement :</b> ${s(st.paymentMethods)}${st.iban?`<br><b>IBAN :</b> ${s(st.iban)}`:''}${st.bic?`<br><b>BIC :</b> ${s(st.bic)}`:''}</p>${legalPenalty}${payments}`:''}
      ${isQuote?`<div class="terms"><b>Conditions :</b> acompte et règlements selon l’échéancier indiqué. Le solde est dû à l’achèvement des prestations, sauf accord écrit contraire.</div><div class="signature">Bon pour accord, date et signature du client :<br><br><br>________________________________________</div>`:''}
      ${isCredit?`<p>Avoir établi en référence à la facture ${s(db.factures.find(f=>f.id===x.invoiceId)?.number||'')}.</p>`:''}
      <div class="foot">${s(st.legalName)} · WAKTP · Document généré depuis le logiciel de gestion local. Conserver un exemplaire.</div>
      </body></html>`;
    const w=window.open('','_blank');
    if(!w){alert('Autorise les fenêtres pop-up pour imprimer ce document.');return;}
    w.document.open();w.document.write(html);w.document.close();w.onload=()=>{w.focus();w.print();};
  };

  // Rendez-vous et interventions.
  window.newAppointment = function() {
    showTab('agenda');
    modalForm('Planifier une intervention',[
      {name:'title',label:'Intitulé de l’intervention',required:true},
      {name:'clientId',label:'Client',type:'select',options:clientOptionsPlus()},
      {name:'date',label:'Date',type:'date',required:true},{name:'time',label:'Heure',type:'time'},
      {name:'duration',label:'Durée estimée (heures)',type:'number'},
      {name:'address',label:'Adresse du chantier'},{name:'service',label:'Type de prestation',type:'select',options:['Nettoyage après décès','Nettoyage Diogène / insalubrité','Débarras','Désodorisation','Autre'].map(x=>({value:x,label:x}))},
      {name:'status',label:'Statut',type:'select',options:['À confirmer','Confirmée','En cours','Terminée','Reportée','Annulée'].map(x=>({value:x,label:x}))},
      {name:'reviewAllowed',label:'Demande d’avis Google autorisée / appropriée ?',type:'select',options:[{value:'Non',label:'Non / à ne pas envoyer'},{value:'Oui',label:'Oui'}]},
      {name:'quoteId',label:'Référence devis (facultatif)'},{name:'invoiceId',label:'Référence facture (facultatif)'},{name:'notes',label:'Notes / consignes',type:'textarea'}
    ],{date:DATE_NOW(),status:'À confirmer',service:'Nettoyage Diogène / insalubrité',reviewAllowed:'Non'},d=>{
      const c=d.clientId?clientFor(d.clientId):null;
      db.appointments.push({id:uid(),...d,clientName:c?.name||'',phone:c?.phone||'',address:d.address||c?.address||'',created:new Date().toISOString()});
    });
  };
  window.editAppointment = function(id) {
    const a=db.appointments.find(x=>x.id===id);if(!a)return;
    modalForm('Modifier l’intervention',[
      {name:'title',label:'Intitulé',required:true},{name:'clientId',label:'Client',type:'select',options:clientOptionsPlus()},
      {name:'date',label:'Date',type:'date'},{name:'time',label:'Heure',type:'time'},{name:'duration',label:'Durée estimée (heures)',type:'number'},
      {name:'address',label:'Adresse'},{name:'service',label:'Type de prestation',type:'select',options:['Nettoyage après décès','Nettoyage Diogène / insalubrité','Débarras','Désodorisation','Autre'].map(x=>({value:x,label:x}))},
      {name:'status',label:'Statut',type:'select',options:['À confirmer','Confirmée','En cours','Terminée','Reportée','Annulée'].map(x=>({value:x,label:x}))},
      {name:'reviewAllowed',label:'Demande d’avis Google autorisée / appropriée ?',type:'select',options:[{value:'Non',label:'Non / à ne pas envoyer'},{value:'Oui',label:'Oui'}]},
      {name:'quoteId',label:'Référence devis'},{name:'invoiceId',label:'Référence facture'},{name:'notes',label:'Notes',type:'textarea'}
    ],a,d=>{const c=d.clientId?clientFor(d.clientId):null;Object.assign(a,d,{clientName:c?.name||a.clientName||'',phone:c?.phone||a.phone||'',address:d.address||c?.address||''});if(d.status==='Terminée'&&!a.completedDate){a.completedDate=DATE_NOW();if(a.reviewAllowed==='Oui')a.reviewDue=daysFrom(db.settings.reviewDelayDays||3);}});
  };
  window.setAppointmentStatus = function(id,status) {
    const a=db.appointments.find(x=>x.id===id);if(!a)return;
    a.status=status;
    if(status==='Terminée'&&!a.completedDate){a.completedDate=DATE_NOW();if(a.reviewAllowed==='Oui')a.reviewDue=daysFrom(db.settings.reviewDelayDays||3);}
    if(status==='Reportée')a.notes=(a.notes||'')+'\nReportée le '+todayLabel();
    save();render();
  };
  window.openReviewSMS = function(id) {
    const a=db.appointments.find(x=>x.id===id);if(!a)return;
    if(a.reviewAllowed!=='Oui'){alert('Cette demande n’a pas été autorisée ou a été désactivée.');return;}
    const client=clientFor(a.clientId);const phone=a.phone||client?.phone||'';
    if(!phone){alert('Ajoute un numéro de téléphone au client avant de préparer le SMS.');return;}
    const msg=`Bonjour, nous espérons que notre intervention s’est bien déroulée et que vous êtes satisfait(e) de notre prestation. Si vous avez quelques instants, votre avis nous aiderait beaucoup à développer WAKTP : ${db.settings.reviewLink||''} Merci pour votre confiance.`;
    window.location.href=`sms:${encodeURIComponent(phone)}?body=${encodeURIComponent(msg)}`;
    a.reviewPreparedAt=DATE_NOW();save();
  };

  // Prospection : édition du fichier, statuts et géolocalisation uniquement à la demande.
  window.newProspect = function() {
    showTab('prospection');
    modalForm('Ajouter une agence funéraire',[
      {name:'name',label:'Nom de l’agence',required:true},{name:'address',label:'Adresse complète',required:true},{name:'phone',label:'Téléphone'},{name:'email',label:'Email'},
      {name:'status',label:'Statut',type:'select',options:Object.keys(statusColor).map(x=>({value:x,label:x}))},
      {name:'lastVisit',label:'Dernière visite',type:'date'},{name:'nextFollowUp',label:'Prochaine relance',type:'date'},{name:'notes',label:'Compte rendu / notes',type:'textarea'}
    ],{status:'Jamais visité'},d=>db.prospects.push({id:uid(),...d,lat:null,lon:null,created:new Date().toISOString()}));
  };
  window.editProspect = function(id) {
    const p=db.prospects.find(x=>x.id===id);if(!p)return;
    modalForm('Fiche de prospection',[
      {name:'name',label:'Nom de l’agence',required:true},{name:'address',label:'Adresse',required:true},{name:'phone',label:'Téléphone'},{name:'email',label:'Email'},
      {name:'status',label:'Statut',type:'select',options:Object.keys(statusColor).map(x=>({value:x,label:x}))},
      {name:'lastVisit',label:'Date de dernière visite',type:'date'},{name:'nextFollowUp',label:'Date de relance',type:'date'},{name:'notes',label:'Compte rendu / historique',type:'textarea'}
    ],p,d=>Object.assign(p,d,{lat:p.lat,lon:p.lon}));
  };
  window.setProspectStatus = function(id,status) {
    const p=db.prospects.find(x=>x.id===id);if(!p)return;
    p.status=status;
    if(status==='Visité')p.lastVisit=DATE_NOW();
    if(status==='À relancer'&&!p.nextFollowUp)p.nextFollowUp=daysFrom(7);
    save();render();
  };
  window.openProspectMap = function(id) {
    const p=db.prospects.find(x=>x.id===id);if(!p)return;
    const q=encodeURIComponent(`${p.address}, France`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${q}`,'_blank','noopener');
  };

  let leafletPromise=null, prospectMap=null, markerLayer=null;
  function loadLeaflet() {
    if(window.L)return Promise.resolve();
    if(leafletPromise)return leafletPromise;
    leafletPromise=new Promise((resolve,reject)=>{
      if(!document.getElementById('leafletCss')){const l=document.createElement('link');l.id='leafletCss';l.rel='stylesheet';l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(l);}
      const sc=document.createElement('script');sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';sc.onload=resolve;sc.onerror=reject;document.head.appendChild(sc);
    });
    return leafletPromise;
  }
  async function ensureMap() {
    const el=$('prospectMap');if(!el)return;
    try {
      await loadLeaflet();
      if(!prospectMap){el.innerHTML='';prospectMap=L.map(el).setView([48.25,-4.35],9);window.waktpProspectMap=()=>prospectMap;L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(prospectMap);markerLayer=L.layerGroup().addTo(prospectMap);}
      setTimeout(()=>prospectMap.invalidateSize(),150);
      renderMapMarkers();
    } catch(e) { el.innerHTML='<div class="empty">Carte indisponible : vérifie la connexion Internet. Le fichier de prospection reste accessible ci-dessous.</div>'; }
  }
  function renderMapMarkers() {
    if(!markerLayer)return;markerLayer.clearLayers();
    for(const p of db.prospects){if(p.lat==null||p.lon==null||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)))continue;
      const color=statusColor[p.status]||'#818892';
      const marker=L.circleMarker([Number(p.lat),Number(p.lon)],{radius:8,color,fillColor:color,fillOpacity:.9,weight:2}).addTo(markerLayer);
      marker.bindPopup(`<b>${s(p.name)}</b><br>${s(p.address)}<br><span>${s(p.status)}</span><br><button onclick="editProspect('${p.id}')">Ouvrir la fiche</button> <button onclick="addProspectToRoute('${p.id}')">Ajouter au trajet</button>`);
    }
    const points=db.prospects.filter(p=>p.lat!=null&&p.lon!=null&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon)));
    if(points.length){const bounds=L.latLngBounds(points.map(p=>[Number(p.lat),Number(p.lon)]));prospectMap.fitBounds(bounds.pad(.12));}
  }
  window.geocodeAllProspects = async function() {
    await ensureMap();
    const pending=db.prospects.filter(p=>p.lat==null||p.lon==null||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)));
    if(!pending.length){$('mapProgress').textContent='Tous les points sont déjà positionnés.';return;}
    let done=0;
    for(const p of pending){
      $('mapProgress').textContent=`Géolocalisation ${done+1}/${pending.length} : ${p.name}`;
      try {
        const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(p.address+', France');
        const response=await fetch(url,{headers:{'Accept-Language':'fr'}});
        if(response.ok){const results=await response.json();if(results[0]){p.lat=Number(results[0].lat);p.lon=Number(results[0].lon);}}
      } catch(e) { console.warn('Géocodage impossible pour',p.name,e); }
      done++;
      renderMapMarkers();
      await new Promise(resolve=>setTimeout(resolve,1100)); // respect de la limite d’usage du service public
    }
    save();$('mapProgress').textContent=`${db.prospects.filter(p=>p.lat&&p.lon).length} point(s) positionné(s) sur ${db.prospects.length}. Les adresses non géocodées restent visibles dans la liste.`;
  };
  window.renderProspects = function() {
    const term=($('prospectSearch')?.value||'').toLocaleLowerCase('fr');
    const filter=$('prospectFilter')?.value||'';
    const list=db.prospects.filter(p=>(!term||`${p.name} ${p.address} ${p.phone} ${p.notes}`.toLocaleLowerCase('fr').includes(term))&&(!filter||p.status===filter));
    $('prospectCount').textContent=`${list.length} / ${db.prospects.length} contact(s)`;
    $('prospectsList').innerHTML=list.length?list.map(p=>`<div class="item"><div class="between"><b>${s(p.name)}</b><span class="prospectStatus" style="color:${statusColor[p.status]||'#aaa'};border-color:${statusColor[p.status]||'#555'}">${s(p.status||'Jamais visité')}</span></div><div class="tiny">${s(p.address)}<br>${s(p.phone)}${p.email?' · '+s(p.email):''}<br>Dernière visite : ${dateFr(p.lastVisit)} · Relance : ${dateFr(p.nextFollowUp)}</div><div class="actions"><button class="small" onclick="editProspect('${p.id}')">Fiche / notes</button><button class="small" onclick="openProspectMap('${p.id}')">Itinéraire</button><button class="small" onclick="setProspectStatus('${p.id}','Visité')">Visité</button><button class="small" onclick="setProspectStatus('${p.id}','À relancer')">Relance</button></div></div>`).join(''):'<div class="empty">Aucun contact pour ce filtre.</div>';
  };



  // ===== WAKTP V3.1 — catalogue de prestations, devis détaillés, factures et cartographie =====
  const DEFAULT_SERVICE_CATALOG = [
    ['Débarras et évacuation','m³',0],['Tri et conditionnement des déchets','heure',0],['Nettoyage extrême','m²',0],
    ['Nettoyage après décès','forfait',0],['Nettoyage Diogène / insalubrité','forfait',0],['Désinfection des surfaces','m²',0],
    ['Traitement des odeurs','forfait',0],['Désodorisation professionnelle','forfait',0],['Nettoyage des sanitaires','forfait',0],
    ['Nettoyage cuisine','forfait',0],['Nettoyage des sols et murs','m²',0],['Nettoyage mobilier','unité',0],
    ['Évacuation en déchetterie','m³',0],['Fournitures et consommables','forfait',0],['Main-d’œuvre supplémentaire','heure',0],['Déplacement','forfait',0]
  ].map(([label,unit,price])=>({id:uid(),label,unit,price:Number(price)}));
  db.serviceCatalog = arr(db.serviceCatalog);
  if(!db.serviceCatalog.length) db.serviceCatalog=DEFAULT_SERVICE_CATALOG;
  db.clients = arr(db.clients); db.prospects=arr(db.prospects);
  db.devis.forEach(q=>{ if(!Array.isArray(q.lines)) q.lines=[]; });
  db.factures.forEach(f=>{ if(!Array.isArray(f.lines)) f.lines=[]; if(f.vatRate==null)f.vatRate=0; if(f.vatAmount==null)f.vatAmount=0; if(f.amountHT==null)f.amountHT=asNum(f.amount); if(f.amountTTC==null)f.amountTTC=asNum(f.amount); });

  function quoteLinesFromDoc(doc){
    if(Array.isArray(doc?.lines)&&doc.lines.length) return doc.lines.map(x=>({...x}));
    const amount=asNum(doc?.amount);
    return amount?[{label:doc?.description||'Prestation globale',unit:'forfait',quantity:1,unitPrice:amount,total:amount}]:[];
  }
  function sumLines(lines){return Math.round(lines.reduce((a,x)=>a+asNum(x.quantity)*asNum(x.unitPrice),0)*100)/100;}
  function catalogueOptions(){return db.serviceCatalog.map(x=>`<option value="${s(x.id)}">${s(x.label)} — ${s(x.unit)}${asNum(x.price)?' · '+money(x.price):''}</option>`).join('');}
  function quoteEditor(doc,kind){
    const isInvoice=kind==='facture', isEdit=!!doc?.id;
    const x=doc||{number:nextNumber(isInvoice?db.factures:db.devis,isInvoice?'FAC':'DEV'),dateIssue:DATE_NOW(),due:dueDateFrom(DATE_NOW(),db.settings.paymentTermsDays),status:isInvoice?'À payer':'Brouillon',clientType:'Particulier',schedule:`${db.settings.depositPercent||30},${100-(db.settings.depositPercent||30)}`};
    let lines=quoteLinesFromDoc(x);
    const section=document.querySelector('main section:not(.hidden)');
    document.getElementById('formCard')?.remove();
    section.insertAdjacentHTML('afterbegin',`<div class="card" id="quoteEditorCard">
      <div class="between"><h2>${isEdit?'Modifier':'Nouveau'} ${isInvoice?'une facture':'un devis'}</h2><button class="small" type="button" id="qeClose">Fermer</button></div>
      <form id="qeForm">
        <div class="two"><div><label>Client</label><select name="clientId"><option value="">— Sélectionner —</option>${db.clients.filter(c=>!c.archived||c.id===x.clientId).map(c=>`<option value="${s(c.id)}" ${x.clientId===c.id?'selected':''}>${s(c.name)}${c.archived?' (archivé)':''}</option>`).join('')}</select></div><div><label>Nom du client / société</label><input name="clientName" required value="${s(x.clientName||'')}"></div></div>
        <div class="two"><div><label>Adresse client</label><input name="clientAddress" value="${s(x.clientAddress||'')}"></div><div><label>Date d'émission</label><input name="dateIssue" type="date" value="${s(x.dateIssue||DATE_NOW())}"></div></div>
        ${isInvoice?`<div class="two"><div><label>Date de réalisation</label><input name="serviceDate" type="date" value="${s(x.serviceDate||'')}"></div><div><label>Date d'échéance</label><input name="due" type="date" value="${s(x.due||'')}"></div></div>`:`<div class="two"><div><label>Validité du devis</label><input name="validity" type="date" value="${s(x.validity||'')}"></div><div><label>Échéancier (%)</label><input name="schedule" value="${s(x.schedule||'30,70')}"></div></div>`}
        <label>Prestations du chantier</label><div class="tiny">Choisis une prestation prédéfinie : elle ajoute une ligne avec son prix. Tu peux modifier chaque ligne ou ajouter une prestation libre.</div>
        <div class="row" style="gap:8px;align-items:center"><select id="qeCatalog" style="flex:1"><option value="">Ajouter une prestation du catalogue…</option>${catalogueOptions()}</select><button class="small" type="button" id="qeAdd">Ajouter</button><button class="small" type="button" id="qeManual">+ Libre</button></div>
        <div id="qeLines" class="list" style="margin-top:10px"></div>
        <div class="card" style="margin-top:12px"><div class="between"><span>Total HT</span><b id="qeHT">0,00 €</b></div><div class="between"><span>TVA (franchise en base : 0 %)</span><b id="qeVAT">0,00 €</b></div><div class="between"><b>Total TTC</b><b id="qeTTC">0,00 €</b></div><div class="tiny">TVA non applicable, art. 293 B du CGI. Les montants HT et TTC sont identiques tant que WAKTP bénéficie de la franchise en base.</div></div>
        ${isInvoice?`<label>Mode de règlement</label><select name="paymentMethod"><option>Virement bancaire</option><option>Chèque</option><option>Espèces</option><option>Carte bancaire</option></select>`:`<label>Statut</label><select name="status">${['Brouillon','Envoyé','En attente','Relance','Accepté','Refusé'].map(v=>`<option ${x.status===v?'selected':''}>${v}</option>`).join('')}</select>`}
        <label>Notes ${isInvoice?'internes':''}</label><textarea name="notes">${s(x.notes||'')}</textarea>
        <div class="actions"><button class="primary" type="submit">Enregistrer ${isInvoice?'la facture':'le devis'}</button></div>
      </form></div>`);
    const root=$('quoteEditorCard'), lineBox=$('qeLines');
    function drawLines(){
      lineBox.innerHTML=lines.map((l,i)=>`<div class="item qeLine" data-i="${i}"><div class="between"><b>Ligne ${i+1}</b><button type="button" class="small danger" data-remove="${i}">Supprimer</button></div><label>Désignation</label><input data-k="label" value="${s(l.label||'')}" required><div class="two"><div><label>Unité</label><input data-k="unit" value="${s(l.unit||'forfait')}"></div><div><label>Quantité</label><input data-k="quantity" type="number" min="0" step="0.01" value="${s(l.quantity??1)}"></div></div><div class="two"><div><label>Prix unitaire (€)</label><input data-k="unitPrice" type="number" min="0" step="0.01" value="${s(l.unitPrice??0)}"></div><div><label>Total ligne</label><b class="qeLineTotal">${money(asNum(l.quantity)*asNum(l.unitPrice))}</b></div></div></div>`).join('')||'<div class="empty">Aucune prestation. Ajoute une ligne pour commencer.</div>';
      updateTotals();
    }
    function updateTotals(){const total=sumLines(lines);$('qeHT').textContent=money(total);$('qeVAT').textContent=money(0);$('qeTTC').textContent=money(total);}
    function readRows(){lineBox.querySelectorAll('.qeLine').forEach(el=>{const i=Number(el.dataset.i);el.querySelectorAll('[data-k]').forEach(inp=>{const k=inp.dataset.k;lines[i][k]=['quantity','unitPrice'].includes(k)?asNum(inp.value):inp.value;});const total=asNum(lines[i].quantity)*asNum(lines[i].unitPrice);el.querySelector('.qeLineTotal').textContent=money(total);});updateTotals();}
    function addLine(line){readRows();lines.push({...line,quantity:line.quantity??1,unitPrice:asNum(line.unitPrice)});drawLines();}
    drawLines();
    lineBox.addEventListener('input',readRows);
    lineBox.addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b){readRows();lines.splice(Number(b.dataset.remove),1);drawLines();}});
    $('qeAdd').onclick=()=>{const id=$('qeCatalog').value;const item=db.serviceCatalog.find(z=>z.id===id);if(!item)return;addLine({label:item.label,unit:item.unit,quantity:1,unitPrice:asNum(item.price)});$('qeCatalog').value='';};
    $('qeManual').onclick=()=>addLine({label:'Prestation personnalisée',unit:'forfait',quantity:1,unitPrice:0});
    $('qeClose').onclick=()=>root.remove();
    $('qeForm').onsubmit=e=>{e.preventDefault();readRows();if(!lines.length){alert('Ajoute au moins une prestation.');return;}if(lines.some(l=>!String(l.label||'').trim()||asNum(l.quantity)<=0)){alert('Vérifie les désignations et quantités.');return;}
      const d=Object.fromEntries(new FormData(e.target));const c=d.clientId?clientFor(d.clientId):null;const amount=sumLines(lines);
      const common={...d,clientName:d.clientName||c?.name||'',clientAddress:d.clientAddress||c?.address||'',clientType:c?.type||x.clientType||'Particulier',clientSiren:c?.siren||x.clientSiren||'',lines:lines.map(l=>({...l,total:Math.round(asNum(l.quantity)*asNum(l.unitPrice)*100)/100})),amount,amountHT:amount,vatRate:0,vatAmount:0,amountTTC:amount,description:lines.map(l=>`${l.label} — ${l.quantity} ${l.unit} × ${money(l.unitPrice)}`).join('\n')};
      if(isInvoice){
        if(isEdit){Object.assign(x,common,{number:x.number});}
        else db.factures.push({id:uid(),number:nextNumber(db.factures,'FAC'),...common,payments:[],created:new Date().toISOString(),status:'À payer',kind:'Facture'});
      }else{
        if(isEdit){Object.assign(x,common,{number:x.number});}
        else db.devis.push({id:uid(),number:nextNumber(db.devis,'DEV'),...common,created:new Date().toISOString(),followUps:[]});
      }
      root.remove();save();render();
    };
  }
  window.newDevis=function(amount){showTab('devis');const q=amount?{amount:Number(amount),description:'Estimation issue du calculateur',lines:[{label:'Prestation estimée',unit:'forfait',quantity:1,unitPrice:Number(amount),total:Number(amount)}]}:null;quoteEditor(q,'devis');};
  window.editQuote=function(id){const q=db.devis.find(v=>v.id===id);if(q){showTab('devis');quoteEditor(q,'devis');}};
  const previousEditDoc=window.editDoc;
  window.editDoc=function(type,id){if(type==='factures'){const f=db.factures.find(v=>v.id===id);if(f){showTab('factures');quoteEditor(f,'facture');}return;}if(previousEditDoc)previousEditDoc(type,id);};
  window.newFacture=function(){showTab('factures');quoteEditor(null,'facture');};
  window.invoiceFromQuote=function(id){
    const q=db.devis.find(v=>v.id===id);if(!q)return;
    const schedule=String(q.schedule||`${db.settings.depositPercent||30},${100-(db.settings.depositPercent||30)}`).split(',').map(v=>Number(v.trim())).filter(v=>v>0);
    if(Math.round(schedule.reduce((a,b)=>a+b,0))!==100){alert('L’échéancier du devis doit totaliser 100 %.');return;}
    const linked=db.factures.filter(f=>f.quoteId===id);const index=linked.length;if(index>=schedule.length){alert('Toutes les étapes du devis sont déjà facturées.');return;}
    if(q.status!=='Accepté'&&!confirm('Le devis n’est pas marqué comme accepté. Créer quand même la facture ?'))return;
    const total=asNum(q.amount);const prior=linked.reduce((a,f)=>a+asNum(f.amount),0);const stage=Math.round(total*schedule[index])/100;const amount=Math.max(0,Math.min(stage,total-prior));if(amount<=0){alert('Le solde est déjà facturé.');return;}
    const factor=total?amount/total:0;const lines=quoteLinesFromDoc(q).map(l=>({...l,quantity:asNum(l.quantity)*factor,total:asNum(l.total??asNum(l.quantity)*asNum(l.unitPrice))*factor}));
    db.factures.push({id:uid(),number:nextNumber(db.factures,'FAC'),quoteId:id,stageIndex:index,stagePercent:schedule[index],kind:index===0?'Acompte':index===schedule.length-1?'Solde':'Situation',clientId:q.clientId||'',clientName:q.clientName,clientType:q.clientType||'Particulier',clientSiren:q.clientSiren||'',clientAddress:q.clientAddress,lines,amount,amountHT:amount,vatRate:0,vatAmount:0,amountTTC:amount,description:`Facturation ${index+1}/${schedule.length} du devis ${q.number}\n`+lines.map(l=>`${l.label} — ${l.quantity} ${l.unit}`).join('\n'),dateIssue:DATE_NOW(),due:dueDateFrom(DATE_NOW(),db.settings.paymentTermsDays),paymentMethod:'Virement bancaire',payments:[],status:'À payer',created:new Date().toISOString()});
    save();showTab('factures');
  };
  window.printDoc=function(type,id){
    const x=db[type].find(v=>v.id===id);if(!x)return;const isInvoice=type==='factures';const lines=quoteLinesFromDoc(x);const total=asNum(x.amount);const rows=lines.map(l=>`<tr><td>${s(l.label)}</td><td>${s(l.quantity??1)} ${s(l.unit||'')}</td><td style="text-align:right">${money(l.unitPrice)}</td><td style="text-align:right">${money(asNum(l.quantity??1)*asNum(l.unitPrice))}</td></tr>`).join('');
    $('printArea').innerHTML=`<div style="font-family:Arial;color:#111;padding:28px;max-width:850px;margin:auto"><h1 style="letter-spacing:5px">WAKTP</h1><p>${s(db.settings.legalName||'Benoît Bergot – Entrepreneur individuel')}<br>${s(db.settings.companyAddress||'')}<br>${s(db.settings.companyEmail||'')} · ${s(db.settings.companyPhone||'')}<br>SIRET : ${s(db.settings.companySiret||'')}</p><hr><h2>${isInvoice?'FACTURE':'DEVIS'} ${s(x.number)}</h2><p><b>Client :</b> ${s(x.clientName)}<br>${s(x.clientAddress||'')}<br>Date : ${dateFr(x.dateIssue||DATE_NOW())}</p><table style="width:100%;border-collapse:collapse;margin-top:30px"><thead><tr><th style="text-align:left;border-bottom:1px solid #333">Prestation</th><th style="text-align:left;border-bottom:1px solid #333">Qté</th><th style="text-align:right;border-bottom:1px solid #333">Prix unitaire</th><th style="text-align:right;border-bottom:1px solid #333">Total</th></tr></thead><tbody>${rows}</tbody></table><div style="margin:28px 0 0 auto;max-width:300px"><p>Total HT : <b>${money(total)}</b></p><p>TVA (0 %) : <b>${money(0)}</b></p><h2>Total TTC : ${money(total)}</h2></div><p style="margin-top:30px">TVA non applicable, art. 293 B du CGI.</p>${isInvoice?`<p>Échéance : ${dateFr(x.due)}<br>Règlement : ${s(x.paymentMethod||'Virement bancaire')}</p>${db.settings.iban?`<p>IBAN : ${s(db.settings.iban)} · BIC : ${s(db.settings.bic||'')}</p>`:''}`:''}<p style="margin-top:55px;font-size:11px;color:#555">${s(x.notes||'')}</p></div>`;
    $('printArea').classList.remove('hidden');window.print();$('printArea').classList.add('hidden');
  };

  // Suppression client sécurisée : archivage si des documents ou chantiers le référencent.
  window.deleteClient=function(id){const c=clientFor(id);if(!c)return;const linked=db.dossiers.some(v=>v.clientId===id)||db.devis.some(v=>v.clientId===id)||db.factures.some(v=>v.clientId===id);if(linked){if(!confirm(`Ce client est lié à des dossiers, devis ou factures. L’archiver ? L’historique sera conservé et le client ne sera plus proposé pour les nouveaux documents.`))return;c.archived=true;c.archivedAt=new Date().toISOString();}else{if(!confirm(`Supprimer définitivement le client ${c.name} ?`))return;db.clients=db.clients.filter(v=>v.id!==id);}save();render();};
  window.editClient=function(id){const c=clientFor(id);if(!c)return;modalForm('Modifier client',[{name:'type',label:'Type de client',type:'select',options:[{value:'Particulier',label:'Particulier'},{value:'Professionnel',label:'Professionnel'}]},{name:'name',label:'Nom / société',required:true},{name:'siren',label:'SIREN du client professionnel'},{name:'phone',label:'Téléphone'},{name:'email',label:'Email',type:'email'},{name:'address',label:'Adresse complète'},{name:'notes',label:'Notes',type:'textarea'}],c,d=>Object.assign(c,d));};
  window.restoreClient=function(id){const c=clientFor(id);if(c){c.archived=false;delete c.archivedAt;save();render();}};

  // Catalogue modifiable depuis un panneau dédié dans l'onglet Devis.
  function ensureCatalogPanel(){const section=$('devis');if(!section||$('serviceCatalogPanel'))return;section.insertAdjacentHTML('beforeend',`<div class="card" id="serviceCatalogPanel"><div class="between"><h2>Catalogue des prestations WAKTP</h2><button class="small" id="addCatalogItem">+ Ajouter</button></div><p class="tiny">Les prix ci-dessous sont tes prix de vente HT à définir. Le catalogue est enregistré sur cet appareil.</p><div id="serviceCatalogList" class="list"></div></div>`);$('addCatalogItem').onclick=()=>modalForm('Ajouter une prestation',[{name:'label',label:'Nom de la prestation',required:true},{name:'unit',label:'Unité (forfait, m², m³, heure, unité)',required:true},{name:'price',label:'Prix unitaire (€)',type:'number',required:true}],{unit:'forfait',price:0},d=>db.serviceCatalog.push({id:uid(),label:d.label,unit:d.unit,price:asNum(d.price)}));}
  function renderCatalog(){ensureCatalogPanel();if(!$('serviceCatalogList'))return;$('serviceCatalogList').innerHTML=db.serviceCatalog.map(x=>`<div class="item"><div class="between"><b>${s(x.label)}</b><b>${money(x.price)} / ${s(x.unit)}</b></div><div class="actions"><button class="small" onclick="editCatalogItem('${x.id}')">Modifier</button><button class="small danger" onclick="deleteCatalogItem('${x.id}')">Supprimer</button></div></div>`).join('');}
  window.editCatalogItem=function(id){const x=db.serviceCatalog.find(v=>v.id===id);if(!x)return;modalForm('Modifier prestation',[{name:'label',label:'Nom',required:true},{name:'unit',label:'Unité',required:true},{name:'price',label:'Prix unitaire (€)',type:'number',required:true}],x,d=>Object.assign(x,{label:d.label,unit:d.unit,price:asNum(d.price)}));};
  window.deleteCatalogItem=function(id){if(confirm('Supprimer cette prestation du catalogue ? Les devis déjà enregistrés ne seront pas modifiés.')){db.serviceCatalog=db.serviceCatalog.filter(v=>v.id!==id);save();render();}};

  // Élargissement des données de prospection sans écraser les fiches et notes existantes.
  const extraFuneral = [
    ['Pompes Funèbres Poulichot – Morlaix (La Vierge Noire)','Rue du Cosquer, La Vierge Noire, 29600 Morlaix','02 98 88 00 88'],
    ['Pompes Funèbres Poulichot – Morlaix (Kersaint-Gilly)','Rue de Kersaint-Gilly, 29600 Morlaix','02 98 88 00 88'],
    ['Pompes Funèbres Poulichot – Plougonven','ZA de Ker Etienne, 29640 Plougonven','02 98 88 00 88'],
    ['Pompes Funèbres Poulichot – Guerlesquin','Centre commercial Ar Roudour, 29650 Guerlesquin','02 98 88 00 88'],
    ['Pompes Funèbres Poulichot / Iwan Etienne – Le Faou','8 Place Saint-Joseph, 29590 Le Faou','02 98 86 60 60'],
    ['Pompes Funèbres Poulichot / Iwan Etienne – Hanvec','Route d’Irvillac, 29460 Hanvec','02 98 86 60 60'],
    ['Pompes Funèbres Poulichot / Iwan Etienne – Pont-de-Buis','3 Route du Belvédère, 29590 Pont-de-Buis-lès-Quimerch','02 98 86 60 60'],
    ['Pompes Funèbres Gouriou','1 Place de la Gare, 29233 Cléder',''],
    ['Pompes Funèbres Bodiger – Plougastel','6 Rue du Château d’Eau, 29470 Plougastel-Daoulas','02 98 40 25 80'],
    ['Pompes Funèbres Bodiger – Daoulas','5 Route de Quimper, 29460 Daoulas',''],
    ['Pompes Funèbres Bodiger – Dirinon','Le Stum, 29460 Dirinon',''],
    ['Pompes Funèbres Le Boedec – Pleyben','34 Rue de Trésiguidy, 29190 Pleyben',''],
    ['Pompes Funèbres Le Boedec – Châteauneuf-du-Faou','ZI de Croas Leneven, 29520 Châteauneuf-du-Faou',''],
    ['Pompes Funèbres Le Boedec – Briec','2 Grand’Place, 29510 Briec','']
  ];
  const lawPoints = [
    ['Gendarmerie nationale – Saint-Renan','5 Route de Plouzané, 29290 Saint-Renan','02 98 84 21 13','gendarmerie'],
    ['Gendarmerie nationale – Landerneau','14 Rue Henri Dunant, 29800 Landerneau','02 98 85 00 82','gendarmerie'],
    ['Gendarmerie nationale – Fouesnant','2 Route de Bénodet, 29170 Fouesnant','02 98 56 00 11','gendarmerie'],
    ['Gendarmerie nationale – Plogastel-Saint-Germain','1 Rue Stang Keleron, 29710 Plogastel-Saint-Germain','02 98 54 58 65','gendarmerie'],
    ['Gendarmerie nationale – Briec','55 Route de Landudal, 29510 Briec','02 98 57 93 13','gendarmerie'],
    ['Gendarmerie nationale – Locronan','1 Rue des Bruyères, 29180 Locronan','02 98 91 70 01','gendarmerie'],
    ['Gendarmerie nationale – Châteaulin','Rue de Coatigrac’h, 29150 Châteaulin','02 98 86 10 35','gendarmerie'],
    ['Gendarmerie nationale – Pont-Aven','2 Cité de Kerentrech, 29930 Pont-Aven','02 98 06 07 28','gendarmerie'],
    ['Gendarmerie nationale – Pont-l’Abbé','17 Rue Guy Le Garrec, 29120 Pont-l’Abbé','','gendarmerie'],
    ['Gendarmerie nationale – Châteauneuf-du-Faou','Rue de Quimper, 29520 Châteauneuf-du-Faou','02 98 81 70 12','gendarmerie'],
    ['Gendarmerie nationale – Quimper (groupement)','12 Place de la Tour d’Auvergne, 29000 Quimper','','gendarmerie'],
    ['Commissariat de police – Brest','15 Rue Colbert, 29200 Brest','02 21 09 53 60','police'],
    ['Commissariat de police – Brest Bellevue','Place Napoléon III, 29200 Brest','02 21 09 56 32','police'],
    ['Commissariat de police – Quimper','3 Rue Théodore Le Hars, 29000 Quimper','02 90 41 35 50','police'],
    ['Commissariat de police – Morlaix','17 Place Charles de Gaulle, 29600 Morlaix','02 21 09 56 77','police'],
    ['Commissariat de police – Concarneau','1 Avenue de la Gare, 29900 Concarneau','02 90 41 33 80','police']
  ];
  function addProspectIfMissing(name,address,phone,category='funeral'){
    const key=(name+' '+address).toLocaleLowerCase('fr').replace(/[^a-z0-9]+/g,'');
    if(db.prospects.some(p=>((p.name+' '+p.address).toLocaleLowerCase('fr').replace(/[^a-z0-9]+/g,''))===key))return;
    db.prospects.push({id:uid(),name,address,phone:phone||'',email:'',status:'Jamais visité',lastVisit:'',nextFollowUp:'',notes:'Adresse issue d’une source publique ; à vérifier avant déplacement.',lat:null,lon:null,category,created:new Date().toISOString(),source:'Recherche publique – décembre 2026'});
  }
  extraFuneral.forEach(([n,a,t])=>addProspectIfMissing(n,a,t,'funeral'));
  lawPoints.forEach(([n,a,t,c])=>addProspectIfMissing(n,a,t,c));

  // Refonte des points : étoiles dédiées pour les services de police et gendarmerie.
  let lawLayer=null;
  function renderMapMarkersV3(){
    if(!markerLayer)return;markerLayer.clearLayers();if(!lawLayer)lawLayer=L.layerGroup().addTo(prospectMap);else lawLayer.clearLayers();
    for(const p of db.prospects){if(p.lat==null||p.lon==null||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)))continue;
      if(p.category==='police'||p.category==='gendarmerie'){
        const star=L.divIcon({className:'waktp-law-star',html:'<span style="display:block;color:#f59e0b;font-size:25px;text-shadow:0 1px 3px #111;line-height:25px">★</span>',iconSize:[26,26],iconAnchor:[13,13]});
        L.marker([Number(p.lat),Number(p.lon)],{icon:star}).addTo(lawLayer).bindPopup(`<b>${s(p.name)}</b><br>${s(p.address)}<br>${s(p.phone)}<br><span>${p.category==='police'?'Commissariat / police':'Gendarmerie'}</span><br><button onclick="editProspect('${p.id}')">Ouvrir la fiche</button> <button onclick="addProspectToRoute('${p.id}')">Ajouter au trajet</button>`);
      }else{
        const color=statusColor[p.status]||'#818892';L.circleMarker([Number(p.lat),Number(p.lon)],{radius:8,color,fillColor:color,fillOpacity:.9,weight:2}).addTo(markerLayer).bindPopup(`<b>${s(p.name)}</b><br>${s(p.address)}<br><span>${s(p.status)}</span><br><button onclick="editProspect('${p.id}')">Ouvrir la fiche</button> <button onclick="addProspectToRoute('${p.id}')">Ajouter au trajet</button>`);
      }
    }
    const pts=db.prospects.filter(p=>p.lat!=null&&p.lon!=null&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon)));
    if(pts.length)prospectMap.fitBounds(L.latLngBounds(pts.map(p=>[Number(p.lat),Number(p.lon)])).pad(.12));
  }
  // Rebind after the existing map functions have been declared.
  const oldRenderMapMarkers=renderMapMarkers;
  renderMapMarkers=renderMapMarkersV3;
  window.refreshProspectMap=async function(){
    await ensureMap();
    const pending=db.prospects.filter(p=>p.lat==null||p.lon==null||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)));
    let done=0,failed=0;
    for(const p of pending){
      const progress=$('mapProgress');if(progress)progress.textContent=`Géolocalisation ${done+1}/${pending.length} : ${p.name}`;
      try{const u='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(p.address+', France');const r=await fetch(u,{headers:{'Accept-Language':'fr'}});if(r.ok){const a=await r.json();if(a[0]){p.lat=Number(a[0].lat);p.lon=Number(a[0].lon);}else failed++;}else failed++;}catch(e){failed++;}
      done++;renderMapMarkersV3();await new Promise(resolve=>setTimeout(resolve,1100));
    }
    save();renderMapMarkersV3();const placed=db.prospects.filter(p=>p.lat!=null&&p.lon!=null&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))).length;
    if($('mapProgress'))$('mapProgress').textContent=`${placed} point(s) affichable(s) sur ${db.prospects.length} · ${failed} adresse(s) non géocodée(s). Les fiches restent dans la liste.`;
  };
  window.geocodeAllProspects=window.refreshProspectMap;
  // Légende et filtres de catégories, compteur réel des points affichés.
  const prospectSection=$('prospection');if(prospectSection){
    const legend=prospectSection.querySelector('#prospectMap')?.parentElement;
    if(legend&&!$('mapLegendV3'))legend.insertAdjacentHTML('beforeend',`<div id="mapLegendV3" class="row" style="gap:14px;flex-wrap:wrap;margin-top:10px"><span class="tiny"><b style="color:#60a5fa">●</b> Pompes funèbres</span><span class="tiny"><b style="color:#f59e0b">★</b> Gendarmeries / commissariats</span><label class="tiny"><input type="checkbox" id="showFuneral" checked> Pompes funèbres</label><label class="tiny"><input type="checkbox" id="showLaw" checked> Police / gendarmerie</label></div>`);
    $('showFuneral')?.addEventListener('change',()=>{if(markerLayer)prospectMap.removeLayer(markerLayer);if($('showFuneral').checked)markerLayer.addTo(prospectMap);});
    $('showLaw')?.addEventListener('change',()=>{if(lawLayer)prospectMap.removeLayer(lawLayer);if($('showLaw').checked&&lawLayer)lawLayer.addTo(prospectMap);});
    const b=prospectSection.querySelector('button[onclick="geocodeAllProspects()"]');if(b)b.textContent='Actualiser / géolocaliser tous les points manquants';
  }
  // Les fiches d'organismes publics sont dans le même fichier, avec catégorie dédiée.
  const oldRenderProspects=window.renderProspects;
  window.renderProspects=function(){
    if(typeof oldRenderProspects==='function')oldRenderProspects();
    const count=$('prospectCount');if(count){const mapped=db.prospects.filter(p=>p.lat!=null&&p.lon!=null).length;count.textContent=`${db.prospects.length} établissements · ${mapped} sur la carte`+(db.prospects.length-mapped?` · ${db.prospects.length-mapped} à géocoder`:'');}
    const list=$('prospectsList');if(list){list.querySelectorAll('.item').forEach((el)=>{const title=el.querySelector('b');const p=db.prospects.find(x=>x.name===title?.textContent);if(p&&(p.category==='police'||p.category==='gendarmerie')){const tag=document.createElement('span');tag.className='badge';tag.textContent=p.category==='police'?'Police':'Gendarmerie';title?.parentElement?.appendChild(tag);}});}
  };
  // Client archivé : il reste visible et restaurable, mais n'est plus proposé dans les nouveaux documents.
  const oldRenderPlus=renderPlus;
  renderPlus=function(){oldRenderPlus();if($('clientsList'))$('clientsList').innerHTML=db.clients.length?db.clients.map(c=>`<div class="item"><div class="between"><b>${s(c.name)}</b><span class="badge">${s(c.type||'Particulier')}${c.archived?' · Archivé':''}</span></div><div class="tiny">${s(c.phone)} · ${s(c.email)}<br>${s(c.address)}${c.siren?'<br>SIREN : '+s(c.siren):''}</div><div class="actions"><button class="small" onclick="editClient('${c.id}')">Modifier</button>${c.archived?`<button class="small" onclick="restoreClient('${c.id}')">Restaurer</button>`:`<button class="small danger" onclick="deleteClient('${c.id}')">Supprimer</button>`}</div></div>`).join(''):'<div class="empty">Aucun client enregistré.</div>';renderCatalog();};


  // Sauvegarde : export complet, restauration avec validation et sauvegarde locale de secours.
  window.exportData = function() {
    const payload={...db,exportedAt:new Date().toISOString(),appVersion:'3.1'};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='WAKTP-sauvegarde-'+DATE_NOW()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  window.importData = function() {
    const file=$('importFile')?.files?.[0];if(!file)return alert('Choisis un fichier JSON.');
    const r=new FileReader();r.onload=()=>{
      try{
        const x=JSON.parse(r.result);
        if(!Array.isArray(x.clients)||!Array.isArray(x.dossiers)||!Array.isArray(x.devis)||!Array.isArray(x.factures))throw new Error('structure');
        if(!confirm('Remplacer les données de cet appareil par la sauvegarde sélectionnée ? Télécharge d’abord une copie actuelle si nécessaire.'))return;
        db={...db,...x};db.prospects=arr(db.prospects);db.appointments=arr(db.appointments);db.avoirs=arr(db.avoirs);db.settings={...db.settings,...(x.settings||{})};save();fillSettingsForm();render();alert('Sauvegarde restaurée.');
      }catch(e){alert('Fichier invalide ou incompatible.');}
    };r.readAsText(file);
  };

  function renderDashboardAlerts() {
    const upcoming=arr(db.appointments).filter(a=>a.date>=DATE_NOW()&&!['Terminée','Annulée'].includes(a.status)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
    const quotes=arr(db.devis).filter(q=>q.followUpDate&&q.followUpDate<=DATE_NOW()&&!['Accepté','Refusé'].includes(q.status)).slice(0,4);
    const unpaid=arr(db.factures).filter(f=>f.due&&f.due<DATE_NOW()&&outstanding(f)>0).slice(0,4);
    const reviews=arr(db.appointments).filter(a=>a.reviewAllowed==='Oui'&&a.reviewDue&&a.reviewDue<=DATE_NOW()&&!a.reviewPreparedAt).slice(0,4);
    $('dashUpcoming').innerHTML=upcoming.length?upcoming.map(a=>`<div class="item"><b>${s(a.title)}</b><div class="tiny">${dateFr(a.date)} ${s(a.time)} · ${s(a.clientName||clientFor(a.clientId)?.name||'')}</div></div>`).join(''):'<span class="tiny">Aucune intervention à venir.</span>';
    $('dashQuotes').innerHTML=quotes.length?quotes.map(q=>`<div class="item"><b>${s(q.number)} · ${s(q.clientName)}</b><div class="tiny">Relance prévue : ${dateFr(q.followUpDate)}</div><button class="small" onclick="remindQuote('${q.id}')">Relance +7 jours</button></div>`).join(''):'<span class="tiny">Aucun devis à relancer.</span>';
    $('dashUnpaid').innerHTML=unpaid.length?unpaid.map(f=>`<div class="item"><b>${s(f.number)} · ${s(f.clientName)}</b><div class="tiny">Échéance : ${dateFr(f.due)} · Reste : ${money(outstanding(f))}</div><button class="small" onclick="registerPayment('${f.id}')">Enregistrer règlement</button></div>`).join(''):'<span class="tiny">Aucune facture en retard.</span>';
    $('dashReviews').innerHTML=reviews.length?reviews.map(a=>`<div class="item"><b>${s(a.clientName||clientFor(a.clientId)?.name||'Client')}</b><div class="tiny">Avis à préparer depuis le ${dateFr(a.reviewDue)}</div><button class="small" onclick="openReviewSMS('${a.id}')">Préparer SMS</button></div>`).join(''):'<span class="tiny">Aucun avis à préparer.</span>';
  }

  function renderPlus() {
    // Clients avec nature juridique et dossiers.
    if($('clientsList'))$('clientsList').innerHTML=db.clients.length?db.clients.map(c=>`<div class="item"><div class="between"><b>${s(c.name)}</b><span class="badge">${s(c.type||'Particulier')}</span></div><div class="tiny">${s(c.phone)} · ${s(c.email)}<br>${s(c.address)}${c.siren?'<br>SIREN : '+s(c.siren):''}</div><div class="actions"><button class="small" onclick="editClient('${c.id}')">Modifier</button></div></div>`).join(''):'<div class="empty">Aucun client enregistré.</div>';

    if($('dossiersList'))$('dossiersList').innerHTML=db.dossiers.length?db.dossiers.map(d=>`<div class="item"><div class="between"><b>${s(d.title)}</b><span class="badge">${s(d.status)}</span></div><div class="tiny">${s(d.clientName||clientFor(d.clientId)?.name||'Client non associé')} · ${s(d.serviceType)}<br>${s(d.address)}<br>${s(d.surface)} m² · ${s(d.volume)} m³ de déchets · ${s(d.level)}<br>Équipe : ${s(d.workers||1)} · Durée : ${s(d.durationHours)} h · Déplacement : ${s(d.travelKm)} km<br>Déchèterie : ${money(d.disposalCost)} · Consommables : ${money(d.consumablesCost)} · Matériel : ${money(d.equipmentCost)}<br>${s(d.risk)}</div><div class="actions"><button class="small" onclick="editDossier('${d.id}')">Modifier</button><button class="small" onclick="newAppointment()">Planifier une intervention</button></div></div>`).join(''):'<div class="empty">Aucun dossier enregistré.</div>';

    // Devis et statut de suivi.
    if($('devisList'))$('devisList').innerHTML=db.devis.length?db.devis.map(q=>`<div class="item"><div class="between"><b>${s(q.number)} · ${s(q.clientName)}</b><b>${money(q.amount)}</b></div><div class="tiny">${s(q.status)} · Émis : ${dateFr(q.dateIssue)} · Validité : ${dateFr(q.validity)}<br>${s(q.description)}<br>Échéancier : ${s(q.schedule||'À définir')} % · Relance : ${dateFr(q.followUpDate)}</div><div class="actions"><button class="small" onclick="editQuote('${q.id}')">Modifier</button><button class="small" onclick="printDoc('devis','${q.id}')">PDF devis</button><button class="small" onclick="setQuoteStatus('${q.id}','Envoyé')">Marquer envoyé</button><button class="small" onclick="setQuoteStatus('${q.id}','Accepté')">Accepter</button><button class="small" onclick="remindQuote('${q.id}')">Relancer</button><button class="small" onclick="invoiceFromQuote('${q.id}')">Prochaine facture d’étape</button></div></div>`).join(''):'<div class="empty">Aucun devis enregistré.</div>';

    // Factures : solde réel tenant compte des règlements partiels et avoirs.
    db.factures.forEach(refreshInvoiceStatus);
    if($('facturesList'))$('facturesList').innerHTML=(db.factures.length||db.avoirs.length)?[
      ...db.factures.map(inv=>`<div class="item"><div class="between"><b>${s(inv.number)} · ${s(inv.clientName)}</b><b>${money(inv.amountTTC??inv.amount)}</b></div><div class="tiny">HT : ${money(inv.amountHT??inv.amount)} · TVA : ${money(inv.vatAmount||0)} · TTC : ${money(inv.amountTTC??inv.amount)}<br>${s(inv.kind||'Facture')} · ${s(inv.status)} · Émise : ${dateFr(inv.dateIssue||inv.created?.slice(0,10))} · Échéance : ${dateFr(inv.due)}<br>${s(inv.description)}<br>Réglé : ${money(paymentSum(inv))} · Avoirs : ${money(creditSum(inv))} · <b>Reste : ${money(outstanding(inv))}</b></div><div class="actions"><button class="small" onclick="registerPayment('${inv.id}')">Ajouter règlement</button><button class="small" onclick="printDoc('factures','${inv.id}')">PDF facture</button><button class="small" onclick="createCreditNote('${inv.id}')">Créer un avoir</button></div></div>`),
      ...db.avoirs.map(a=>`<div class="item"><div class="between"><b>${s(a.number)} · AVOIR</b><b>${money(a.amount)}</b></div><div class="tiny">Client : ${s(a.clientName)} · Émis : ${dateFr(a.dateIssue)}<br>${s(a.description)}<br>Facture d’origine : ${s(db.factures.find(f=>f.id===a.invoiceId)?.number||'non trouvée')}</div><div class="actions"><button class="small" onclick="printDoc('avoirs','${a.id}')">PDF avoir</button></div></div>`)
    ].join(''):'<div class="empty">Aucune facture enregistrée.</div>';

    // Agenda / rappels / avis.
    const appointments=[...db.appointments].sort((a,b)=>`${a.date||''} ${a.time||''}`.localeCompare(`${b.date||''} ${b.time||''}`));
    const upcoming=appointments.filter(a=>!['Terminée','Annulée'].includes(a.status));
    const reviewDue=appointments.filter(a=>a.reviewAllowed==='Oui'&&a.reviewDue&&!a.reviewPreparedAt&&a.reviewDue<=DATE_NOW());
    $('agendaMetrics').innerHTML=[['Interventions à venir',upcoming.length],['Terminées',appointments.filter(a=>a.status==='Terminée').length],['Avis à préparer',reviewDue.length],['Devis à relancer',db.devis.filter(q=>q.followUpDate&&q.followUpDate<=DATE_NOW()&&!['Accepté','Refusé'].includes(q.status)).length]].map(([label,val])=>`<div class="metricMini"><span class="tiny">${label}</span><strong>${val}</strong></div>`).join('');
    $('appointmentsList').innerHTML=appointments.length?appointments.map(a=>`<div class="item"><div class="between"><b>${s(a.title)}</b><span class="badge">${s(a.status)}</span></div><div class="tiny">${dateFr(a.date)}${a.time?' à '+s(a.time):''} · ${s(a.duration)} h<br>${s(a.clientName||clientFor(a.clientId)?.name||'Sans client')} · ${s(a.service)}<br>${s(a.address)}<br>${s(a.notes)}</div><div class="actions"><button class="small" onclick="editAppointment('${a.id}')">Modifier</button><button class="small" onclick="setAppointmentStatus('${a.id}','Confirmée')">Confirmer</button><button class="small" onclick="setAppointmentStatus('${a.id}','En cours')">Démarrer</button><button class="small" onclick="setAppointmentStatus('${a.id}','Terminée')">Terminer</button></div></div>`).join(''):'<div class="empty">Aucune intervention planifiée.</div>';
    $('reviewsDueList').innerHTML=reviewDue.length?reviewDue.map(a=>`<div class="item"><div class="between"><b>${s(a.clientName||clientFor(a.clientId)?.name||'Client')}</b><span class="badge">Avis à préparer</span></div><div class="tiny">Intervention : ${s(a.title)} · Date : ${dateFr(a.completedDate)} · Numéro : ${s(a.phone||clientFor(a.clientId)?.phone||'non renseigné')}</div><div class="actions"><button class="small" onclick="openReviewSMS('${a.id}')">Préparer le SMS</button><button class="small" onclick="editAppointment('${a.id}')">Modifier</button></div></div>`).join(''):'<div class="empty">Aucun avis en attente. Les demandes restent manuelles et désactivées par défaut.</div>';

    $('mFactures').textContent=money(db.factures.reduce((sum,inv)=>sum+outstanding(inv),0));
    $('mDevis').textContent=db.devis.filter(q=>!['Accepté','Refusé'].includes(q.status)).length;
    renderProspects();
    renderDashboardAlerts();
    if(document.getElementById('prospection')&&!document.getElementById('prospection').classList.contains('hidden'))ensureMap();
  }
  window.render = function() { if(typeof BASE_RENDER==='function')BASE_RENDER(); renderPlus(); };

  // Au passage sur l'onglet prospection, charger la carte ; les données existantes ne sont pas remises à zéro.
  const originalShowTab=window.showTab;
  window.showTab=function(t){originalShowTab(t);if(t==='prospection')ensureMap();if(t==='backup')fillSettingsForm();};

  // Etat initial et indicateurs.
  save();
  render();
})();
