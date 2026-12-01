// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Dati di gioco: edifici, mestieri, età, spedizioni
export const N=44, TW=64, TH=32;
export const T={W:0,SAND:1,GRASS:2,PLANK:3,STONE:4};
export const RES=['legna','pietra','cibo','oro','assi'];
export const RN={legna:'Legna',pietra:'Pietra',cibo:'Cibo',oro:'Oro',assi:'Assi'};
export const RI={legna:'🪵',pietra:'🪨',cibo:'🍞',oro:'🪙',assi:'🪚'};
export const RC={legna:'#8a5a2b',pietra:'#8d8d86',cibo:'#d08a2c',oro:'#e0b020',assi:'#b98a52'};
export const TH_NAMES=['','Capanna del Capo','Casa Comunale','Palazzo','Castello','Fortezza Reale'];
export const AGES=['','Età Oscura','Età Oscura','Età Feudale','Età dei Castelli','Età dei Regni'];
export const TH_UP=[null,null,{cost:{legna:200,pietra:50},time:60},{cost:{legna:500,pietra:300,oro:100},time:120},{cost:{legna:1200,pietra:800,oro:400},time:240},{cost:{legna:2400,pietra:1800,oro:900,assi:200},time:400}];
export const TH_STORE=[0,300,600,1000,1600,2600];
export const BUILDERS=[0,1,2,2,3,3];
export const SAVE_KEY='regnoDeiMari_v1';
export const VCOST={cibo:5,legna:5},VTIME=6,VQMAX=5;

