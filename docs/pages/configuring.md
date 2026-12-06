# Configuring a game

A game is a folder, in the conventions of GlassBox's family (Lilienstern, OpenColumns,
OpenCurator, OpenRogue, OpenSignalbox):

| File | |
|---|---|
| `game.toml` | `[time]`, `[board]`, `[pay]`, `[rating]`, `[bots]`, `[body]`, `[curve]`, `[[platform]]`, `[[kind]]`, `[[item]]`, `[[service]]`, `[[city]]`, `[[day]]`, `[[level]]`, `[[map]]`; `include` adds files of the same kind; `scripts` lists the `.gbx` and `.rdr` files |
| `params.toml` | the numbers, used as `$name` anywhere in the TOML and the scripts (`--set name=value` in the simulator, `?set=name=value` in Rider's page) |
| `*.gbx` | GlassBox rules: `unitRule homes`, `unitRule kitchens` (the units the engine places), map rules |
| `*.rdr` | event scripts |
| `i18n/<lang>.toml` | the texts |

## Order kinds

`[[kind]]`: `id`, `from` (kinds of place), `weight`, `size`, `heavy`, `heat`, `shake`, `fragile`,
`prep` (minutes, a range), `due` (slack minutes), `extra` (pay), `curve`, `tip`, and anything the
game reads (Rider: `glyph`).

## Event scripts

```
event dinner-boost
    at 19:45
    do surge set 0.6
    do message msg.boost
end

event match
    at 20:45
    chance 0.6
    do demand mul 1.3
    do spawn pizza 3
end
```

<!-- hooks -->

Quantities: `time`, `elapsed`, `hour`, `rain`, `open`, `riders`, `demand`, `surge`,
`order.<field>` (`kind`, `km`, `late`, `q`, `size`), `rider.<field>` (`deliveries`, `rating`,
`earned`, `kindness`), `ctx.<name>`, `var.<name>`, `day.<flag>`.

## Profiles

<!-- profiles -->
