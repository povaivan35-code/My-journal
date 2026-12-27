MY JOURNAL 2.1
===============

FILES
- index.html      App structure
- style.css       Dark/light responsive design
- appearance.js   Tema warna custom dan gambar latar
- database.js     IndexedDB storage (entries + settings)
- app.js          Calendar, PnL, compounding equity, screenshots, backup/restore
- manifest.json   PWA metadata
- sw.js           Offline service worker
- icons/icon.svg  App icon

RUN LOCALLY
1. Put the my-journal folder somewhere convenient.
2. Open a terminal inside that folder.
3. Run: python3 -m http.server 8000
4. Open: http://localhost:8000

For PWA install and service worker, use localhost or HTTPS. Opening index.html directly with file:// is not recommended.

HOW EQUITY WORKS
Total Equity = Starting Balance + sum of all saved daily PnL entries across all dates.
Changing an older date recalculates the total automatically. Viewing a different month does not reset equity.

WIN RATE / TRADE COUNT
Enter the number of wins and losses for each day. Monthly win rate and total trades are calculated from the selected month only. The daily PnL is entered as a signed amount: positive for profit, negative for loss.

SCREENSHOTS
Multiple images can be attached to each day (up to 20 per date). Images are stored as Blobs in IndexedDB. Large screenshots may use significant browser storage; export backups regularly.

BACKUP / RESTORE
Backup exports a JSON file including entries, settings, and image data. Restore replaces the data currently stored in this browser, so export a backup first if you need to preserve the current journal.

DATA PRIVACY
Entries are stored locally in this browser using IndexedDB. Clearing browser site data can delete the journal. Use Backup Data regularly to keep a copy.

TAMPILAN & LATAR
Menu > Tampilan & latar: pilih tema, atur warna (terpisah untuk mode gelap dan terang), atau pilih gambar latar dari perangkat. Ikut tersimpan dalam Backup.