// Definizioni edifici
export const BD={
 palazzo:{n:'Palazzo Centrale',ic:'P',w:2,h:2,hp:1000,cat:'x',drop:1,def:{r:4.2,dmg:6,rate:1.3},d:'Il cuore del regno. Il suo livello sblocca nuovi edifici ed età.'},
 casa:{n:'Casa',ic:'C',cat:'citta',cost:{legna:30},time:10,minTH:1,max:[0,3,6,9,13,18],hp:120,light:1,pop:5,d:'Ospita 5 abitanti (+2 per livello).'},
 magazzino:{n:'Magazzino',ic:'M',cat:'citta',cost:{legna:60},time:25,minTH:1,max:[0,1,2,3,4,5],hp:200,drop:1,store:300,d:'+300 capienza per livello. Deposito per i raccoglitori.'},
 mercato:{n:'Piazza del mercato',ic:'€',cat:'citta',cost:{legna:120,pietra:60},time:45,minTH:2,max:[0,0,1,1,2,2],hp:220,job:'mercante',prod:{oro:0},d:'Il mercante riscuote oro dalla popolazione. Permette di commerciare.'},
 taverna:{n:'Taverna',ic:'T',cat:'citta',cost:{legna:100,oro:20},time:35,minTH:2,max:[0,0,1,1,2,2],hp:180,job:'oste',happy:8,d:'Birra e canti: +8 felicità per livello.'},
 chiesa:{n:'Chiesa',ic:'✝',cat:'citta',cost:{pietra:150,oro:60},time:60,minTH:3,max:[0,0,0,1,1,2],hp:300,job:'prete',happy:14,d:'Il prete veglia sul villaggio: +14 felicità per livello.'},
 campo:{n:'Campo di grano',ic:'G',w:2,h:2,cat:'prod',cost:{legna:50},time:20,minTH:1,max:[0,2,3,5,7,9],hp:100,job:'contadino',prod:{cibo:.22},d:'Un contadino coltiva grano: cibo continuo.'},
 pescatore:{n:'Capanna del pescatore',ic:'F',cat:'prod',cost:{legna:40},time:15,minTH:1,max:[0,1,2,3,4,5],hp:100,light:1,coast:1,job:'pescatore',prod:{cibo:.28},d:'Va costruita sulla riva. Pesce fresco ogni giorno.'},
 segheria:{n:'Segheria',ic:'S',cat:'prod',cost:{legna:70},time:25,minTH:1,max:[0,1,1,2,2,3],hp:150,job:'segantino',conv:{from:'legna',k:2,to:'assi',rate:.22},d:'Trasforma 2 legna in 1 asse. Le assi servono per espandere l\'isola.'},
 miniera:{n:"Miniera d'oro",ic:'O',cat:'prod',cost:{legna:100,pietra:50},time:40,minTH:2,max:[0,0,1,2,3,4],hp:220,job:'minatore',prod:{oro:.11},d:'Il minatore estrae oro dalle viscere dell\'isola.'},
 torre:{n:'Torre degli arcieri',ic:'A',cat:'dif',cost:{legna:80,pietra:60},time:40,minTH:2,max:[0,0,2,3,5,7],hp:260,def:{r:4.8,dmg:9,rate:1.1},d:'Un arciere colpisce i nemici entro 4-5 caselle.'},
 cancello:{n:'Cancello',ic:'∏',cat:'dif',cost:{legna:40,pietra:20},time:14,minTH:2,max:[0,0,3,5,7,9],hp:420,light:1,gate:1,d:'Mettilo nella palizzata: i tuoi abitanti passano, gli invasori no. Liv. 2: arcieri di guardia. Liv. 3: un cannone sopra la porta.'},
 mura:{n:'Palizzata',ic:'#',cat:'dif',cost:{legna:8},time:3,minTH:2,max:[0,0,30,50,80,110],hp:180,light:1,multi:1,d:'Blocca il passaggio dei nemici. Dal liv. 2 diventa muro di pietra.'},
 cannone:{n:'Cannone',ic:'B',cat:'dif',cost:{legna:120,pietra:100,oro:60},time:50,minTH:3,max:[0,0,0,1,2,3],hp:320,def:{r:6.4,dmg:20,rate:3.2,splash:1.25},d:'Spara palle di ferro molto lontano: colpisce tutti i nemici vicini al punto d\'impatto. Ricarica lenta.'},
 trincea:{n:'Trincea',ic:'=',cat:'dif',cost:{legna:6,pietra:2},time:4,minTH:2,max:[0,0,15,25,40,60],hp:999,light:1,multi:1,trench:1,d:'Fossato con pali appuntiti: gli invasori la attraversano lentamente e si feriscono. Gli abitanti ci passano senza problemi.'},
 caserma:{n:'Caserma',ic:'K',cat:'dif',cost:{legna:150,pietra:80},time:60,minTH:3,max:[0,0,0,1,1,2],hp:320,train:1,d:'Addestra la milizia che difende il villaggio.'},
 piattaforma:{n:'Piattaforma di assi',ic:'≡',cat:'esp',cost:{assi:8},time:4,minTH:1,max:[0,999,999,999,999,999],tile:1,multi:1,d:'Allarga l\'isola sul mare. Regge solo edifici leggeri (case, mura, capanne).'},
 terrapieno:{n:'Terrapieno di pietra',ic:'▲',cat:'esp',cost:{pietra:25},time:8,minTH:3,max:[0,999,999,999,999,999],tile:1,multi:1,d:'Trasforma una piattaforma in terra solida per edifici pesanti.'},
 porto:{n:'Porto',ic:'⚓',cat:'esp',cost:{legna:120,assi:30},time:50,minTH:2,max:[0,0,1,1,1,2],hp:250,coast:1,port:1,d:'Sulla riva. Invia navi in spedizione a esplorare il mare.'},
};
export const CATS=[['citta','Città'],['prod','Produzione'],['dif','Difesa'],['esp','Espansione']];
export const EXPED=[
 {k:'isole',n:'Esplora le isole vicine',time:90,minTH:2,cost:{cibo:40},loot:()=>({legna:rnd(80,160),cibo:rnd(60,120),oro:rnd(0,40)})},
 {k:'relitti',n:'Recupera relitti affondati',time:180,minTH:2,cost:{cibo:60},loot:()=>({oro:rnd(60,140),assi:rnd(30,70),pietra:rnd(40,100)})},
 {k:'ignoto',n:"Rotta verso l'ignoto",time:300,minTH:3,cost:{cibo:120,oro:50},loot:()=>({oro:rnd(150,300),pietra:rnd(100,200),assi:rnd(60,120)})},
];
export const JOBS={
 libero:{n:'Senza mestiere',c:'#b9a27a',h:null,l:['Cerco lavoro, mio Signore.','Costruite più botteghe e mi darò da fare!','Si dice che oltre il mare ci siano terre immense...']},
 boscaiolo:{n:'Boscaiolo',c:'#4f7a3a',h:'#6b4a2a',res:'legna',node:'tree',l:['Un albero alla volta, si fa un regno.','La mia ascia non conosce riposo!','Legna buona, questa. Farà belle assi.']},
 cavapietre:{n:'Cavapietre',c:'#7d7d78',h:'#4a4a48',res:'pietra',node:'rock',l:['Pietra dura, schiena più dura.','Con questa pietra faremo mura che neanche i pirati...','Toc, toc, toc. Musica per le mie orecchie.']},
 raccoglitore:{n:'Raccoglitore',c:'#b04a3a',h:'#e0c070',res:'cibo',node:'bush',l:['Queste bacche sono dolcissime!','Nessuno patirà la fame finché ci sono io.','Ho visto un cinghiale... o era il cane del fabbro?']},
 cercatore:{n:"Cercatore d'oro",c:'#c9a020',h:'#7a5a10',res:'oro',node:'gold',l:['Luccica! Luccica!','Oro per il Signore, una pagnotta per me.','Questa vena è ricchissima.']},
 contadino:{n:'Contadino',c:'#9a7a3a',h:'#f0d870',l:['Il grano cresce bene quest\'anno.','Pioggia d\'aprile, granaio pieno.','Mi spezzo la schiena, ma il pane non manca.']},
 pescatore:{n:'Pescatore',c:'#3a6a9a',h:'#2a3a5a',l:['Il mare dà e il mare prende.','Oggi orate e sgombri!','Ho visto vele scure all\'orizzonte...']},
 segantino:{n:'Segantino',c:'#8a5a2b',h:'#5a3a1a',l:['Ogni tronco, quattro belle assi.','Sega avanti, sega indietro.','Con queste assi allargheremo l\'isola!']},
 minatore:{n:'Minatore',c:'#4a4a52',h:'#e0a020',l:['Laggiù è buio, ma l\'oro brilla.','Un giorno troverò la pepita più grande del mare.','Lanterna accesa, piccone in mano.']},
 mercante:{n:'Mercante',c:'#6a3a8a',h:'#3a1a5a',l:['Compro, vendo, guadagno!','Spezie d\'Oriente? Arriveranno, arriveranno...','Le tasse? Le riscuoto con un sorriso.']},
 oste:{n:'Oste',c:'#c06a2a',h:'#fff',l:['Un boccale per tutti!','Stasera canta il menestrello.','La birra migliore di tutto il mare.']},
 prete:{n:'Prete',c:'#2a2a2a',h:null,l:['Pace a voi, figlioli.','Le campane suonano per tutti.','Preghiamo per un buon raccolto.']},
};
export const GATHER=['boscaiolo','cavapietre','raccoglitore','cercatore'];
export const NM=['Giovanni','Bartolomeo','Guido','Lapo','Cecco','Tommaso','Ugolino','Matteo','Nuccio','Pietro','Ricciardo','Simone','Vanni','Duccio','Andrea','Corrado','Folco','Gherardo','Iacopo','Lorenzo','Manfredi','Niccolò','Oddone','Rinaldo','Bindo','Arrigo','Baldo','Taddeo','Ubaldo','Gualtiero'];
export const NF=['Agnese','Bianca','Margherita','Beatrice','Filippa','Gemma','Ottavia','Elena','Caterina','Lisa','Tessa','Costanza','Giovanna','Isotta','Lucia','Mattea','Nera','Piccarda','Sandra','Vanna','Brunetta','Cia','Diana','Fiammetta'];
export const SN=['del Mulino','da Riva','di Scoglio',"dell'Onda",'Bevilacqua','dal Faro','Boscaini','della Torre','Salvi','di Sale','Rocca','Mangiapane','del Ponte','Vela','Sassi','Remigi','Maretti','Colombo'];


