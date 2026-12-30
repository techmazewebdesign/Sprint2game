# AI Pipeline Rescue — Sprint 2 (all five levels)

A learning game built from the Sprint 2 material. A question enters the pipeline and
flows through it as a current. Every station is a step from the roadmap and every fault
is a keyword going wrong. Find the leak and the leftover, pick the right tool, fix the
cause, prove it, and open the deploy gate. There are no app scenarios.

Includes the practice pipe and all five numbered levels: LangChain chains, RAG foundations, RAG integration, RAG evaluation, and function calling. Pick from 90 authored training questions, repair faults, answer reviews, rerun and evaluate. The Question Library includes searchable model answers, random missions, a randomized exam with missed-question retries, and per-question progress saved locally. Custom missions use a learner-supplied reference answer, not live AI generation. The questions are practice content, not an official exam bank. Solo only; the simulation does not call real AI services or tools. Touch controls and a flat-view fallback are available.

## The 3D worlds

Six original worlds use different routes and machinery: a training dock, assembly factory, vertical knowledge archive, search transit network, evaluation observatory, and tool-control vault. A concept exhibit is selected from the current question and placed at the relevant station. Complete the interactive checkpoint, then repair and evaluate the pipeline to deploy. The factory uses an ordering puzzle; the archive uses evidence selection; transit uses routing; evaluation uses score calibration and answer auditing; the vault uses response authorization. Route previews use real navigation geometry.

## Controls and shared simulation

The play screen is a real 3D environment (Three.js r128, bundled in client/vendor):
glass pipes with blue and gold rings, curved elbows, hub junctions, walkways inside the
pipes, three floors, a ladder, a lift, moving water, a spraying leak, a leftover lump,
valves and a deploy gate. Each level's shape is data (`layout` in data/missions.js).

- Move: W A S D or arrow keys; on a touch screen, the stick. Drag to turn the camera (Q and R also turn it).
- Use a ladder, the lift, a fault or the gate: E, Space, or the yellow button.
- Inside a tunnel the camera closes in and lines up with the pipe; opening a fault moves it to a close-up.
- "View" button or M: follow, high (looking down from above the pipes) and map. Scroll or + and − to zoom. Anything solid between the camera and the engineer turns see-through.
- Difficulty is chosen on the level card: Junior, Mid, Senior, Incident. It changes what mistakes cost and how much the game points out, never the content.
- If WebGL is not available the game falls back to the flat pipe view; "Use the flat view instead" switches by hand.

client/nav.js holds the walkable network and collision. tests/nav.test.js walks every
connection of every level from the entrance to the gate and back.

## Run it

Needs Node.js 18 or newer. No install step, no dependencies, no network.

    npm start        # then open http://localhost:4173
    npm test         # engine and server tests
    npm run bundle   # builds dist/pipeline-rescue.html, a single-file offline solo version

If the server is not running, the page says "Offline solo mode" and runs the same
rules in the browser.

## Layout

    engine/sim.js      rules: pipeline model, faults, actions, checklist, replay (shared by server and browser)
    data/missions.js   missions, faults, evidence, repairs, review questions, manual cards (content, validated at startup)
    server/server.js   authoritative local server, HTTP API v1, saved games, append-only event log (var/)
    client/            the page: game.js (screens), world3d.js (3D world), nav.js (walkable network and collision)
    tests/             acceptance checks for stage 1

## Rules in force (rule set 0.1.0)

- The server decides; the browser only draws and asks.
- Every message is validated; an invalid one changes nothing.
- An action carries an id and is applied once, however often it is sent.
- Bounded: 4 KB bodies, 30 requests a second, 5 s timeouts, 500 actions a game, 200 saved games.
- The same seed gives the same game, and a game replays from its log to the same state.

### Engineer Academy

The question-first path offers 90 individually authored engineering cases. Each displays its original practice question, a scenario and three action choices; the reference answer and local progress are separate from the optional 3D workshop. Continue all cases without replaying solved tickets, skip any case, replay all, or choose by topic. The ten interactive tools run entirely in the browser: prompt rendering, trace inspection, JSON validation, mock HTTP, chunking, fixture search, cosine similarity, mock uniqueness constraints, metrics, and pricing. They are training tools, not connected services.

### Rescue Protocol adventure

