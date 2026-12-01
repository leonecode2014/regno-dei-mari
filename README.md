# ⚓ Regno dei Mari

City builder medievale per il browser, a metà tra Clash of Clans e Age of Empires. Parti da un isolotto con tre sudditi e lo trasformi in un impero dei mari. Puoi giocare da solo oppure con gli amici, nello stesso regno, grazie a Firebase.

**Tecnologie:** Vite · TypeScript · React (interfaccia) · PixiJS 8 (mappa in WebGL) · Firebase Realtime Database (multiplayer) · Vercel (pubblicazione)

---

## Avvio in locale

Serve [Node.js](https://nodejs.org) 18 o più recente.

```bash
npm install
npm run dev        # apre il gioco su http://localhost:5173
npm run build      # controllo dei tipi + versione di produzione in dist/
```

Senza configurazione Firebase il gioco parte in **modalità giocatore singolo**, con salvataggio nel browser.

## Struttura del progetto

```
src/
  main.tsx            avvio: renderer, interfaccia, ciclo di gioco
  game/
    data.ts           dati di gioco: edifici, mestieri, età, spedizioni
    util.ts           funzioni di utilità
    engine.ts         motore: mappa, abitanti, economia, costruzioni, pirati, salvataggi
    commands.ts       azioni del giocatore (passano tutte da qui, anche quelle degli amici)
    net.ts            multiplayer Firebase: host, sincronizzazione, inviti
    bus.ts            eventi tra gioco e interfaccia (messaggi, finestre)
  render/
    art.ts            disegni su canvas → texture: edifici, natura, personaggi, terreno
    pixi.ts           renderer PixiJS, telecamera, input (trascina, zoom, tocca)
  ui/                 componenti React: barra risorse, pannelli, lobby, amici
database.rules.json   regole di sicurezza del Realtime Database
```

I moduli `engine`, `net`, `art` e `pixi` arrivano dalla prima versione a file unico. Per ora hanno `// @ts-nocheck`: i tipi si aggiungono un po' alla volta, modulo per modulo.

## Multiplayer con Firebase

1. Su <https://console.firebase.google.com> crea un progetto (Google Analytics non serve).
2. **Authentication** → *Metodo di accesso* → abilita **Anonimo**.
3. **Realtime Database** → *Crea database* (Europa, modalità bloccata) → scheda **Regole** → incolla il contenuto di `database.rules.json` e **Pubblica**.
4. **⚙ Impostazioni progetto** → *Le tue app* → **</>** (app web) → copia i valori di `firebaseConfig`.
5. La configurazione del progetto `regno-dei-mari` è già in `src/game/firebaseConfig.ts`. Per usare un altro progetto, imposta le variabili `VITE_FIREBASE_*` (in `.env.local`, oppure su Vercel in **Settings → Environment Variables**): hanno la precedenza.
6. In **Authentication → Impostazioni → Domini autorizzati** aggiungi il dominio dove pubblichi il gioco (`regno-dei-mari.vercel.app` è già aggiunto).

### Come funziona

- Chi fonda un regno ottiene un **link d'invito** (pannello 🤝 Amici). Chi lo apre entra e costruisce nello stesso mondo, con un tesoro in comune.
- Uno dei giocatori online è il **custode del mondo** 👑: il suo browser fa girare la simulazione e salva lo stato su Firebase. Se se ne va, un altro prende il suo posto in pochi secondi.
- Le azioni degli altri giocatori arrivano al custode come comandi (`worlds/{id}/cmds`), che li esegue.
- Funzioni cooperative: **🤝 Aiuta** (−25% sul tempo di un cantiere) e **🎁 Porta provviste** (ogni 10 minuti).

## La Terraferma

Per scoprirla serve un Porto e il Palazzo al livello 3: si parte con la spedizione «Rotta verso l'ignoto», che la trova al massimo al terzo tentativo. Da lì si apre la **🗺️ Mappa**, con quattro civiltà rivali e 16 province da conquistare.

| Civiltà | Stile | Bonus quando la sottometti |
|---|---|---|
| Regno del Nord | fanti feroci | +20% legna |
| Orda delle Steppe | cavalieri e arcieri | +20% cibo |
| Impero d'Oriente | picchieri e mura possenti | +20% pietra |
| Sultanato del Deserto | cavalleria leggera, molto oro | +20% oro |

- **Esercito** (in Caserma): fanti, arcieri, picchieri, cavalieri e catapulte, con un sistema a sasso-carta-forbice. Gli arcieri battono i fanti, i fanti battono i picchieri, i picchieri battono i cavalieri, i cavalieri battono arcieri e catapulte. Le catapulte abbattono le mura.
- **Attacco**: scegli i soldati, che partono sulle navi del Porto, e se vuoi **conquistare** (la provincia diventa tua e paga tributi ogni 2 minuti) o **saccheggiare** (bottino doppio, ma la civiltà si arrabbia di più). Il pannello mostra una previsione della battaglia.
- **Capitali**: si possono attaccare solo dopo aver preso le altre tre province della stessa civiltà. Conquistare la capitale sottomette l'intera civiltà.
- **Battaglie**: si risolvono round per round in modo deterministico e si possono rivedere animate dalla scheda *Campagne*.
- **Contrattacchi**: le civiltà arrabbiate mandano le loro navi contro la tua isola, al posto dei pirati. Con un tributo d'oro compri 15 minuti di pace.

Il codice è in `src/game/land.ts` (regole e battaglie), `src/ui/MapOverlay.tsx` (mappa) e `src/ui/BattleViewer.tsx` (replica della battaglia).

## Pubblicazione su Vercel

Il progetto è già configurato (`vercel.json`). Collega il repository GitHub a Vercel: ogni `git push` sul ramo `main` pubblica il gioco da solo. Le variabili `VITE_FIREBASE_*` vanno impostate nel progetto Vercel.

## Idee per i prossimi passi

- Server dedicato (Colyseus) per un mondo sempre acceso, senza imbrogli, e attacchi tra i villaggi dei giocatori
- Terraferma con civiltà rivali, diplomazia e conquista
- Sprite disegnati a mano al posto dei disegni generati via codice
- Musica ed effetti sonori, installazione come app sul telefono (PWA)
- Tipi TypeScript completi nei moduli portati

## Accesso con Google
Si entra come ospite (account anonimo). Dalla lobby o dal Menu, "Accedi con Google" collega l'account Google
allo stesso utente: i regni restano tuoi e li ritrovi su ogni dispositivo. Se quell'account Google era già stato
usato altrove, il gioco passa a quell'account e porta con sé i regni dell'ospite.
Richiede il provider Google attivo in Firebase → Authentication e il dominio del sito tra i "Domini autorizzati".

## Arcipelago dei Corsari
Sette isole nel mare a ovest della Terraferma, visibili sulla 🗺️ Mappa appena costruisci un Porto (la Terraferma resta nella nebbia finché non la scopri) (4 villaggi, 2 città, la Rocca dei Corsari come capitale), più vicine al tuo regno
e con guarnigioni più deboli: sono il primo bersaglio ideale. Conquistata la Rocca, la Fratellanza è sottomessa: +20% cibo e
gli assalti dei pirati diventano piccole scorrerie. I salvataggi esistenti ricevono le isole in automatico.

## Chat del regno
Quando nel tuo regno c'è almeno un altro giocatore online compare il pulsante 💬 Chat (in basso a sinistra, a destra su telefono).
I messaggi arrivano a tutti i giocatori del regno, con anteprima e contatore dei non letti; il custode tiene gli ultimi 60.

## Nuove difese
- **Cannone** (Palazzo liv. 3, fino a 3): gittata lunghissima, ricarica lenta, la palla esplode e ferisce tutti gli invasori vicini.
- **Trincea** (Palazzo liv. 2, tante come le palizzate): fossato con pali appuntiti. Gli invasori la attraversano a un terzo della velocità
  e perdono vita a ogni passo; gli abitanti ci passano normalmente. Mettila davanti a torri e cannoni.

## Cancello
Si costruisce sopra un pezzo di palizzata (lo sostituisce, Palazzo liv. 2). Gli abitanti e la milizia ci passano, gli invasori no:
devono abbatterlo. Liv. 2: due arcieri sulle torrette. Liv. 3: anche un cannone sopra la porta (danno ad area).
