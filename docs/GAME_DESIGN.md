# Game design

## Three experiences, one universe

Explore, Engineer and Career (PRD E23) are entry points into the same simulation, not separate applications. They replace the earlier Explorer, Sandbox and Career mode names. They differ only in what is unlocked, what costs money, and which panels open first.

| Experience | Player question | Available now |
| --- | --- | --- |
| Explore | What is out there, and when can I see it? | Ten bodies, map, event calendar, saved and shared views |
| Engineer | Can I build something that gets there? | Nothing yet. Starts in Phase 3 |
| Career | What can I achieve with limited means? | Nothing yet. Starts in Phase 6 |

No mode menu appears until a second experience is playable.

## Explore loop today

1. Notice something: an event in the calendar, a body in the list, or a link from a friend.
2. Go there and look around.
3. Change time to see how it develops.
4. Save the view, or send it to someone.

## Missions

Short flights that test skill. The first is one click away. The loop is: fly, fail, try again within a second, improve the time, earn stars.

| Mission | Place | What makes it tense |
| --- | --- | --- |
| First flight | Earth | Speed close to the ground; teaches steering and boost |
| The far side | Moon | Low flight, no contact with Earth |
| Broken moon | Mars | Dodging rocks. A near miss gives boost, so risk pays |
| Ring dive | Saturn | Three crossings through measured gaps; ice elsewhere |
| Jupiter run | Jupiter | A shield that drains faster the lower you fly |
| Outrun the storm | Mercury | A countdown to reach the shadow |

- Places, sizes, distances and gravity are real. Ship, gates and stories are invented, and each briefing says which is which.
- Every mission must be winnable by the slow automatic pilot without boost, and earn three stars with the perfect one.
- Three stars need boost and a good line.
- The hard version has smaller gates, a shorter clock and more rocks. It must earn three stars with the perfect pilot in a fully upgraded ship.
- To add a mission, add an entry to `MISSIONS` and a course to `courseFor`; the tests then fly it.

## To the Moon

A slower kind of play: think, commit, then one tense moment. It uses real orbital motion, unlike the missions.

1. **Plan.** Two sliders, where to start and how hard to push. The line and one sentence answer at once: too weak, too early, too late, a hit, or a good pass.
2. **Coast.** Three to four days pass in about half a minute.
3. **Brake.** Hold one key when lowest over the Moon, until the path closes. Too short and the ship flies past; too long and it falls.

- The first plan misses on purpose. Any plan can be flown, because a failure explains more than a disabled button.
- Stars are for fuel left: one for orbit, two for 0.5 km/s, three for 0.7 km/s. A gentle start and a low pass save fuel, as in reality.
- It earns 100 points for orbit and 50 per star, 50 for reaching the Moon and 20 for trying. It is open from the start and its stars count towards missions.
- An automatic pilot with half a second of delay earns three stars with a good plan.

## Points, stars and the ship

Two rewards with separate jobs, so that neither has to be explained twice.

- **Points** pay for upgrades. Every flight earns them, also a lost one: 10 per gate and near miss, 50 for finishing, 50 per star, double in hard. Playing more always helps.
- **Stars** open things: missions at 1, 2, 3, 5 and 7 stars, paints at 5, 10, 18 and 28, and a mission's hard version at two stars in it. Only flying better earns them.

| Upgrade | Effect per level, three levels |
| --- | --- |
| Engine | 6% faster |
| Battery | 30% longer boost, 20% faster recharge |
| Steering | Follows the nose 20% more tightly |
| Armour | Survives one more hit by rock or ice; 17% less radiation |

- Levels cost 200, 600 and 1200 points. The first is affordable after about two finished flights.
- Two stars in each mission are enough to open every next one. Three stars in a normal mission never need an upgrade.
- An upgrade must never make a slow player worse. The ground stays fatal at any armour level.
- Points are only earned by playing. They are not for sale.

## Race and replay

- The fastest finished flight of each mission is the rival. It is always within the player's reach, which no fixed opponent is.
- The ghost is on by default and can be switched off in the briefing. Its position is true, its size is not: a real ship would be invisible over hundreds of kilometres. The briefing says so.
- Gates show time ahead or behind, because a ghost behind the player cannot be seen.
- Replay is offered after a win and after a crash, and earns nothing.

## Rules for every feature

- Say what is real, calculated or invented, where the player sees it.
- Prefer one working feature to several stubs. No button without a function.
- Difficulty changes assistance and consequences, never the underlying facts.
- Reward understanding over repetition.