Six original rescue missions with tile navigation, equipment collection, circuit routing, configuration switches, signal alignment, sequence and buffer puzzles, escort objectives, suit energy, and saved checkpoints. The original 90 engineering practice cases and 3D workshops are accessible through Training. The knowledge vault is a standalone local Markdown journal with bidirectional-looking graph links and individual note export compatible with Obsidian; no external vault or sync is connected. The original ambient score is embedded for offline playback. Audio effects use Web Audio. Mission-control instructions are text only, with no synthesized narration. Music starts after interaction and has independent controls. All scenarios are fictional.

### Rescue Protocol camera modes
Explore the six rescue worlds using interactive 3D survey, third-person, or first-person cameras. Switch to the classic 2D map at any time. Tap a ground tile or objective marker to travel, rotate with Q/R or swipe horizontally, and use arrow keys/WASD and E to interact. Camera preference persists locally; WebGL failures fall back to the map. All objectives, mission progress, notes and the 90-case training bank share their existing state.

### Survival campaign (version 2)
Eight original operations span the interview coach (prompt, schema), restaurant (deterministic tools), archive (RAG and source validation), intelligence machine (intake, chunking, embeddings, hybrid retrieval, tool wiring and faithfulness), bridge (safe escalation), clinic (record validation), orbital station (recall and grounded responses), satellite (API payloads and signal delivery). Each uses a different map size and route length; seven types of practical repair interact with the real-time 3D simulation.

Select Junior or Senior, then Easy, Medium or Hard before the campaign. Senior removes route assistance and sequence reference panels and increases repair damage. Easy allows more time and less damage; Hard times every incident. Timers progress during foreground play, including repair dialogs, and pause in mission control, knowledge vault and hidden tabs. Three campaign lives are followed by one ghost life. Damage or a missed deadline restarts the current incident and consumes one life; the fourth failure clears campaign completion. Notes, music settings and the 90-case training bank survive. Existing v1 notes and completion records are retained separately; new v2 campaign begins at the interview studio.

### Physical field work

The eight rescue environments now include moving machinery, collision damage,
interlocked gates and service points that require nearby timed tool use.
Twelve existing tasks are rendered as in-world repairs, with field routes,
relay panels and physical alignment. The original 90 training cases remain
available independently of the campaign. Junior navigation can guide the
engineer; Senior clearance requires manual exploration.

### Expedition and workshop

Nineteen optional salvage and auxiliary rescue discoveries in the eight facilities
reward credits only after successful extraction. The workshop offers a precision
driver, suit armor and survey lamp; upgrades persist through the current campaign.
Textured deck and steel surfaces, close-camera lighting and orbital pressure
bulkheads improve the original 3D geometry. Hold directional controls to walk
continuously between grid sectors; tap navigation remains available. The original
90 training cases and mandatory campaign objectives remain unchanged.

### Free movement and extended campaign

The live 3D engineer now uses sub-tile continuous coordinates, diagonal movement,
swept circle collision with sliding, analog touch joystick, held-key movement
and drag-to-look camera control. Tap guidance routes over the original facility
layout without snapping between waypoints. The navigation layout and optional
2D map retain sectors; direct controls no longer require grid steps.

Two additional sites, Hadal and Tempest, introduce pressure-habitat rescue and
turbine shutdown, including analog load balancing with timed verification. The
ten environments have 23 optional discoveries. Existing saved successful
eight-mission campaigns unlock the new incidents; all 90 training cases remain.
The graphical update adds original reflected-metal material maps and underwater
and mountain-generator scenery. The source remains original stylized 3D rather
than photorealistic scans.

### Deep field expedition

All ten facilities have connected service annexes, adding about 36% to the
combined map footprint while preserving the original coordinates and progression.
Twenty solid machine assemblies (pump, motor, exchanger, tank and rack variants)
have machined flanges, bolts, fins, instrumentation, original 512px surface
textures and contact shadows. Each facility contains two possible emergency
faults. One is selected per deployment and activates at a variable time when
reachable, with difficulty-scaled deadlines. Contain it by reaching the amber
service panel and holding the tool in range, or risk suit damage on timeout.
There are 43 optional discoveries. Two additional credits are earned for an
emergency containment. Existing saved missions are migrated on resume.
The 3D models and material maps are procedural original assets, not photographic
scans. Mobile rendering remains deliberately lightweight.

