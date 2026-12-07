# @giste/theme

The Giste beer palette as framework-neutral color tokens, shared visual identity of the Giste apps.

This is a **reusable package** (AGENTS.md §4.3): it contains nothing specific to Roadbook Maker, and depends on no app package and no UI framework.

## Public API

| Export                                                                        | Description                                                                                                                                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ColorScheme`                                                                 | The colors of one scheme by Material 3 role (`primary`, `onPrimary`, `surface`, `error`, …), each a `#RRGGBB` string. Each `onX` color is the content drawn on `X`. |
| `LIGHT_COLOR_SCHEME`, `DARK_COLOR_SCHEME`                                     | The light (foam) and dark (stout) schemes.                                                                                                                          |
| `colorScheme(dark)`                                                           | Selects one of them.                                                                                                                                                |
| `BOCK_SHADES`, `TRIPEL_SHADES`, `STRAW_SHADES`, `SAGE_SHADES`, `KRIEK_SHADES` | Ten shades of each beer, lightest first, for UI libraries that need them (such as Mantine).                                                                         |
| `SHADE_TONES`, `Shades`                                                       | The HCT tone of each shade (95 to 10), and the type of a scale.                                                                                                     |
| `contrastRatio(a, b)`, `relativeLuminance(hex)`                               | WCAG contrast helpers, for tests and checks.                                                                                                                        |

## Design decisions

- **Ported from Roadbook Navigator** (`core/src/main/java/dev/giste/core/ui/theme/ui/BeerColorScheme.kt`), value for value, with its explanations in `src/palette.ts`. The two apps keep separate copies: when a color changes in one, change it in the other too. Generating both from one shared token file may come later.
- **Material 3 role names**, as in Roadbook Navigator, so both apps talk about the same colors. They are only names: a UI framework adapter maps them to its own theme. The Mantine adapter lives in Roadbook Maker's editor for now (AGENTS.md §7.1).
- **No framework here.** The tokens are plain strings, so any app can use them, whatever its UI library.
- **Shades keep the palette's tones.** The palette has only five tones per beer. Each scale uses them where they exist and fills the gaps from the beer's HCT tonal palette, generated with Google's Material color utilities. Tripel has no palette tones, so its scale is fully generated. The shades are stored as literals: the library is only a dev dependency, used by the test.

## Testing

`src/palette.test.ts`, ported from Roadbook Navigator's `BeerColorSchemeTest`, checks in both schemes that every content color reaches WCAG AA contrast (4.5:1) on its background, that the background is the surface, and that the primary and primary container are swapped between the schemes. A failure names the pair and its ratio, for example `onPrimary/primary=4.11`.

`src/shades.test.ts` checks every shade: it must equal the palette's color for that tone (for example bock 90 is `primaryFixed`), or else the library's tone. If the palette changes, the failure shows the expected values.

Not ported yet: Roadbook Navigator's check that brand colors stay distinct from the error color (CIEDE2000 distance).

```sh
pnpm --filter @giste/theme test
```
