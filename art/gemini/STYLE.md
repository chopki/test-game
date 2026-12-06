# House style

The look is **warm storybook medieval, hand-inked**: chunky shapes with bevelled edges, flat colour shaded in three
or four soft bands, warm dark-brown ink outlines and inner lines, and light hatching in the shadows. It's cosy and
readable, never gritty or photoreal. The reference images in `docs/reference/` are the target:

- `art-style.jpg`: the world, buildings at five upgrade stages, units, trees and rocks.
- `ui-style.jpg` and `ui-hud-phone.jpg`: bronze-framed plaques, parchment cards with portraits, bronze cog buttons.
- `ui-menu.jpg`: menus and the loading screen, hand-inked parchment with dark iron trim.

## Palette

Colours sampled from the reference images, so they're approximate.

| Use | Colour |
| --- | --- |
| Ink (outlines, inner lines, hatching) | warm dark brown #2A1F15 |
| Parchment (cards, plaques) | #E6CDA9 |
| Pale page (sheet backgrounds) | #ECE4D1 |
| Sandstone | #A58B69, lit faces #B89973 |
| Clay roof tiles | brick red #9A4E34 |
| Timber | #664D2B |
| Grey stone and slate | #69645D |
| Grass | straw-olive #B1964A |
| Foliage | olive #5C562E |
| Gold and bronze | gold #E2B461, bronze #9A7440 |
| Magic crystals | violet glow #C59DD8 |

## Colours that mean something

| Who | Colours | Note |
| --- | --- | --- |
| Men-at-arms (Warriors' Hall) | madder red #9E3A2E, steel, brown leather | |
| Rangers (Rangers' Lodge) | green #4F7A3A, brown leather, undyed wool | |
| Rogues (Rogues' Den) | violet #4B3F63, black, a glint of gold | |
| Wizards (Wizards' Tower) | saffron #C8902A robes, violet crystal light | first pick |
| Temple of the Order (Healer, Knight) | white linen and gold, polished steel | first pick |
| Shrine of the Old Faith (Druid, Barbarian) | moss green, bone, wolf fur, rust | first pick |
| The enemy army | blue #3D5EA6 and cream livery | never on our heroes |
| Outlaws | grey and drab brown | never on our heroes |

## Style blocks

Copy the whole block named by a batch to the front of every prompt in it.

### PORTRAIT

> Hand-inked storybook medieval character portrait for a cosy fantasy strategy game. Head and shoulders, the face
> turned three-quarters to the viewer's left, eyes alive and characterful. Painted in flat colours shaded in three
> or four soft bands, with warm dark-brown ink outlines and inner lines and light cross-hatching in the shadows;
> lit softly from the upper left; muted, earthy, slightly desaturated colours. Friendly, readable shapes with a
> slightly chunky, carved-wood quality, like a painted miniature. The head sits in the upper half and the
> shoulders run off the bottom edge; nothing touches the left, right or top edges. Background: flat, solid
> magenta (#FF00FF) with no texture, gradient or shadow. No frame, no text.

### ICON

> Hand-inked game interface icon for a cosy medieval strategy game, in the style of the attached references:
> a single object with a bold, simple silhouette that reads at 48 pixels. Thick warm dark-brown ink outline,
> flat colours with one shade band and one highlight, a little light hatching in the shadow, lit from the upper
> left. Slightly chunky proportions, like a carved and painted token. Seen straight on or at a slight
> three-quarter angle. Centred, filling about 80% of the square, with clear space round it. Background: flat,
> solid magenta (#FF00FF) with no texture, gradient or shadow. No text, no frame, no circle behind it unless the
> prompt asks for one.

### SHEET

> Concept reference sheet for a 3D model in a cosy medieval tower-defence game, in the style of the attached
> reference sheet. Isometric three-quarter view from about 30 degrees above (2:1 dimetric), the same camera as
> the reference's buildings. Chunky low-poly shapes with softly bevelled edges, sandstone blocks, red clay roof
> tiles, half-timbered plaster and dark timber; warm dark-brown ink outlines and inner lines, flat colours shaded
> in three or four soft bands, light hatching in the shadows, lit from the upper left, with a strong dark ground
> shadow. Each object stands on a small square patch of straw-olive grass showing its footprint on the tile grid.
> Background: plain pale parchment (#ECE4D1) with a very faint square tile grid. Clear space between the
> objects on the sheet. No text or labels.

### FIGURE

> Character turnaround sheet for a small 3D game figure in a cosy medieval tower-defence game, in the style of the
> soldiers on the attached reference sheet. One figure shown four times in a row, left to right: front, left side,
> back, and three-quarter front, all at the same size and standing in the same relaxed pose with feet on one
> ground line. Chunky, toy-like proportions: a large head about a quarter of the height, a sturdy body, simple
> hands. Flat colours shaded in three or four soft bands, warm dark-brown ink outlines and inner lines, light
> hatching in the shadows, lit from the upper left, a small dark oval shadow under each view. Background: plain
> pale parchment (#ECE4D1). No text or labels.

### Art pieces

The menu and banner pieces in batch 05 describe their own look in full, because each one differs.

## Things to avoid

- Photorealism, glossy 3D renders, anime faces, pixel art, heavy gradients, lens flare, bloom.
- Grimdark: no gore, skulls only as small symbols, no horror.
- Thin or sketchy outlines that vanish at phone size.
- Text of any kind, unless a prompt asks for it.
- Modern objects, plate armour on everyone, or fantasy "spiky" armour.
