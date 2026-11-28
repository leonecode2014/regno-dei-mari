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

## Pubblicazione su Vercel

Il progetto è già configurato (`vercel.json`). Collega il repository GitHub a Vercel: ogni `git push` sul ramo `main` pubblica il gioco da solo. Le variabili `VITE_FIREBASE_*` vanno impostate nel progetto Vercel.

## Idee per i prossimi passi

- Server dedicato (Colyseus) per un mondo sempre acceso, senza imbrogli, e attacchi tra i villaggi dei giocatori
- Terraferma con civiltà rivali, diplomazia e conquista
- Sprite disegnati a mano al posto dei disegni generati via codice
- Musica ed effetti sonori, installazione come app sul telefono (PWA)
- Tipi TypeScript completi nei moduli portati
