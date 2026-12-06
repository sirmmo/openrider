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

## The clock

`[time]`: `scale` (game seconds a real second), `step` (game seconds a step of the shift) and
`speeds`, the game speeds a player may pick for a shift (multipliers of `scale`, each above 0 and
at most 8, 1 among them; the engine's default is `[1]`, no choice). The game sends the one picked
in its `start` event; see [the timeline](multiplayer.html#the-game-speed).

```toml
[time]
scale = 6
step = 12
speeds = [1, 1.5, 2, 3]
```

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