### Field Camera Edition
Third-person and survey views now follow the engineer, with adjustable
elevation and zoom rather than a static whole-facility composition. Survey
and third person use cutaway walls; first person retains enclosed interiors.
Drag to orbit/tilt, pinch or use +/- to zoom, and use Center to reset.
The live minimap shows the engineer, active system markers, gates, rescue
beacons, exit and the planned route; Full map fits the entire facility, and
the local map supports drag-to-pan and tap-to-navigate. Movement controls stay
ahead of emergency panels on small screens. All ten machine cores have
expanded layouts and the articulated engineer and rescue crew use an original
fabric, joint and helmet material atlas. A redundant pressure crisis requires
a second repair at the backup relay. Mobile rendering preserves batching,
updates maps at a lower rate, and adapts resolution to actual frame times.

### Rescue Operations Edition
Mobile uses textured lightweight lighting for large machine surfaces while
retaining original suit textures, cinematic panel textures and desktop PBR.
Rigid character subparts, overhead structures, and static machinery batches
are merged to reduce GPU submissions, and meters update at a slower cadence.
The adaptive renderer preserves the camera while reducing resolution when
needed. The rescue engineer now visibly operates a service tool while working;
trapped crew crouch and escorted crew move their articulated limbs.
A randomized sensor-drift emergency requires a local dial calibration within
the difficulty-specific tolerance, a timed lock-in, travel to a second backup
relay and verification. Successful rescues are recorded in the knowledge vault.
The 90-case training bank and existing life, difficulty and upgrade systems
remain unchanged.

## Adventure HUD
Deploy or resume a rescue to enter the full-viewport adventure by default. The HUD recommends the next available task, its direction and distance, and shows the relevant controls at the repair station. Junior engineers can tap Navigate; seniors can use the minimap or full facility map and explore independently. Details returns to the expanded mission dashboard without resetting movement, repairs, or the clock. Enter adventure returns to immersive play. Camera offers the available perspectives and Tools exposes the field controls. Native browser fullscreen depends on device support; iPhone uses a full-viewport layout. The minimap highlights the recommended target with a light ring. Guidance is not a restriction: alternate routes, discoveries and repair methods remain available.

## Complete learning campaign (available curriculum)
The campaign now contains 13 missions: foundations (2), evidence and systems (8), and autonomous agents (3). The original 90 practice cases remain available in the training center. The new missions contain 19 playable engineering objectives and append to existing mission IDs, so prior campaign progress is preserved. Echo teaches observation-driven ReAct decisions, tracing, bounded retries and unknown outcomes; Nexus teaches graph state, conditional routing, MCP schema validation, agentic retrieval and approval gates; Horizon teaches independent worker roles, model routing, parallel timing, note freshness, duplicate handling, budgets and reconciliation. The worker A and worker B checks can be done in either order; both are required before the memory gate. All tools and agents here are fictional offline simulations, not live API calls. Topics are based on the available Sprints 1–3 personal study roadmap and the learner's specified LangGraph/MCP practice; they are not a verified exhaustive institutional syllabus. New curriculum chapters can be appended as additional mission records and scene definitions.

## Asteria Colony cooperative pilot
Open **Join online colony** or append `?mode=coop` to the hosted game URL. The separate 3D pilot supports up to eight connected engineers, role-labelled anonymous identities, rejoining with a device-local session, shared world state, physical proximity checks, two-stage repair contributions, four construction blueprints, a shared virtual-credit treasury, recurring rescue incidents, and eastward expansion. Tap floor to move; tap a failed machine and operate within reach. Use Choose build site to select a nearby tile without moving onto it. No voice/chat, real money, external AI calls, or personal account information. The original 13-mission campaign is unchanged.
The server uses a dedicated SQLite-backed Durable Object (single pilot station), validates actions and bounded positions, and persists the shared state. Prototype uses periodic snapshots, not low-latency multiplayer networking. Local tests cover two players, shared costs, duplicate action sequences, position restrictions, eight-seat limit and reconnect. Pilot limits: 32 machines, width 36 sectors, 128 retained anonymous engineers (inactive sessions pruned after seven days), 20,000 accepted room requests/day. Existing cloud account billing is not readable through the current connection; no paid plan or subscription was enabled. App-level limits are not a provider billing guarantee. Cloud endpoint /world accepts bounded JSON actions, /health reports basic service. Future: multiple isolated rooms, accounts, moderation, more detailed character models, WebSocket synchronization, and broader performance tests.

