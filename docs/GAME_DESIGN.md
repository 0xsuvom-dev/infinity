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

Short flights that test skill, open from the first click. The loop is: fly, fail, try again within a second, improve the time, earn stars.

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
- Three stars need boost and a good line. All missions are open from the start.
- To add a mission, add an entry to `MISSIONS` and a course to `courseFor`; the tests then fly it.

## Rules for every feature

- Say what is real, calculated or invented, where the player sees it.
- Prefer one working feature to several stubs. No button without a function.
- Difficulty changes assistance and consequences, never the underlying facts.
- Reward understanding over repetition.
