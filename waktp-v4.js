/* WAKTP Gestion — couche d'améliorations V4. Conserve le schéma local waktp_manager_v1. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const safeV4 = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const moneyV4 = n => Number(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  const dateV4 = v => v ? new Date(`${v}T00:00:00`).toLocaleDateString('fr-FR') : '—';
  const idV4 = () => `v4-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
  const routeSelection = [];
  let routeLayer = null;
  const categoryName = p => p.category==='police'?'Commissariat':p.category==='gendarmerie'?'Gendarmerie':'Pompes funèbres';

  // Navigation mobile simplifiée : un seul menu déroulant, Sauvegarde en dernière position.
  const tabs = $('tabs');
  const menuItems = [
    ['dashboard','Accueil'],['clients','Clients'],['dossiers','Chantiers'],['devis','Devis'],
    ['factures','Factures'],['calcul','Calculateur'],['agenda','Agenda'],['prospection','Prospection'],['backup','Sauvegarde & paramètres']
  ];
  if (tabs) {
    tabs.innerHTML = `<div class="v4-menu-wrap"><label for="v4MainMenu">Menu WAKTP</label><select id="v4MainMenu" aria-label="Navigation principale">${menuItems.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></div>`;
    tabs.classList.add('v4-menu');
    $('v4MainMenu').addEventListener('change',e=>window.showTab(e.target.value));
  }
  const oldShowTab = window.showTab;
  window.showTab = function(tab) {
    oldShowTab(tab);
    if ($('v4MainMenu')) $('v4MainMenu').value = tab;
    if (tab==='prospection') setTimeout(()=>{ const map=window.waktpProspectMap?.(); if(map)map.invalidateSize(); },180);
  };

  // Suppression explicite de tous les éléments, y compris les documents de test.
  // Les références liées sont détachées afin de ne pas détruire les autres historiques.
  window.deleteItem = function(type,id) {
    const collection = db[type];
    if (!Array.isArray(collection)) return;
    const item = collection.find(x=>x.id===id);
    if (!item) return;
    const label = item.number || item.name || item.title || 'cet élément';
    if (!confirm(`Supprimer définitivement « ${label} » ? Cette action est irréversible.`)) return;
    if (type==='factures') {
      const linked = (db.avoirs||[]).filter(a=>a.invoiceId===id);
      if (linked.length && !confirm(`${linked.length} avoir(s) lié(s) seront également supprimés. Continuer ?`)) return;
      db.avoirs = (db.avoirs||[]).filter(a=>a.invoiceId!==id);
    }
    if (type==='devis') db.factures.forEach(f=>{if(f.quoteId===id)f.quoteId='';});
    if (type==='clients') {
      db.dossiers.forEach(x=>{if(x.clientId===id)x.clientId='';});
      db.devis.forEach(x=>{if(x.clientId===id)x.clientId='';});
      db.factures.forEach(x=>{if(x.clientId===id)x.clientId='';});
      db.appointments.forEach(x=>{if(x.clientId===id)x.clientId='';});
    }
    if (['devis','factures','avoirs'].includes(type) && item.number) {
      db.settings.deletedDocumentNumbers = [...new Set([...(db.settings.deletedDocumentNumbers||[]),item.number])];
    }
    db[type] = collection.filter(x=>x.id!==id);
    save(); render();
  };
  window.deleteProspect = id => {
    const p=db.prospects.find(x=>x.id===id); if(!p)return;
    if(!confirm(`Supprimer définitivement ${p.name} de la prospection ?`))return;
    db.prospects=db.prospects.filter(x=>x.id!==id); routeSelection.splice(0,routeSelection.length,...routeSelection.filter(x=>x!==id));
    save();render();
  };
  window.deleteAppointment = id => {
    const a=db.appointments.find(x=>x.id===id);if(!a)return;
    if(!confirm(`Supprimer l’intervention « ${a.title||'sans titre'} » ?`))return;
    db.appointments=db.appointments.filter(x=>x.id!==id);save();render();
  };
  window.deleteCreditNote = id => {
    const a=db.avoirs.find(x=>x.id===id);if(!a)return;
    if(!confirm(`Supprimer l’avoir ${a.number||''} ? Vérifie qu’il ne s’agit pas d’un avoir comptabilisé.`))return;
    db.settings.deletedDocumentNumbers=[...(db.settings.deletedDocumentNumbers||[]),...(a.number?[a.number]:[])];
    db.avoirs=db.avoirs.filter(x=>x.id!==id);save();render();
  };

  // Suggestions d'adresses officielles : Base Adresse Nationale (BAN), sélection explicite.
  const attached = new WeakSet();
  async function fetchAddressSuggestions(input,list) {
    const q=input.value.trim(); if(q.length<4)return;
    try {
      const r=await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=6`,{headers:{'Accept':'application/json'}});
      if(!r.ok)return;
      const data=await r.json();
      list.innerHTML='';
      (data.features||[]).forEach(f=>{
        const opt=document.createElement('option'); opt.value=f.properties.label; opt.dataset.lat=f.geometry.coordinates[1]; opt.dataset.lon=f.geometry.coordinates[0]; list.appendChild(opt);
      });
    } catch(e) { /* saisie manuelle toujours possible */ }
  }
  function attachAddress(input) {
    if(attached.has(input))return; attached.add(input);
    const id=`v4-address-${Math.random().toString(36).slice(2)}`;
    const list=document.createElement('datalist');list.id=id;document.body.appendChild(list);input.setAttribute('list',id);input.setAttribute('autocomplete','street-address');
    let timer;
    input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>fetchAddressSuggestions(input,list),350);});
    input.addEventListener('change',()=>{
      const match=[...list.options].find(o=>o.value===input.value);
      if(match){input.dataset.lat=match.dataset.lat||'';input.dataset.lon=match.dataset.lon||'';}
    });
    const btn=document.createElement('button');btn.type='button';btn.className='small v4-route-address';btn.textContent='Itinéraire';
    btn.addEventListener('click',()=>openAddressRoute(input.value));
    const wrap=document.createElement('div');wrap.className='v4-address-row';input.parentNode.insertBefore(wrap,input);wrap.append(input,btn);
  }
  function openAddressRoute(address) {
    const q=String(address||'').trim();if(!q){alert('Renseigne une adresse avant de demander un itinéraire.');return;}
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&travelmode=driving`,'_blank','noopener');
  }
  const observer=new MutationObserver(()=>{
    document.querySelectorAll('input[name="address"],input[name="clientAddress"],input[name="jobAddress"]').forEach(attachAddress);
  });
  observer.observe(document.body,{childList:true,subtree:true});
  document.querySelectorAll('input[name="address"],input[name="clientAddress"],input[name="jobAddress"]').forEach(attachAddress);
  window.openAddressRoute=openAddressRoute;

  // Boutons de suppression sur tous les objets des listes V3.
  const oldRender=window.render;
  window.render=function(){
    oldRender();
    const addDelete=(selector,fnName,collection)=>{
      document.querySelectorAll(selector).forEach(card=>{
        if(card.querySelector(`[data-v4-delete="${collection}"]`))return;
        const buttons=card.querySelector('.actions');if(!buttons)return;
        const idMatch=[...buttons.querySelectorAll('[onclick]')].map(b=>b.getAttribute('onclick')||'').join(' ').match(/'([a-z0-9]+)'/i);
        if(!idMatch)return;
        const id=idMatch[1];
        const b=document.createElement('button');b.type='button';b.className='small danger';b.textContent='Supprimer';b.dataset.v4Delete=collection;b.addEventListener('click',()=>fnName==='deleteItem'?window.deleteItem(collection,id):window[fnName](id));buttons.appendChild(b);
      });
    };
    addDelete('#clientsList .item','deleteItem','clients');
    addDelete('#dossiersList .item','deleteItem','dossiers');
    addDelete('#devisList .item','deleteItem','devis');
    addDelete('#facturesList .item','deleteItem','factures');
    document.querySelectorAll('#appointmentsList .item').forEach(card=>{
      if(card.querySelector('[data-v4-delete="appointment"]'))return;
      const b=document.createElement('button');b.type='button';b.className='small danger';b.textContent='Supprimer';b.dataset.v4Delete='appointment';
      const onclick=card.querySelector('[onclick*="editAppointment"]')?.getAttribute('onclick')||'';const id=onclick.match(/'([^']+)'/)?.[1];if(id)b.addEventListener('click',()=>deleteAppointment(id));card.querySelector('.actions')?.appendChild(b);
    });
    document.querySelectorAll('#prospectsList .item').forEach(card=>{
      if(card.querySelector('[data-v4-delete="prospect"]'))return;
      const onclick=card.querySelector('[onclick*="editProspect"]')?.getAttribute('onclick')||'';const id=onclick.match(/'([^']+)'/)?.[1];if(!id)return;
      const b=document.createElement('button');b.type='button';b.className='small danger';b.textContent='Supprimer';b.dataset.v4Delete='prospect';b.addEventListener('click',()=>deleteProspect(id));card.querySelector('.actions')?.appendChild(b);
      const route=document.createElement('button');route.type='button';route.className='small';route.textContent=routeSelection.includes(id)?'Retirer du trajet':'Ajouter au trajet';route.addEventListener('click',()=>toggleRouteStop(id));card.querySelector('.actions')?.appendChild(route);
    });
    document.querySelectorAll('#facturesList .item').forEach(card=>{
      const onclick=card.querySelector('[onclick*="printDoc(\'avoirs\'"]')?.getAttribute('onclick');
      if(onclick&&!card.querySelector('[data-v4-delete="avoir"]')){const id=onclick.match(/'avoirs','([^']+)'/)?.[1];if(id){const b=document.createElement('button');b.type='button';b.className='small danger';b.textContent='Supprimer';b.dataset.v4Delete='avoir';b.onclick=()=>deleteCreditNote(id);card.querySelector('.actions')?.appendChild(b);}}
    });
  };

  // Itinéraire multi-étapes directement sur la carte de prospection.
  function ensureRouteControls(){
    const map=$('prospectMap');if(!map||$('v4RouteControls'))return;
    const box=document.createElement('div');box.id='v4RouteControls';box.className='v4-route-controls';
    box.innerHTML='<div><b>Préparer un circuit de démarchage</b><div class="tiny">Sélectionne les agences dans la liste ou depuis leurs marqueurs, dans l’ordre de visite.</div></div><div class="v4-route-actions"><span id="v4RouteCount">0 étape</span><button type="button" class="small" id="v4DrawRoute">Tracer sur la carte</button><button type="button" class="small" id="v4OpenRoute">Ouvrir dans Google Maps</button><button type="button" class="small danger" id="v4ClearRoute">Effacer</button></div><div id="v4RouteStatus" class="tiny"></div>';
    map.parentNode.insertBefore(box,map.nextSibling);
    $('v4DrawRoute').onclick=drawRouteOnMap;$('v4OpenRoute').onclick=openSelectedRoute;$('v4ClearRoute').onclick=clearRoute;
  }
  function toggleRouteStop(id){
    const i=routeSelection.indexOf(id);if(i>=0)routeSelection.splice(i,1);else routeSelection.push(id);
    updateRouteCount();if(window.renderProspects)window.renderProspects();
  }
  function updateRouteCount(){
    if($('v4RouteCount'))$('v4RouteCount').textContent=`${routeSelection.length} étape${routeSelection.length>1?'s':''}`;
    if($('v4RouteStatus'))$('v4RouteStatus').textContent=routeSelection.map((id,i)=>`${i+1}. ${db.prospects.find(p=>p.id===id)?.name||''}`).join(' → ');
  }
  function selectedPoints(){return routeSelection.map(id=>db.prospects.find(p=>p.id===id)).filter(p=>p&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon)));}
  async function drawRouteOnMap(){
    const points=selectedPoints();if(points.length<2){alert('Sélectionne au moins deux agences déjà positionnées sur la carte.');return;}
    const map=window.waktpProspectMap?.();if(!map||!window.L){alert('La carte n’est pas encore chargée.');return;}
    $('v4RouteStatus').textContent='Calcul du trajet…';
    try{
      const coords=points.map(p=>`${Number(p.lon)},${Number(p.lat)}`).join(';');
      const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`);
      if(!r.ok)throw new Error('route');const data=await r.json();if(data.code!=='Ok'||!data.routes?.length)throw new Error('route');
      if(routeLayer)map.removeLayer(routeLayer);
      routeLayer=L.geoJSON(data.routes[0].geometry,{style:{color:'#e4b85d',weight:5,opacity:.9}}).addTo(map);
      map.fitBounds(routeLayer.getBounds().pad(.12));
      const km=(data.routes[0].distance/1000).toFixed(1).replace('.',',');const min=Math.round(data.routes[0].duration/60);
      $('v4RouteStatus').textContent=`Circuit calculé : ${km} km · environ ${min} min de conduite (estimation routière).`;
    }catch(e){$('v4RouteStatus').textContent='Le calcul du tracé est indisponible. Tu peux ouvrir les étapes dans Google Maps.';}
  }
  function openSelectedRoute(){
    const pts=routeSelection.map(id=>db.prospects.find(p=>p.id===id)).filter(Boolean);if(pts.length<2){alert('Sélectionne au moins deux agences.');return;}
    const origin=pts[0].address;const dest=pts[pts.length-1].address;const waypoints=pts.slice(1,-1).map(p=>p.address).join('|');
    const url=`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}${waypoints?'&waypoints='+encodeURIComponent(waypoints):''}&travelmode=driving`;
    window.open(url,'_blank','noopener');
  }
  function clearRoute(){routeSelection.length=0;if(routeLayer){const map=window.waktpProspectMap?.();if(map)map.removeLayer(routeLayer);routeLayer=null;}updateRouteCount();if(window.renderProspects)window.renderProspects();}
  window.addProspectToRoute=toggleRouteStop;
  const oldRenderProspects=window.renderProspects;
  window.renderProspects=function(){
    oldRenderProspects();ensureRouteControls();updateRouteCount();
    document.querySelectorAll('#prospectsList .item').forEach(card=>{
      const onclick=card.querySelector('[onclick*="editProspect"]')?.getAttribute('onclick')||'';const id=onclick.match(/'([^']+)'/)?.[1];if(!id)return;
      const b=[...card.querySelectorAll('button')].find(x=>x.textContent.includes('Ajouter au trajet')||x.textContent.includes('Retirer du trajet'));
      if(b)b.textContent=routeSelection.includes(id)?'Retirer du trajet':'Ajouter au trajet';
    });
  };

  // Adresses de chantier dans le devis ; date et lieu sont imprimés sur le document.
  const originalQuoteEditor = window.newDevis;
  // La fonction V3 garde ses calculs détaillés ; on ajoute le lieu au formulaire après sa création.
  const quoteObserver=new MutationObserver(()=>{
    const form=$('qeForm');if(!form||form.querySelector('[name="jobAddress"]'))return;
    const clientAddress=form.querySelector('[name="clientAddress"]');if(!clientAddress)return;
    const row=clientAddress.closest('.two');if(!row)return;
    const block=document.createElement('div');block.className='two';block.innerHTML='<div><label>Lieu d’exécution / adresse du chantier</label><input name="jobAddress" autocomplete="street-address" placeholder="Adresse où sera réalisée la prestation"></div><div><label>Date prévue de la prestation</label><input name="serviceDate" type="date"></div>';
    row.insertAdjacentElement('afterend',block);
  });
  quoteObserver.observe(document.body,{childList:true,subtree:true});


  // Complément du répertoire funéraire du Finistère (source Sirene publiée par Repère Funéraire).
  // Les fiches sont importées sans écraser les statuts, notes ou coordonnées déjà saisis.
  const v4FuneralDirectory = [
    ['Andre Champerbault','12 Quai Jean Jaurès, 29770 Audierne'],['Pompes Funèbres du Cap','94 Rue du 14 Juillet, 29770 Audierne'],
    ['Marbrerie funéraire Le Ny','22 Rue de Quimperlé, 29380 Bannalec'],['Pompes Funèbres Le Floc’h','10 Rue de Quimperlé, 29380 Bannalec'],
    ['Régie municipale des pompes funèbres','Bourg, 29190 Brasparts'],['Régie municipale des pompes funèbres','Bourg, 29690 Brennilis'],
    ['Jo Le Boedec','2 Grand’Place, 29510 Briec'],['Jo Le Boedec','2 Rue de Gurvale, 29510 Briec'],['Pompes Funèbres Briec','Rue Général de Gaulle, 29510 Briec'],['Pompes Funèbres Conan','35 Rue de Verdun, 29510 Briec'],
    ['Funecap Ouest','Zone artisanale de Keraudren, 29570 Camaret-sur-Mer'],['Bretagne Funéraire','25 Rue Albert Louppe, 29660 Carantec'],['Marbrerie Kerguiduff','25 Rue Albert Louppe, 29660 Carantec'],
    ['Établissements Garandel-Chauvel','16 Rue Ernest Renan, 29270 Carhaix-Plouguer'],['Jo Le Boedec','14 Rue du Docteur Menguy, 29270 Carhaix-Plouguer'],['Mael Ambulance Pompes Funèbres Bournot Le Guillou','ZA du Poher, 29270 Carhaix-Plouguer'],['Pôle Funéraire Public de Centre Bretagne','Route de Brest, 29270 Carhaix-Plouguer'],['Services Funéraires Mollet','13 Rue de Brest, 29270 Carhaix-Plouguer'],
    ['Service Pompes Funèbres','Place Saint-Hubert, 29150 Cast'],['Service Pompes Funèbres','15 Quai Jean Moulin, 29150 Châteaulin'],['Services Funéraires Jolec','Pennaros, 29150 Châteaulin'],['Jo Le Boedec','ZI de Croas Leneven, 29520 Châteauneuf-du-Faou'],
    ['Établissements Gouriou','1 Place de la Gare, 29233 Cléder'],['Pompes Funèbres Lucas','9 Rue de Trégourez, 29370 Coray'],['Presqu’île Funéraire – Marbrerie Hily','21 bis Rue Graveran, 29160 Crozon'],
    ['Régie municipale des pompes funèbres','1 Route de Ty Fléhan, 29510 Edern'],['Pompes Funèbres','4 Brizeux, 29370 Elliant'],['Pierres Tombales SARL','Rue Ampère, 29500 Ergué-Gabéric'],['Pompes Funèbres Marbrerie Prigent','17 Place des Fusillés, 29850 Gouesnou'],
    ['Le Choix Funéraire','18 Rue Charles de Gaulle, 29820 Guilers'],['Le Soin du Repos','4 Rue Saint-Pol Roux, 29820 Guilers'],['OGF Services Funéraires','5 bis Rue de la Gare, 29730 Guilvinec'],['Pompes Funèbres et Marbrerie Michel Corbel','5 Rue de la Gare, 29730 Guilvinec'],
    ['Centre Funéraire de Lanveur','1 Lanveur, 29890 Kerlouan'],['Bretagne Funéraire','35 Rue du Maréchal Joffre, 29400 Landivisiau'],['Établissements Gouriou','Zone d’activité du Vern, 29400 Landivisiau'],['Pôle Funéraire Bretagne Ouest – Maison Dabrigeon','13 Rue Georges Clemenceau, 29400 Landivisiau'],['Pompes Funèbres Calarnou','29 Rue d’Arvor, 29400 Landivisiau'],
    ['Pompes Funèbres','1 Place Saint-Guénolé, 29510 Landrévarzec'],['Espace Funéraire du Trégor – Cavan','ZA de Coat ar Parc, 29620 Lanmeur'],['Pôle Funéraire Bretagne Ouest','5 Rue aux Quatre Vents, 29620 Lanmeur'],['Régie municipale des pompes funèbres','11 Rue René Caro, 29190 Lannédern'],['Pompes Funèbres Marbrerie Laot','Saint-Alphonse, 29870 Lannilis'],['Pompes Funèbres Marbrerie Prigent','29870 Lannilis'],
    ['Régie municipale des pompes funèbres','25 Place de l’Église, 29190 Lennon'],['Service Pompes Funèbres','Place de la Mairie, 29180 Locronan'],['Le Souvenir Français','1 Résidence de Glévian, 29750 Loctudy'],['Pompes Funèbres','Place de la Mairie, 29530 Loqueffret'],['Régie municipale des pompes funèbres','8 Place de la Mairie, 29190 Lothey'],['Pompes Funèbres','Le Bourg, 29790 Mahalon'],
    ['Pompes Funèbres Roc an Eol','3 Rue de l’Église, 29140 Melgven'],['Pompes Funèbres Pierregui','21 Rue Louise Michel, 29300 Mellac'],['Cremalys','140 Rue de la Tuilerie, 29290 Milizac-Guipronvel'],['Entre Cime et Terres','85 Rue du Général de Gaulle, 29290 Milizac-Guipronvel'],['Pompes Funèbres Guyomar','6 Place du Vieux Marché, 29350 Moëlan-sur-Mer'],['Pompes Funèbres Pierregui','22 Route des Bois, 29350 Moëlan-sur-Mer'],
    ['SARL Daniel Y','318 Rue des Primevères, 29760 Penmarc’h'],['Pompes Funèbres Marbrerie Prigent','15 Rue du Maréchal Leclerc, 29860 Plabennec'],['Service Funéraire Public – PFCA','8 Rue Pierre Jestin, 29860 Plabennec'],['Chambres Funéraires du Littoral Fou','ZAC de Penhoat Salaün, 29170 Pleuven'],['Jo Le Boedec','Route du Moulin du Chantre, 29190 Pleyben'],['La Fée des Sépultures','64 Rue Longue, 29190 Pleyben'],
    ['Service Pompes Funèbres','Place de la Mairie, 29550 Ploéven'],['Chambre Funéraire du Haut Pays Bigouden','Zone de Kerandoaré 1, 29710 Plogastel-Saint-Germain'],['Service Funéraire','Rue de la Mairie, 29180 Plogonnec'],['Pompes Funèbres C. Le Comte','6 Leur Sant Merynn, 29700 Plomelin'],['Pompes Funèbres','1 Place de la Mairie, 29120 Plomeur'],['SARL Daniel Y','Pendreff, 29120 Plomeur'],['Services Funéraires Jolec','3 Rue du Porzay, 29550 Plomodiern'],
    ['Le Berre et Fils','1 Rue Guy Moquet, 29720 Plonéour-Lanvern'],['OGF Services Funéraires','ZA de Kerganet, 29720 Plonéour-Lanvern'],['Pompes Funèbres Failler','ZA de Kerlavar, 29720 Plonéour-Lanvern'],['Pompes Funèbres Failler','16 Rue de Croas ar Bleon, 29720 Plonéour-Lanvern'],['Services Funéraires Jolec','ZA de Carn ar Hoat, 29550 Plonévez-Porzay'],['Service Funéraire Public – PFCA','180 Languis, 29810 Plouarzel'],['Pompes Funèbres Marbrerie Laot','1 Chemin du Ménez, 29830 Ploudalmézeau'],['Établissements Gouriou','Rue de Strasbourg, 29430 Plouescat'],['Pompes Funèbres Marbrerie Prigent','6 Rue de Lannilis, 29880 Plouguerneau'],
    ['Le Berre et Fils','8 Rue Pierre Brossolette, 29780 Plouhinec'],['Pompes Funèbres','Rue du Général de Gaulle, 29780 Plouhinec'],['Bretagne Funéraire','23 Rue Rideller, 29610 Plouigneau'],['Pompes Funèbres Calarnou','ZA de Kerscao, 29430 Plounévez-Lochrist'],['Bretagne Funéraire','Rue du Docteur Kergaradec, 29600 Plourin-lès-Morlaix'],['Terre & Demeure','6 Rue du Velery, 29600 Plourin-lès-Morlaix'],['Pompes Funèbres de l’Odet','Place Penker, 29700 Pluguffan'],
    ['Ambulances Névéziennes et Ambulances du Pays de l’Aven','Cleu Nizon, 29930 Pont-Aven'],['Marie Laure Jaouen','7 Route de Kervic, 29590 Pont-de-Buis-lès-Quimerch'],['Pompes Funèbres et Marbrerie Michel Corbel','Rue Quillivic, 29120 Pont-l’Abbé'],['Pompes Funèbres et Marbrerie Michel Corbel','31 Rue Jean Lautredou, 29120 Pont-l’Abbé'],['Pompes Funèbres Failler','Kerouant Vihan, 29120 Pont-l’Abbé'],['Service Pompes Funèbres','Place du Général de Gaulle, 29150 Port-Launay'],['Service Funéraire','Rue Ar Steir, 29100 Pouldergat'],['Pompes Funèbres','Place Bel Air, 29100 Poullan-sur-Mer'],
    ['BRF Bretagne Remplacement Funéraire','Lieu-dit Kernec, 29310 Querrien'],['Conan Cloarec','Rue du Stade, 29310 Querrien'],['Costiou Sellin','Zone de Kermorvan, 29340 Riec-sur-Bélon'],['Pompes Funèbres Le Floc’h','Rue Roger Salengro, 29140 Rosporden'],['Pompes Funèbres Mariel Marbrerie Le Saux','27 Rue de Coray, 29140 Rosporden'],['SARL Tressard-Belinger','7 Place du Général de Gaulle, 29140 Rosporden'],
    ['Service des Pompes Funèbres','Place François Mitterrand, 29150 Saint-Coulitz'],['Pompes Funèbres','Place de la Mairie, 29170 Saint-Évarzec'],['Pompes Funèbres P et S Tanguy','3 Impasse Hippolyte Bayard, 29600 Saint-Martin-des-Champs'],['Service Pompes Funèbres','Place de la Barrière de Brest, 29600 Saint-Martin-des-Champs'],['Établissements Gouriou','Impasse Keraudel, 29250 Saint-Pol-de-Léon'],['Pôle Funéraire Bretagne Ouest – Maison Dabrigeon','Rue Joseph Kersebet, 29250 Saint-Pol-de-Léon'],['Pompes Funèbres Calarnou','2 Rue de Morlaix, 29250 Saint-Pol-de-Léon'],['Pompes Funèbres Calarnou','Kervent, 29250 Saint-Pol-de-Léon'],
    ['Art & Gravure','6 Rue La Pérouse, 29290 Saint-Renan'],['Pompes Funèbres Marbrerie Laot','Rue Coat an Ed, 29290 Saint-Renan'],['Provost Pompes Funèbres et Marbrerie','3 Rue du Général de Gaulle, 29290 Saint-Renan'],['Provost Pompes Funèbres et Marbrerie','8 Allée du Chemin de Fer, 29290 Saint-Renan'],['Service Pompes Funèbres','Place de Guillaumes, 29590 Saint-Ségal'],['Arrée Funéraire','1 ter Avenue de Ker Izel, 29410 Saint-Thégonnec Loc-Eguiner'],['Pôle Funéraire Bretagne Ouest','ZA de Mes Mènes, 29410 Saint-Thégonnec Loc-Eguiner'],['Pompes Funèbres Lucas','43 Rue Louis Pasteur, 29390 Scaër'],['Établissements Gouriou','ZA de Bel Air, 29670 Taulé'],['Marbrerie Kerguiduff','Bel Air, 29670 Taulé'],['Salons Funéraires de Telgruc-sur-Mer','Pencran, 29560 Telgruc-sur-Mer'],['Pompes Funèbres Calarnou','Lieu-dit Kernilis, 29440 Tréflaouénan'],['Pompes Funèbres et Marbrerie Le Squere','9 Rue de Pont-Aven, 29910 Trégunc'],['Pompes Funèbres Mariel','Kermarc’h, 29910 Trégunc'],['Pompes Funèbres Roc an Eol','33 Rue de Concarneau, 29910 Trégunc']
  ];
  const v4CityDirectory = [
    ['Anaon','20 Rue Ernest Renan, 29200 Brest'],['Établissements Pompes Funèbres de l’Ouest','245 Rue Général Paulet, 29200 Brest'],['François Cadiou','53 Rue Armor, 29200 Brest'],['PFG – Services Funéraires','210 Rue Francis Thomas, 29200 Brest'],['Pompes Funèbres Bretonnes','16 Rue de Quimper, 29200 Brest'],['Pompes Funèbres de Mescoden','143 Rue de Verdun, 29200 Brest'],['Pompes Funèbres Métropole Brestoise','30 Rue Victor Eusen, 29200 Brest'],['Provost Pompes Funèbres et Marbrerie','265 Rue du Vern, 29200 Brest'],['Roc Eclerc','285 Rue du Vern, 29200 Brest'],['Service Funéraire Public – PFCA','345 Le Vern, 29200 Brest'],
    ['P.F. Mariel Sébastien','66 Rue de Trégunc, 29900 Concarneau'],['Pompes Funèbres','Enclos de Servigny, 29900 Concarneau'],['Pompes Funèbres et Marbrerie Le Squere','62 Rue de Trégunc, 29900 Concarneau'],['Pompes Funèbres Le Squere','Rue Jacques Noël Sané, 29900 Concarneau'],['Pompes Funèbres Mariel','5 Rue Saint-Jacques, 29900 Concarneau'],['SAS Pompes Funèbres Didier Yvonnou','Rue Ferdinand Carré, 29900 Concarneau'],['SAS Pompes Funèbres Didier Yvonnou','91 Avenue de la Gare, 29900 Concarneau'],
    ['Castrec Marbrerie – Pompes Funèbres','26 bis Rue Laënnec, 29100 Douarnenez'],['Christian Lezoualc’h','7 Rue des Quatre Frères Kérivel, 29100 Douarnenez'],['PFG – Services Funéraires','Route de Bréhuel, 29100 Douarnenez'],['Services Funéraires Jolec','ZA de la Sainte-Croix, 29100 Douarnenez'],
    ['AMC Transport Funéraire','25 Résidence Gwez Dero, 29170 Fouesnant'],['Eric Alias','87 Descente du Cap, 29170 Fouesnant'],['L’Espace Funéraire Ker Elo','Maner Kerelleau, 29170 Fouesnant'],['Pompes Funèbres L’Iris','2 Rue de l’Odet, 29170 Fouesnant'],['Pompes Funèbres Marbrerie Christien','44 bis Place de l’Église, 29170 Fouesnant'],['Pompes Funèbres Marbrerie Clément-Guiton','33 Rue de Kerourgue, 29170 Fouesnant'],
    ['Pompes Funèbres Marbrerie Prigent','43 Rue Amiral Troude, 29490 Guipavas'],['Pompes Funèbres Marbrerie Prigent','55 Rue Andrée Chedid, 29490 Guipavas'],
    ['Bodiger','50 Rue de la Tour d’Auvergne, 29800 Landerneau'],['Marbrerie Prigent – Roc Eclerc','8 Allée de l’Hermitage, 29800 Landerneau'],['Pompes Funèbres de Mescoden','35 Rue Hervé de Guébriant, 29800 Landerneau'],['Pompes Funèbres Marbrerie Prigent','15 Boulevard de la Gare, 29800 Landerneau'],['Service Funéraire','2 Rue de la Tour d’Auvergne, 29800 Landerneau'],['Service Funéraire Public – PFCA','27 Rue Saint-Ernel, 29800 Landerneau'],
    ['Fleurs de Mémoire','14 Rue Courbet, 29480 Le Relecq-Kerhuon'],['Pompes Funèbres des Communes Associées de la Région Brestoise','Place de la Libération, 29480 Le Relecq-Kerhuon'],['Pompes Funèbres Marbrerie Prigent','7 Rue Commandant Charcot, 29480 Le Relecq-Kerhuon'],
    ['Clean SE','1 Rue de Pors-ar-Bayec, 29600 Morlaix'],['Pompes Funèbres Assistances Poulich','Le Cosquer, 29600 Morlaix'],['Pompes Funèbres P et S Tanguy','40 Rampe Saint-Nicolas, 29600 Morlaix'],['Poulichot','Rue de Kersaint-Gilly, 29600 Morlaix'],
    ['Bodiger','135 Rue Paul-Émile Victor, 29470 Plougastel-Daoulas'],['Bodiger','2 Rue du Château d’Eau, 29470 Plougastel-Daoulas'],['Pompes Funèbres Bodiger','6 Rue du Château d’Eau, 29470 Plougastel-Daoulas'],['Soins Funéraires de l’Iroise','455 Rue Éric Tabarly, 29470 Plougastel-Daoulas'],['Thanaxis','455 Rue Éric Tabarly, 29470 Plougastel-Daoulas'],
    ['Chambre Funéraire du Haut Pays de Quimper','106 Avenue de Ty Bos, 29000 Quimper'],['Donval Pompes Funèbres','1 Rue Saint-Alor, 29000 Quimper'],['Espace Funéraire des Châteaux – Pompes Funèbres C. Le Comte','85 Avenue Pierre Mendès-France, 29000 Quimper'],['Établissements Bernard – Le Comte Espace Funéraire de Kerfeunteun','8 Route de Ty Nay, 29000 Quimper'],['Lost Funéraire','6 Rond-point Philippe Le Bon, 29000 Quimper'],['PFG – Services Funéraires','5 Avenue de Ti Douar, 29000 Quimper'],['PFG – Services Funéraires','7 Rue Toul al Laër, 29000 Quimper'],['Phileas','15 Allée de Meilh Stang Vihan, 29000 Quimper'],['Pompes Funèbres Cécile Elies','134 Avenue de la Libération, 29000 Quimper'],['Pompes Funèbres L’Iris','2 Place Alexandre Masse, 29000 Quimper'],['Pompes Funèbres Le Boedec Keraval','6 Rond-point Philippe Le Bon, 29000 Quimper'],
    ['Forever Clean','7 Rue de l’Hôpital Frémeur, 29300 Quimperlé'],['Jo Le Boedec','34 Place Saint-Michel, 29300 Quimperlé'],['Jo Le Boedec','338 Avenue Arthur Krebs, 29300 Quimperlé'],['OGF Services Funéraires','ZI de la Villeneuve Braouic, 29300 Quimperlé'],['PFG – Services Funéraires','4 Place des Écoles, 29300 Quimperlé'],['SAS Pompes Funèbres Didier Yvonnou','34 Place Saint-Michel, 29300 Quimperlé']
  ];
  const v4Normalize=t=>String(t||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  for(const [name,address] of v4FuneralDirectory){
    const key=v4Normalize(name+' '+address);
    if(!db.prospects.some(p=>v4Normalize(p.name+' '+p.address)===key))db.prospects.push({id:uid(),name,address,phone:'',email:'',status:'Jamais visité',lastVisit:'',nextFollowUp:'',notes:'Fiche issue du répertoire Sirene de Repère Funéraire (millésime septembre 2026). Téléphone, horaires et habilitation à vérifier.',lat:null,lon:null,category:'funeral',created:new Date().toISOString(),source:'Repère Funéraire – Sirene, collecte 24/09/2026'});
  }
  for(const [name,address] of v4CityDirectory){
    const key=v4Normalize(name+' '+address);
    if(!db.prospects.some(p=>v4Normalize(p.name+' '+p.address)===key))db.prospects.push({id:uid(),name,address,phone:'',email:'',status:'Jamais visité',lastVisit:'',nextFollowUp:'',notes:'Fiche issue du répertoire Sirene de Repère Funéraire (millésime septembre 2026). Téléphone, horaires et habilitation à vérifier.',lat:null,lon:null,category:'funeral',created:new Date().toISOString(),source:'Repère Funéraire – Sirene, collecte 24/09/2026'});
  }

  // Catalogue initial : prix de vente indicatifs à personnaliser, pas des coûts garantis.
  const priceDefaults=[
    ['Débarras et évacuation',60],['Tri et conditionnement des déchets',45],['Nettoyage extrême',32],
    ['Nettoyage après décès',45],['Nettoyage Diogène / insalubrité',38],['Désinfection des surfaces',8],
    ['Traitement des odeurs',120],['Désodorisation professionnelle',180],['Nettoyage des sanitaires',95],
    ['Nettoyage cuisine',120],['Nettoyage des sols et murs',9],['Nettoyage mobilier',25],
    ['Évacuation en déchetterie',65],['Fournitures et consommables',45],['Main-d’œuvre supplémentaire',45],['Déplacement',45]
  ];
  const normalized=t=>String(t||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  db.serviceCatalog=db.serviceCatalog||[];
  for(const [label,price] of priceDefaults){
    const item=db.serviceCatalog.find(x=>normalized(x.label)===normalized(label));
    if(item && Number(item.price||0)===0)item.price=price;
  }
  // S'assure que les nouvelles prestations figurent au catalogue sans doublon.
  for(const [label,unit,price] of [
    ['Forfait intervention minimum','forfait',180],['Nettoyage logement vide','m²',12],['Désinfection complémentaire','forfait',95],
    ['Accès difficile / manutention','heure',45],['Conditionnement déchets spécifiques','forfait',90]
  ]) if(!db.serviceCatalog.some(x=>normalized(x.label)===normalized(label)))db.serviceCatalog.push({id:idV4(),label,unit,price});

  // Devis et factures : édition imprimable, lignes détaillées, lieux et mentions légales.
  const oldPrintDoc=window.printDoc;
  window.printDoc=function(type,id){
    const x=(db[type]||[]).find(v=>v.id===id);if(!x)return;
    const isQuote=type==='devis',isCredit=type==='avoirs';const st=db.settings||{};
    const lines=Array.isArray(x.lines)&&x.lines.length?x.lines:(x.description?[{label:x.description,unit:'forfait',quantity:1,unitPrice:Number(x.amount||0),total:Number(x.amount||0)}]:[]);
    const total=Number(x.amountTTC??x.amount??0);const issued=x.dateIssue||x.created?.slice(0,10)||new Date().toISOString().slice(0,10);
    const serviceDate=x.serviceDate||x.date||'';const place=x.jobAddress||x.address||x.clientAddress||'';
    const clientType=x.clientType||'Particulier';const isPro=clientType==='Professionnel';
    const paid=(x.payments||[]).reduce((a,p)=>a+Number(p.amount||0),0);const balance=Math.max(0,total-paid);
    const sign=isCredit?-1:1;
    const lineRows=lines.map(l=>`<tr><td>${safeV4(l.label||'Prestation')}</td><td class="num">${safeV4(l.quantity??1)}</td><td>${safeV4(l.unit||'forfait')}</td><td class="num">${moneyV4(sign*Number(l.unitPrice||0))}</td><td>Non applicable</td><td class="num">${moneyV4(sign*Number(l.total??Number(l.quantity||1)*Number(l.unitPrice||0)))}</td></tr>`).join('');
    const docTitle=isQuote?'DEVIS':isCredit?'AVOIR':(x.kind==='Acompte'?'FACTURE D’ACOMPTE':x.kind==='Solde'?'FACTURE DE SOLDE':'FACTURE');
    const legalPro=isPro?`<p>En cas de retard de paiement, pénalités au taux annuel de ${Number(st.latePenaltyRate||12.4).toLocaleString('fr-FR')} % et indemnité forfaitaire de 40 € pour frais de recouvrement.</p>`:'';
    const html=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${safeV4(x.number||docTitle)}</title><style>
      @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:12px/1.5 Arial,sans-serif;color:#202124;margin:0}header{display:flex;align-items:center;gap:18px;border-bottom:3px solid #222;padding:0 0 15px}.logo{width:82px;height:82px;object-fit:contain}h1{font-size:23px;letter-spacing:2px;margin:0}h2{font-size:19px;margin:24px 0 12px;border-bottom:1px solid #aaa;padding-bottom:7px}.muted{color:#5f6368;font-size:10px}.topline{display:flex;justify-content:space-between;gap:22px;margin:22px 0}.panel{width:50%;border:1px solid #d5d7da;border-radius:5px;padding:12px;min-height:90px}.panel strong{display:block;text-transform:uppercase;font-size:10px;color:#666;margin-bottom:5px;letter-spacing:.7px}.docmeta{background:#f5f6f7;padding:12px;border-radius:5px;min-width:220px}table{width:100%;border-collapse:collapse;margin:12px 0 20px}th{background:#27292d;color:white;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.4px}td,th{padding:9px 8px;border:1px solid #d7d9dc;vertical-align:top}.num{text-align:right;white-space:nowrap}.totalbox{margin:18px 0 10px auto;width:270px;border-top:2px solid #222;padding-top:8px}.totalrow{display:flex;justify-content:space-between;padding:3px 0}.grand{font-size:18px;font-weight:bold;border-top:1px solid #aaa;margin-top:6px;padding-top:8px}.notice{font-size:10px;color:#555;margin-top:14px}.signature{margin-top:42px;border:1px solid #999;padding:12px;height:125px;page-break-inside:avoid}.signature .line{margin-top:42px;border-top:1px solid #555;width:65%}.foot{position:fixed;bottom:-8mm;left:0;right:0;border-top:1px solid #ccc;padding-top:5px;font-size:9px;color:#666}.conditions{border:1px solid #ddd;padding:10px;margin-top:16px;font-size:10px}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
      </style></head><body>
      <header>${document.querySelector('.brand-logo')?.src?`<img class="logo" src="${document.querySelector('.brand-logo').src}">`:''}<div><h1>${safeV4(st.companyName||'WAKTP')}</h1><b>${safeV4(st.legalName||'')}</b><div>${safeV4(st.companyAddress||'')}</div><div>${safeV4(st.companyPhone||'')} · ${safeV4(st.companyEmail||'')}</div><div>SIRET : ${safeV4(st.companySiret||'')} ${st.companySiren?'· SIREN : '+safeV4(st.companySiren):''}</div></div></header>
      <h2>${docTitle} ${safeV4(x.number||'')}</h2>
      <div class="topline"><div class="panel"><strong>Client</strong><b>${safeV4(x.clientName||'')}</b><div>${safeV4(x.clientAddress||'')}</div>${isPro&&x.clientSiren?`<div>SIREN client : ${safeV4(x.clientSiren)}</div>`:''}</div><div class="docmeta"><b>Date d’émission :</b> ${dateV4(issued)}<br>${serviceDate?`<b>Date de prestation :</b> ${dateV4(serviceDate)}<br>`:''}${isQuote?`<b>Validité :</b> ${dateV4(x.validity)}<br>`:`<b>Échéance :</b> ${dateV4(x.due)}<br><b>Conditions :</b> ${Number(st.paymentTermsDays||15)} jours`}</div></div>
      ${place?`<div class="panel" style="width:100%;min-height:0"><strong>Lieu d’exécution de la prestation</strong>${safeV4(place)}</div>`:''}
      <table><thead><tr><th>Désignation détaillée</th><th class="num">Qté</th><th>Unité</th><th class="num">Prix unitaire HT</th><th>TVA</th><th class="num">Total HT</th></tr></thead><tbody>${lineRows||'<tr><td colspan="6">Aucune ligne détaillée</td></tr>'}</tbody></table>
      <div class="totalbox"><div class="totalrow"><span>Total HT</span><b>${moneyV4(sign*Number(x.amountHT??total))}</b></div><div class="totalrow"><span>TVA</span><b>${moneyV4(sign*Number(x.vatAmount||0))}</b></div><div class="totalrow grand"><span>Total TTC</span><span>${moneyV4(sign*total)}</span></div>${!isQuote&&!isCredit?`<div class="totalrow"><span>Déjà réglé</span><span>${moneyV4(paid)}</span></div><div class="totalrow"><b>Reste à payer</b><b>${moneyV4(balance)}</b></div>`:''}</div>
      <p class="notice">${safeV4(st.vatMention||'TVA non applicable, art. 293 B du CGI')}. Escompte pour paiement anticipé : néant. Nature de l’opération : prestation de services.</p>
      ${!isQuote&&!isCredit?`<div class="conditions"><b>Règlement :</b> ${safeV4(st.paymentMethods||'Virement bancaire, chèque')}${st.iban?`<br>IBAN : ${safeV4(st.iban)}`:''}${st.bic?` · BIC : ${safeV4(st.bic)}`:''}<br>En cas de retard de paiement : pénalités de retard applicables selon les dispositions légales.${legalPro}</div>`:''}
      ${isQuote?`<div class="conditions"><b>Conditions du devis :</b> devis valable jusqu’au ${dateV4(x.validity)}. Acompte / échéancier : ${safeV4(x.schedule||'À convenir')} %. Les prestations supplémentaires ou contraintes non visibles lors de la visite feront l’objet d’un accord complémentaire.</div><div class="signature"><b>Bon pour accord</b><br>Bon pour accord, devis accepté avant le commencement des travaux.<br>Date : ........................................<br>Nom et signature du client :<div class="line"></div></div>`:''}
      ${isCredit?`<p>Avoir établi en référence à la facture ${safeV4(db.factures.find(f=>f.id===x.invoiceId)?.number||'')}</p>`:''}
      <div class="foot">${safeV4(st.legalName||'WAKTP')} · ${safeV4(st.companyAddress||'')} · Document ${isQuote?'commercial':'comptable'} généré par WAKTP Gestion.</div>
      </body></html>`;
    const w=window.open('','_blank');if(!w){alert('Autorise les fenêtres pop-up pour imprimer ce document.');return;}w.document.open();w.document.write(html);w.document.close();w.onload=()=>{w.focus();w.print();};
  };

  // Panneau de sauvegarde conservé en dernière position du menu, avec rappel de restauration.
  const backup=$('backup');if(backup){
    const note=document.createElement('div');note.className='notice';note.innerHTML='<b>Conseil avant essais :</b> exporte une sauvegarde JSON avant de tester. Les suppressions sont définitives. Les factures réellement émises doivent être conservées conformément aux obligations comptables ; utilise la suppression uniquement pour les essais ou les erreurs non comptabilisées.';
    backup.insertBefore(note,backup.firstChild.nextSibling);
  }

  // Style léger pour le menu, les suggestions et le circuit.
  const style=document.createElement('style');style.textContent=`
    .v4-menu{position:sticky;top:58px;z-index:15;padding:8px 0;background:var(--bg);border-bottom:1px solid var(--line)}
    .v4-menu-wrap{display:flex;align-items:center;gap:12px;max-width:900px;margin:auto;padding:0 4px}.v4-menu-wrap label{font-size:12px;color:var(--muted);white-space:nowrap}
    #v4MainMenu{width:100%;min-width:0;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:12px;font:inherit}
    .v4-address-row{display:flex;gap:7px;align-items:center;width:100%}.v4-address-row input{flex:1;min-width:0}.v4-route-address{white-space:nowrap}
    .v4-route-controls{display:grid;gap:8px;padding:12px;margin:10px 0;background:var(--panel);border:1px solid var(--line);border-radius:12px}.v4-route-actions{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.v4-route-actions span{font-size:12px;margin-right:auto}
    @media(max-width:600px){.v4-menu-wrap{align-items:stretch;flex-direction:column;gap:4px}.v4-menu{top:0}.v4-address-row{align-items:stretch}.v4-route-actions button{flex:1}}
  `;document.head.appendChild(style);

  // Les points sont chargés à la demande ; la liste garde les fiches non géocodées visibles.
  document.addEventListener('click',e=>{
    const markerBtn=e.target.closest('[data-v4-map-route]');if(markerBtn)toggleRouteStop(markerBtn.dataset.v4MapRoute);
  });
  // Rendre les boutons de circuit disponibles après l'initialisation différée de la carte.
  const mapObserver=new MutationObserver(()=>{if($('prospectMap')&&$('prospectMap')._leaflet_id){ensureRouteControls();updateRouteCount();}});
  mapObserver.observe(document.body,{childList:true,subtree:true});

  // Initialisation des fonctions V4 après le rendu de base.
  setTimeout(()=>{if($('v4MainMenu'))$('v4MainMenu').value='dashboard';ensureRouteControls();updateRouteCount();},0);
  save();
})();
