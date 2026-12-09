# amalficoastboatguide.com

Sito pubblicato: cartella `site/`, servita da Cloudflare Workers (static assets).
Generatore: `cd src && python3 build.py`. Dettagli in LEGGIMI.md.

## Hosting (dal 23 novembre 2026)
- Cloudflare Workers, progetto `amalficoastboatguide`, collegato a GitHub: ogni push su `main` fa un nuovo deploy (`npx wrangler deploy`, nessun build command).
- `wrangler.jsonc`: assets da `./site`, `auto-trailing-slash`, `404-page` (usa il `404.html` più vicino, quindi `/it/...` mostra `/it/404.html`).
- `worker/index.js`: 301 da `www.amalficoastboatguide.com` al dominio senza www, il resto lo servono gli asset.
- Header HTTP in `site/_headers` (sorgente: `src/root/_headers`).
- DNS su Cloudflare (nameserver cambiati su Namecheap). Il TXT `google-site-verification` serve a Search Console: non cancellarlo.
- Se le pagine nuove non vanno online: in Cloudflare, Settings > Build, controlla che il repo non risulti "disconnected" (successo il 30/11/2026, risolto da Manage > Repository access su GitHub).
- `netlify.toml` resta solo come storico: Netlify non pubblica più il sito.

## Recensioni Viator sulle card (dic 2026)
- `/api/viator/reviews?q=<ricerca>&lang=<xx>`: il Worker cerca la ricerca del tour su Viator, prende il tour più recensito tra i primi 5 e restituisce voto, numero recensioni e fino a 3 recensioni (cache 1 giorno).
- Regole Viator: le recensioni non devono essere indicizzate (robots.txt blocca `/api/`, header `X-Robots-Tag: noindex`, caricate solo via JS, `data-nosnippet`) e la fonte (Viator/Tripadvisor) va sempre indicata.
- I testi delle recensioni richiedono l'accesso API "Full". Con l'accesso "Basic" il campo `rstatus` della risposta sarà 401/403: si vedono solo voto e numero di recensioni.