## Asteria City Edition (multiplayer world schema v2)
The existing station state is migrated in place: prior machines, rescue progress, shared treasury, identity and coordinates are retained. The colony supports up to 64 structures, 64 × 32 sectors, 8 simultaneous engineers, and two-direction frontier expansion. Ten blueprints include privately owned workshops and headquarters, public residential towers, hospitals, transit hubs, and city halls. City halls establish named districts after housing exists. Each engineer has a personal virtual-credit wallet (10 starter credits), can found one automatically named company, build privately with personal funds, manufacture two parts per production cycle from their own nearby workshop, list parts, purchase another engineer's offer, cancel their own offer, or install parts on failed infrastructure. Listing escrows stock; purchase atomically transfers the complete offer and credits. Company owners and market sellers retain records after inactivity; unowned, unlisted inactive identities remain subject to the pilot pruning policy. All currencies are fictional; no purchases or cash withdrawals. Existing pilot limits and shared cloud backend remain; no new paid service.
Mobile renderer batches all detailed static building geometry into one draw call, merges engineer models, uses a procedural industrial ground texture and adaptive pixel budget. Three.js perspective follows the player; Overview fits the entire district, Rotate provides alternate angles. QA: 185 automated tests passed; iPhone 13 mini simulator 375×621 live starter world and an isolated synthetic 64-building/eight-player fixture each measured five successive one-second samples at 60 FPS. This is rendering QA, not an eight-device load test or physical-phone guarantee.

### Intercity network (world v3)
The persistent colony expands without resetting existing players, inventory, companies or buildings. Three initial city hubs are connected by transit routes. Build additional hubs and commission connections, travel between connected hubs, transport cargo, and produce/trade ore, energy, food and manufactured parts. Six professions specialize in systems, rescue, construction, industry, logistics and research. The world may grow to 80 × 40 cells with 96 structures; the pilot retains its eight-player limit. Transit is an authoritative hub-to-hub action, with animated visual vehicles. The original procedural 3D assets are optimized through static batching and adaptive rendering rather than full photographic geometry.

### Urban rescue (world v4)
Existing persistent cities gain population, food and energy reserves, civilian shelter counts, and bounded city emergencies generated during online activity. Housing increases population; freight replenishes city reserves. Enter nearby structures, walk through equipment aisles, reach the console, restore a fault or complete a two-stage civilian emergency, then exit at the entrance. Online transit hubs offer a steerable ground rover or low-altitude spacecraft; server movement checks enforce ground collisions and safe landing. The interior and vehicle geometry is original procedural art, with a limited number of ambient civilian models for mobile performance. The spaceship is currently local flight over the colony, not orbital physics. No reset of the v3 world. Tested with 191 automated tests and iPhone 13 mini simulator against the live API plus an isolated 96-building fixture using the actual world rules.

### Planetary network (world v5)
Asteria persists unchanged and is connected to Meridian Orbital, Kestrel (desert planet), Nereid (ice planet), and Echo Array (satellite). Each sector has its own persistent map, infrastructure, local players, crew, district populations and emergency state; companies, player balances, treasury and resource marketplace remain shared. Launch and land at connected operational transit hubs. Local export terminals sell two region-specific resource units, while interplanetary freight consumes inventory and pays only after delivery at the booked destination. Planet travel is a server-authoritative map transition, not continuous orbital physics. Human NPCs use bounded server-generated role and emergency-response behaviors, not external LLM calls. Regional terrain, lighting cues and orbital sky textures are original procedural visuals. Eight-player pilot limit unchanged. 194 automated tests cover migrations, isolation, transport, freight and NPC emergency behavior.

