# Rescue Protocol — living engineering world (proposal)

Preserve the single-player training campaign. Build an original cooperative engineering world instead of copying an existing city-building game.

- Phase 1: a shared station for 2–8 invited players; join/leave without losing progress. Roles: software engineer, systems operator, rescue engineer; synchronize positions, incidents and verified repairs. Server-authoritative game simulation; rejoining recovers the last valid world state.
- Phase 2: persistent districts (hospital, orbital station, city utilities, satellite network, factories). Players recover supplies, build modules, maintain infrastructure, defend fictional systems via safe repair tasks, rescue NPCs and contribute validated engineering blueprints. Shared inventories and virtual earned credits with atomic transactions. No real-money trading initially.
- Phase 3: regional shards, mission instances and shared construction hubs; versioned content templates and reviewed community missions; scheduled events and procedural variations that satisfy reachability, difficulty, educational correctness and safety checks. Inactive regions advance through low-cost state summaries rather than full-time rendering.
- Phase 4: optional moderated public access, reporting, accessibility, safe multiplayer permissions, backups and recovery, abuse detection, and a capped infrastructure budget.

Server validates interactions and inventory; clients render the world, predict movement and reconcile to server snapshots. Persist world changes and player progression with an event log and snapshots. Keep educational AI simulations fictional and isolated, with no live-system disruption or real-world offensive tooling. Human oversight is a central game mechanic.

Release gates: cooperative reconnect and duplicate transaction tests; mission consistency; progression and world persistence; mobile bandwidth and frame-time checks; moderation and privacy review. Start with one playable shared room before scaling. Infinite content is an extensible content system, not literally infinite compute.
