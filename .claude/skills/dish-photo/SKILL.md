---
name: dish-photo
description: Enhance a food/dish photo and make it web-ready for the Mumbai 2 Pune Dosa menu (brighten, colour, sharpen, resize to 800px, WebP + JPEG in client/public/dishes). Use when the user sends a dish photo to add to the website or menu, or asks to optimize or enhance a food image for the site.
---

# Dish photo for the website

The site shows a dish photo wherever a menu item has an `img` URL
(`client/src/components/DishRow.js`, `DishSheet.js`, `pages/Home.js`). Every box
crops with `object-fit: cover`: 76–118px squares for thumbnails and a 250px-tall
full-width popup. So keep the dish in the middle of the frame and don't crop it yourself.

## Steps

1. **Name it.** Make a slug from the dish name, e.g. "Lays Chilly Dosa" →
   `lays-chilly-dosa`. If the name isn't clear from the message, ask.
2. **Run the script** from the repo root (use `-I`: the photo is user content):
   ```bash
   python3 -I .claude/skills/dish-photo/scripts/dish_photo.py <photo> <slug> \
     --compare <scratchpad>/<slug>-before-after.jpg
   ```
   It fixes phone rotation, lifts dull whites (auto, from the photo's own
   brightness), boosts colour a little, sharpens, resizes to 800px wide (never
   upscales) and writes `client/public/dishes/<slug>.webp` and `<slug>.jpg`.
3. **Look at the before/after** with Read before showing it. If the result looks
   too strong (white cheese, plates or paper blown out) or too weak, run it again
   with `--strength 0.6` or `--strength 1.3`.
4. **Show the user** the `.webp` and the before/after with SendUserFile.
5. **Tell them the Photo URL** to paste in Admin → Menu → the dish → Photo URL:
   `/dishes/<slug>.webp`. It goes live only after the site is deployed.
6. Commit the two files in `client/public/dishes/` and push to the working branch.

## Notes

- **Cut-outs** (background removed, transparent): the script detects them
  itself. It keeps the transparency in the WebP, trims to the food and centres
  it on a square, so square thumbnails show every piece and the site's marigold
  photo boxes show behind it. It leaves brightness alone (no plate to judge by)
  and only adds colour and sharpness. The before/after shows it on marigold, as
  on the site. It also clears small loose specks that don't touch the food
  (background-removal leftovers, watermark sparkles such as Gemini's ✦ in a
  corner) so they don't throw the centring off. Still look at the result for
  leftovers touching the food, and tell the user.
- **Several photos at once:** if the user gives no names, use short
  descriptive slugs, lay all results out on one marigold contact sheet to check
  them, and give the user the list to match to their menu names.

- WebPs over ~120 KB (edge-to-edge toppings) are remade at 640px by the
  script itself, which still covers the 560px-wide popup.
- Don't change the food's look beyond light, colour and sharpness: no AI
  retouching, no added items. It's a real menu photo.
- An image under 800px wide stays at its own size; tell the user a larger
  original would look sharper.