### Frontier expansion (world v6)
Continuous navigable flight is server-authoritative: launch at an operational spaceport, steer by tapping the space scene or selecting a course, hold position, and dock within range of a connected beacon. Flight coordinates survive reconnect; prior clients retain the legacy fast-trip action for compatibility. Company owners can found named playable orbital stations and frontier planets using shared treasury credits plus two manufactured parts. The shared universe is capped at twelve sectors for the pilot. NPCs have individual names, bounded event memories, needs, experience and rule-based goals that respond to incidents; their positions and memories persist. The active-player cap is sixteen, with the original 20,000 daily request limit and a longer idle sync interval; this is not a production-scale MMO benchmark. Flight visuals use original procedural textured sphere geometry, orbital models, and lightweight rendering. No external language model calls required.

### Living society and economy (world v7)
NPCs retain personal goals, memories, needs, ambitions, experience and up to four social relationships. Encounters change affinity and create shared memories; emergencies override ordinary goals. Company owners can transfer game credits into a separate account and explicitly enable or pause automated production. Every bounded 30-second economic cycle during online activity, operational company facilities manufacture resources, select connected city buyers, and dispatch shipments with delivery time and finite city purchasing budgets. No automatic charge to personal wallets, no real-money economy, no offline catch-up or scheduled external model calls. Pilots can hold position and enter the ship cabin, walk through the propulsion bay, cargo deck and cockpit, inspect three systems and return to flight controls. The 3D cabin uses original batched geometry, detailed panels and a star-facing window. Pilot capacity is 24 simultaneous sessions; the original daily request cap remains. Physical iPhone and actual concurrent-player network load tests are still required.

### Academy and robotics (world v8)
Households have persistent members and student education progress, with operational academies enabling learning. Citizens retain education and career tiers alongside ambitions and relationships. In-game maintenance robots use strictly bounded three-step programs (survey, repair, patrol), move toward local targets, consume battery charge for repairs, and can be paused or recharged with energy. Context-sensitive game assistants give guidance from the player's current world state, without external services or model calls. The factory designer chooses a production module and compact/industrial configuration, applied to newly built owned factories; spacecraft designs choose chassis and paint, with bounded flight speed differences and distinct geometry. The pilot allows 32 active sessions; the original request cap remains. Educational and economic simulations advance through online activity.

## Blackout on Asteria — focused playable rescue episode

Default landing page (or `?mode=mission`): a local, real-time third-person rescue episode with continuous WASD/arrow-key or touch joystick movement, collisions, drag-to-look camera, optional first-person view, minimap, interaction prompts and oxygen reserve timer. Restore the power bus using the isolation → backup → validation sequence, hold the oxygen regulator, locate the crew member, escort them to the evacuation airlock. Completion is recorded locally. No multiplayer data is changed by this mode.

Original procedural station interior (textured floor and wall panels, service racks, tanks, pipes, lighting, observation viewport, articulated suits) uses static and avatar instancing to limit draw calls. The mobile renderer adapts quality; it is not photorealistic and physical-device performance is not certified.

Existing multiplayer: `?mode=coop` (unchanged); previous adventure/learning modes: `?mode=legacy`. No new backend, external services or paid credits.

Regression: `npm test` (including six mission rules tests); `npm run bundle`. The iPhone Safari simulator harness is `tests/blackout-ios-qa.html` (serve the parent folder and copy the harness there, as in previous mobile QA). It drives keyboard and touch events, camera drag / toggle, pause, map, wrong and correct circuit sequences, hold-to-regulate, crew escort and evacuation without directly modifying the game state.

### Blackout — hands-on field service update
The older button-based power and oxygen challenge has been replaced by a single-canvas 3D service view. Physically drag the isolator lever, seat and rotate the driver, extract the failed cartridge, insert a replacement and attach the diagnostic probe; then fit the wrench and rotate the oxygen regulator. Invalid drops do not advance the repair. All interactions operate on fictional equipment; this is not a real-world electrical or life-support procedure.

The engineer and crew now have articulated elbows/knees, alternating gait and a subtle body bob, modeled suit accessories, oxygen cylinders, tool pouch, fabric surfaces, and increased material/lighting detail. The service scene reuses the deck WebGL renderer, with separate geometry disposal on exit. The old multiplayer world and educational adventure modes are unchanged.

`tests/blackout-ios-qa.html` drives the complete mission using synthetic mouse/touch pointer events projected onto the visible 3D geometry. It checks wrong placement, the six power steps, wrench fitting/rotation, movement, camera, escort and evacuation. `npm test`: 210 tests. Simulator frame-rate samples are not a physical-device guarantee.
