# The simulator

`tools/simulate.mjs` rides whole shifts with computer riders and reports what a rider earns. One
"measured" bot rides at each speed given (`--speeds`, map metres a second: a bicycle's speed times
`bots.speed`), among the usual computer riders (`--bots`).

```sh
node tools/simulate.mjs <game> --city <bundle.json> [--city ...] [--days id,id] [--runs 5] [--bots 4] [--speeds 7,8.2,9.8] [--set name=value] [--json]
```

Columns: net earnings per game hour, deliveries per hour, the median minutes from accepting an
order to delivering it, the share delivered late, the share of no-shows, orders per hour, the
share of the board nobody took, and how many shifts earned 0, 1, 2 and 3 stars.

Rider's cities, three shifts each per speed (a creaky bicycle, a city bike, a fixie):

<!-- file:sim-rider -->
