# Coin Keep — pixel money tracker

A Home Screen web app for iPhone. Everything (sprites, font, animations) is drawn in code.
Your data is stored only on your phone, inside the installed app, and it works offline.

## Put it on your iPhone (one time)

1. Go to https://app.netlify.com/drop on your Mac and sign up (free).
2. Drag this whole `CoinKeep` folder onto the page. You get an address like `https://something.netlify.app`.
   (Optional: Site settings → change the site name to something you like, before you install.)
3. On your iPhone open that address in **Safari** → tap **Share** → **Add to Home Screen** → **Add**.
4. Open Coin Keep from the Home Screen icon (not from Safari): your data lives inside the installed app.

Keep using the same address forever. A different address starts with empty data, and so does
deleting the app icon from your Home Screen.

## Updating later

1. Change `VERSION` in `sw.js` (e.g. `coinkeep-v2`).
2. Netlify → your site → **Deploys** → drag the folder onto the page again.
3. Open the app on your phone, close it, open it again: the new version loads. Your data stays.

## Debts

The DEBTS tab turns every debt into a monster whose HP is what you still owe. Tap **HIT** to pay
part (or all) of it; when its HP reaches 0 it is defeated. Beat them all to finish the quest.
With **TAKE FROM BALANCE** on, each payment is also saved as a "Debts" expense. Tap a monster to
see its payments (undo a wrong one with ×), edit it or delete it.

The starting debts are in `SEED_DEBTS` in `js/store.js`. They are added once, on the first launch
of this version; editing that list later does not change debts already on the phone.

## Sounds

All sound effects are 8-bit sounds synthesized in code (`js/sound.js`), so there are no audio files
and they work offline. The speaker button on Home and Debts turns them on or off. On iPhone, sound
starts after your first tap, and the silent switch mutes it.

## Category icons

Categories without their own icon show a coloured "?" block. Drawn icons go in `js/sprites.js`:
add the sprite to `SPRITES` and map the category name in `CATEGORY_SPRITES`.

## Testing on the Mac

```
python3 tools/serve.py 8766
```
then open http://localhost:8766 (offline caching is switched off on localhost).
