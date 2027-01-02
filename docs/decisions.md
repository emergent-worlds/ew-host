# Decisions: ew-host

## 2027-01-02: 1.36, a new Reality starts with version 3 of the pack, its four modules and the structures of today

**Decision.** `STANDARD_START` names `narrative-protagonist` `^3`, `atlas`, `icons`, `pictures` and `sounds-of-places` `^1`, the structures that those name and today's counterparts of the workshop structures (`^2`), and as setups the files of the rows that those cannot do without (`STANDARD_ROWS`). No template file of the earlier set is named. `startingRows` finds the files for a set that somebody names, and `playedWithRange` says which major of the pack an existing Reality is played with. A Reality made like an earlier one stays on the earlier set. No message of the contract changes.

**Rationale.** Command-center #575. A new Reality would otherwise be the earlier version. The list of rows is written here so that making a Reality asks the platform nothing; a test holds it to the structures where their checkout lies beside.

**Alternatives.** Finding the rows as the Reality is made: about ninety requests each time.

## 2027-01-02: 1.34, an answer that names a number which is shown nowhere is asked for once more

**Decision.** Where a part that is to name a thing holds a number that was not shown, the call is put a second time in the same conversation, with what was wrong, and then what there is is taken. A name in words that nobody here has is left out, as before. What several rows of a Reality show under one title stands under it once (command-center #575).

**Rationale.** Such a number was left out without a word. In a played scene the one to whom something was whispered was named so, and the whisper reached whoever was there.

**Alternatives.** Leaving it to the call's own tries: only a part that has to be there counts as lacking, and whom a line is for is none.

## 2027-01-01: 1.33, the running label is read from whoever runs the Reality

**Decision.** The engine socket's call `label` without a text answers the running Reality's label as it stands (`readLabel`). Whoever puts something in or takes it out reads it there and not in the last save.

**Rationale.** Command-center #575. A person and their assistant can have one Reality open together, and each changes what it uses. The last save does not hold what the other did a moment ago, and a label written from it would take the other's module out of what the Reality uses while its things stand there.

**Alternatives.** Sending only the change, which the server would then have to know how to make. Saving before each change: the assistant beside a person does not save their play.

## 2027-01-01: 1.32, a module goes into a Reality that is open

**Decision.** Nothing a page is sent changes, so the contract stays 1.22. The engine socket has a call `label`, by which the host writes the running Reality's label; whoever answers holds it to `labelChange`, which lets through what the Reality uses and nothing else. A call `module` reaches the engine in the rights of a module that the Reality uses, apart from `raw`, whose `as` names a tunnel. `play/fillers.ts` finds which modules fill the places of a page (`fillersOf`), for any pack and in the order that a person chose, and which hosts the page and its modules ask to reach (`pageNetwork`). A page that keeps files may read the label and no longer write it. `personWord` makes the word by which a page knows who is playing, and a session's server tells it with the admission (`onPerson`), as it tells an answer while it is written (`onSaid`). `PageSpeed` sets the clock's speed back when a page is closed while it hurries time.

**Rationale.** Command-center #575. A module of content is put in while the Reality runs, and has to be named among what it uses, so that it is credited and there when it is opened again. Each host would else have found the fillers in a way of its own.

**Alternatives.** Letting `write` write the label: a pack may keep files under any prefix, and its page would then have changed what the Reality uses. Changing the label with the platform once the Reality is closed: what was put in would stand there with no name until then. Naming a module by `as`, or by a field of `raw`: a tunnel and a module may have one name and not the same rights, and a server that does not know the field would have answered with the agent's. A person's word made with a secret of the platform's: every device would have to ask for it, and it would change with the secret.

## 2027-01-01: An answer is read as a model writes it, whole or not at all

**Decision.** `readObject` reads what is nearly JSON: a word without quotes, `nothing` as null, a quote within a text, a comma too many. It takes the first object that holds a part of the call, and never one that stands inside of another that could not be read. What breaks off is unread, and the call asks again by its own rules (command-center #575).

**Alternatives.** Strict JSON with the next inner object as a way out, which took one deed of a line for the whole line and counted the line as read; a provider's own form for structured answers, which not every provider has.

**Rationale.** The quick models write a bare `nothing` where a part may hold nothing. Two of 26 lines in five played scenes were lost by it without a word.

## 2027-01-01: 1.25, a call by which something is built

**Decision.** A call that carries `ew:builds` is put with `builds`, and whoever answers it has to have the engine's own means: an assistant that holds its seat, or an agent with tools. Where there is neither, it is refused with `cannot`, and the wish that it was about stays.

**Rationale.** Command-center #575, and the founder on 2027-01-01: new kinds of things have to be able to come up as time goes on. A model that is only asked would say that it had made one.

## 2027-01-01: 1.24, a call that is answered with a file

**Decision.** A call that carries `ew:makes_picture` is put with what is to be made (`ModelAsk.makes`: an image, a sound or a voice, its style and size), and with the words of the call and what it shows alone. Whoever answers puts the file into the Reality and gives its path as the part `file`. A refusal with the code `cannot` says that nobody here could ever answer such a call, and it is not asked again.

**Rationale.** Command-center #575. Pictures were a module of one pack that asked a model from the page, and the Reality knew nothing of them. They now stand in the Reality (structure `ew:picture`), and are made by whatever runs it.

**Alternatives.** A runner of its own for pictures: everything else about them, when they are made, for whom, how often and what becomes of a failure, is a call's.

## 2027-01-01: 1.23, looks ahead that stand in the Reality

**Decision.** `play/forecasts.ts` holds `ForecastRunner`, which carries out the looks ahead that a Reality keeps as data (structure `ew:forecast`): it runs as many copies as are asked for, with what is to be different and without, reads each with one question that is always the same, files each as it came out, and says how far it got or why it could not. It runs with no page open, one look ahead at a time, and never one twice.

**Rationale.** Command-center #575. What is likely to come was told by the earlier page, which counted the copies itself and knew what it was asking. A Reality can now ask, and whoever is in it can be told, with any pack or none.

**Alternatives.** Running one again that was broken off: part of its copies may be filed already, and they would be counted twice.

## 2027-01-01: 1.22, what becomes of a module's content in a Reality

**Decision.** `content-life.ts` says what stands of each module (`modulesStanding`), what taking one out would take and what the rest of the Reality has come to hold on to of it (`takingOut`, `takeOut`), and what a later version brings (`renewing`): a value that is still as the module had it takes the new one, one that the Reality has changed stays and is told of, and what the later version no longer holds stays until a person says otherwise. `contentFrom` makes a module's content out of a part of a Reality; what it is tied to outside becomes an open end. A moment in content is written from the time it is put in (`@now-15768000`). The record of a module is linked to what its open ends were fastened to (`ew:fastened_to`).

**Rationale.** Command-center #575: a module is finished, goes into a Reality and comes out again whole, and what it brought lives there in between.

**Alternatives.** Undoing the putting-in, which would take back everything that happened since. Overwriting with the later version, which would take from a person what they had lived through.

## 2027-01-01: contract 1.22, a page can ask who is playing

**Decision.** `person.who` answers with `{ id, name? }`. `id` is a word that the host makes for this person in this Reality: the same on every device and after every pause, another one in every other Reality, and no account id. `name` is what the others at the table see. A host that cannot say refuses, and the page's own `person()` gives null there and from an older host.

**Rationale.** Command-center #575: who sits in a seat is kept in the Reality (`ew:participant.holder`), so that somebody who comes back has their seat again, with what they left open and what they have read. A page could only make up a key and keep it in its own preferences, which another device does not have.

**Alternatives.** The account id, which would let two Realities' makers find out that one person plays in both. The name alone, which a person can change.

## 2027-01-01: 1.21, modules that bring content, and slots of any pack

**Decision.** A module may bring content, with code or without: `content.json`, and more files under `content/`, hold things and links under names of their own, and the open ends by which they are fastened to what is there (`readContent`, `contentSetup`). It is put in as one setup, each thing linked to a record of the module. A slot may carry a version (`gives: [{ name, version }]`), and a module then fills it in any pack by name and version, with no giver. The host finds who fills a slot and keeps what the person chose (`modules.fillers`, `modules.choose`), a module's change can be made in its own name (`engine.request` with `as`), and the text of an answer to a call that stands in the Reality reaches the page as it is written (`call.said`).

**Rationale.** Command-center #575, and the founder on 2027-01-01: a module is something finished, which may be a character, a town, a surface, or what brings another engine in, and packs are surfaces that can be exchanged. Until now a module was one script for one slot of one named pack, and could not bring a single thing into a Reality.

**Alternatives.** Content as a structure's starting rows: a structure is a template that a Reality fills in, and its rows can name nothing outside their file. Slots named by convention and no version: a pack that calls its map otherwise would have broken every map.

## 2027-01-01: calls to a model that stand in the Reality

**Decision.** `play/calls.ts` holds `CallRunner`, which carries out the calls that a Reality keeps as data (structure `ew:call`): it takes up what is ready, puts the call's own questions to the engine and its words before a model or whoever holds the seat, and files the answer as its parts. It knows the kinds of `ew:call` and `ew:briefing` alone. The Reality's own rules decide when a call is made and what becomes of an answer. It runs with no page open, and needs no pack.

**Rationale.** Command-center #575, and the founder on 2027-01-01: calls to a model are an option that a structure gives, and a Reality without a page has to be able to have them. Until now a call was declared in a pack's contract, its words lay in the pack's folder, and the model filed requests under grants. A Reality without that pack had none, and nothing in the Pleroma told of them.

**Alternatives.** Letting the model file every change itself, as the tunnels of a pack do. It named things that were not there and filed half of a change, and each pack had to write its grants. Here an answer can name only what was shown, and a call that is to do more says so (`may_file`). Tunnels of a contract stay as they are for the Realities that use them.

## 2026-12-31: a Reality's own chances, and three faults said where they arise

**Decision.** `startFiles` gives each new Reality a seed of its own (`newSeed`, 1,000 or more), unless its start names one. `markOf` names a slot that a module fills and its giver, whose slots were read (`MarkContext.gives`), does not give; `slotsNotGiven` says the same by itself. `readStructure` refuses a default of another type than its field, or outside its field's bounds. The `host.js` a new page is given asks a query once before it subscribes to it, so that a faulty one is refused with its reason.

**Rationale.** Command-center #575. Every Reality had seed 1, so two made alike took the same course, and the first copy a preview runs has seed 1 too: it showed what was to come and passed for a chance. A module that filled a slot written wrong was loaded and never shown, and no check said so. A default out of bounds was refused only as the structure was loaded, as a saved Reality that could not be read. A page that watched a faulty query heard nothing.

**Alternatives.** Refusing the subscription itself in `EngineRelay`, which was tried the same day and taken back before any release: the standard pack subscribes to kinds a Reality may lack and draws no menu once one is refused. Refusing a module with a wrong slot, which would close a Reality that has one and otherwise plays; giving preview copies seeds by lot, which would make the same preview answer differently each time it is asked.

## 2026-12-31: what writing the docs found in an item's first files and its check

**Decision.** An item begins at 1.0.0 (`STARTING_VERSION`). The `host.js` a new pack is given follows the clock where it asks for ticks, gives a refusal with its code, ends a subscription, and reads and writes files, the player's settings, a value's history and changes of display. The item check refuses a default the engine would refuse (one with no type), takes a migration that names another structure, and names a script written in the page, which the page's policy blocks.

**Rationale.** Command-center #575. An item keeps to the series of its version, so one begun at 0.1.0 could never have a second minor version. A page whose code only called `onTick` never heard a tick, since the live feed opens with the first subscription. A structure with a plain default was saved and then could not be loaded, and an inline script was saved and then never ran.

**Alternatives.** Opening the live feed for every page, in the relay, which needs the session servers released and holds a socket for pages that never listen; letting an item leave its series, which would close every Reality that uses it.

## 2026-12-31: a structure may say what one should have

**Decision.** A structure's folder may hold `checks.json`: a list of `{ "says", "ask" }`, each a whole sentence on what one should have and a question in the rule language whose every answer falls short of it (`readChecks`, `CHECKS_FILE`). `checkItem` reads its form; whether a question compiles is the engine's to say.

**Rationale.** Command-center #575, step A2. The assistant held a check of its own for the company's structures, which no structure of anyone else could have. The founder, 2026-12-31: guidance on a structure belongs with the structure, since structures will change and other people will have better ones.

**Alternatives.** Rules of the engine that raise an error, which run in every world at every moment and cannot say that a thing is only incomplete; reading the guide's text, which an assistant still does where there are no checks.

## 2026-12-31: what an item goes well with

**Decision.** `manifest.json` may hold `goes_with`: other items its maker recommends beside it, each with a reason of one line. It asks for nothing and no resolution reads it. What an item cannot do without stays in `uses` and `structures`. A manifest without it reads as before, with no field added.

**Rationale.** Command-center #575: an item's page is to say what it relies on and what it goes well with, each leading to that item, and the second is the uploader's to set. The first was in the label already.

**Alternatives.** A field of the listing alone, which an assistant reading the folder would not see and a copy would lose; reading it out of the guide's text, which is a guess.

## 2026-12-28: a module, a pack or a structure checked as it is written

**Decision.** `item-check.ts` checks an item's manifest, contract or structure file, every file they name, and that each script reads as a module, and says the file and the line of what is wrong; it runs nothing. `item-start.ts` gives an item's first files, whole and working. A pack's page is given `host.js`, about thirty lines that speak contract 1.0, so that a page can be written by hand with no build step.

**Rationale.** Command-center #575, gap A2: a person's assistant could change a Reality's own page and not make a module or a pack. An assistant writes files and cannot bundle, so what it writes has to run as it stands.

**Alternatives.** The bundled page library (106 KB) copied into every pack, which no one could read or change; a build step on the platform, a machine to run and to guard for what a browser already does.

## 2026-12-28: a new Reality's first files, written in one place

**Decision.** `start.ts` writes the manifest and the engine's start file of a new Reality from one of four choices: the standard set, nothing, a set someone names, or like a Reality that exists (its structures as they stand, its first-party templates, pack and modules, and none of its contents). A structure found only inside that Reality is carried whole as one of the new one's `local_structures`.

**Rationale.** Command-center #575, gap A1: every new Reality was given 18 structures, two sets of templates and the standard pack, from two copies of one list, in the App and in the connector. The founder's word: "It shouldn't auto give like however many structures we consider the default".

**Alternatives.** The platform writing the files, a further route for what is two small files; copying the Reality and emptying it, which cannot tell its setup from its contents.

## 2026-12-28: 1.19, whom a line to a tunnel is for

**Decision.** A page's message to a tunnel may carry `about`: the id, and the name as shown, of the one thing of the world the tunnel speaks for in it. The page host passes it to the tunnel's run. It is sent only to a host that speaks 1.19, since an older one refuses a message with a field it does not know.

**Rationale.** Command-center #894: a person's own assistant can hold a seat of the world while they play. A pack's `character` speaks for every person in turn, so holding it is holding everyone; to be one of them, a line has to say whom it is for outside its words.

**Alternatives.** Reading the person from the bracketed note in the line, which ties the host to one pack's wording; a tunnel for each person, which a pack cannot declare ahead of play.

## 2026-12-26: 1.18, the page host's host-neutral part as `@emergent-worlds/host/play`

**Decision.** The part of the App's engine 2 page host that does not draw is moved here as the subpath `./play`, which the App and the MCP server both mount: the connection to a cloud session's engine (`connectCloudEngine`, `engine2Url`, `pageFolder`, the server's close and saves told as messages, `EngineConnectionFailed`), its return after a drop (`reconnecting`), the bridge to the page (`hostEngine2Page`), the tunnels (`tunnelHandler`, `typedLineCheck`, the Reality's own tunnels, the ledger), a tunnel's requests shaped before they are sent (`shapedEngine`, with the agent's `kindsOf` and `repairCommands` given by the host), the page's files (`pageManifest`, `pageContract`, `pageLayout` over a `FolderReader`), the clock (`ClockHold`, `stopOnOpen`) and, for a host with a bearer credential and no App, the platform's play calls (`planText` on `POST /v1/models/call`, `personTextCheck`, `resolveVersion`, `realityJobs`, `platformFolders`). This package depends on no agent, since the agent depends on it, so a tunnel's run comes in through a `TunnelRunner` the host gives (the agent's `tellTunnel`, `tunnelMemoryOf` and command shaping), generic over the host's engine, model port and turn; a typed line's refusal is the host's own error where it gives one (`refusal`), else `TypedLineRefused`. No message changes, so `HOST_CONTRACT` stays 1.17.0; the package is 1.18.0 for the new subpath (`test/play-1.18.test.ts`).

**Alternatives.** A second host in the MCP server, a second path for every tunnel, check and protection (refused by command-center #894); a package of its own in a new repository, a further pin for every consumer where this repository already holds the contract both hosts speak; the tunnel run itself moved here, which would make this package depend on the agent that depends on it; the App's whole model client moved here (own keys, streamed replies, a check read again), which carries device and sign-in concerns a token host does not have: the App keeps its client behind the same routes, and `planText` is the plan route's plain call.

**Rationale.** Command-center #894 (#817 step 4 item 6b): a person's agent with a connection token opens a Reality directly (ew-agent #126) but could play lines only by driving the App, because the page's host lived in the App.

## 2026-12-26: 1.17, a request that settles

**Decision.** `EngineRequest` may be marked `settle`. The request is then taken at once and the Reality settled with no world time passing: `EngineRelay` posts it to the engine's `POST /api/settle` (emergence-engine-rs 2dcaa97), which applies every request waiting and runs the systems their structures mark to settle until nothing more changes, and answers the engine's report with `settled: true`. A settling request may carry no commands, to settle what already waits; it then leaves the undo of the page's last request as it was. An engine before settling has no such route (404 or 405): the commands, if any, are filed as a plain request and the answer says `settled: false`, so the page lets time run instead. The engine socket carries it as the call `request`, so a server built on `EngineRelay` settles with no code of its own. The page's connection sends a settling request only to a host whose hello reports 1.17, and refuses it with why on an older one. `HOST_CONTRACT` is 1.17.0 (`test/settle-1.17.test.ts`).

**Alternatives.** A message of its own (`engine.settle`) and an `EnginePort.settle`, which every port that wraps the relay (the App's local engine, its reconnecting connection) would have to pass on before a page could settle; a page advancing the clock a tick after each act, as before, which moves world time for every decree or purchase and cannot run while the clock is held.

**Rationale.** Command-center #817 step 4, round eight: structures f0489f3 (#79) mark the systems that carry out acts, record what they made and derive values as settling, so an act filed and settled shows its effect, any refusal and its record in the same turn. A request was the one path every host already carries to the engine.

## 2026-12-19: 1.15 carries a what-if's projection with the terminal agent's reply to play

**Decision.** The reply to `agent.send` may carry `projection` (`AgentProjection`): the change asked about, the ticks asked and each run reached, the span every difference holds as of, why the forecast was cut short where it was, and each difference by its label, without and with the change, in how many runs. The host checks it and sends only these findings, and only to a page whose ready reports 1.15; the preview's rows stay with the terminal.

**Alternatives.** Passing the agent's `ProjectionView` through as it is, which would carry up to sixty rows of raw query answers to every page and give a page no checked shape; a separate message for the projection, which a page would have to match to its reply.

**Rationale.** Command-center #817 run 8, X11, after ew-agent #97 (857e7cd): the pack draws the projection in its feed.

## 2026-12-18: 1.14, a tunnel's calls from the ledger, and a page's undo of its own last change

**Decision.** `TunnelDescription` may carry `ledger`: the tunnel's calls over all time as the platform's ledger groups them (the count, the units they drew, the measured units a call takes, and the first and last call), which the App reads from `GET /v1/realities/{id}/calls` `byJob` (ew-platform `7e1e50e`). A page states each tunnel's cost from it, and multiplies `unitsPerCall` by the calls a long jump will make to state that jump's cost before it runs. A page may send `engine.undo`, with the systems whose answers go with it, and needs the grant to change the engine: the host undoes the page's own last request through its engine port (`EnginePort.undo`), keeping everyone else's changes, and answers whether there was one. `EngineRelay` keeps where the engine's history stood before the folder's last request (`/api/state`'s `entries`) and undoes from there with the engine's `/api/undo` under the folder's requester; the engine socket carries the call `undo` to the server that holds the engine, so a server built on `EngineRelay` answers it with no code of its own. The page's connection gains `undo(systems)`, refused with why on a host before 1.14, which is never sent the message. `HOST_CONTRACT` is 1.14.0 (`test/ledger-undo-1.14.test.ts`).

**Alternatives.** The page computing the inverse of its own last change and requesting it, which cannot put back what a structure's systems did in answer (a map stroke is painted by the extent structure's paint system) and races everyone else's changes; the App's agent connection undoing on the page's behalf, which would undo the agent's own changes in the window too and acts under the wrong requester; the ledger read by the page itself, which cannot reach the platform from its sandbox.

**Rationale.** Command-center #817 run 8: the map module's editing had no undo, and the App gives a page none; the pack's tunnels view and its cost-first estimate need each tunnel's cost, which the platform's ledger now groups (R04, R12).

## 2026-12-13: 1.13.1, a failed message to a tunnel takes away only its own listener

**Decision.** A page keeps one output listener per tunnel, set as each message to that tunnel is sent. When a message fails, its `tell` now removes the tunnel's listener only if it is still the one that message set; a newer message's listener stays and its reply reaches the page. Patch release 1.13.1; nothing in the vocabulary changes.

**Alternatives.** A listener per message, keyed by the message's id, which needs `tunnel.output` to carry the message it answers: a change to the vocabulary for every host and page, left for a minor version if packs need several messages out at once on one tunnel; leaving it to each page to send one message at a time per tunnel, which pack 2.29.3 now does but which every other page would have to learn.

**Rationale.** In command-center #817 run 7 (2026-12-12), a line typed in Salt Harbor was never answered: a character's reaction was still out on the character tunnel when the line was sent, the App stopped the older message, and its failure deleted the line's listener, so the reply was made and never shown. The fix belongs here, where the listener is kept.

## 2026-12-12: 1.13, tunnels watched at work and the terminal agent from play

**Decision.** The last part of a tunnel's reply (`tunnel.output` with `done`) may carry `turn`: the model it ran on, the units its calls cost, and each change it asked of the engine with whether it was applied, why not and the change protocol's rule it carried out (`TunnelTurn`); `HostHandlers.tunnelSend`'s `output` takes it as a third argument, and the bridge sends it only to a page whose ready reported 1.13. A page may send `tunnel.describe`, answered by `HostHandlers.tunnelDescribe` with each tunnel it may talk to, its job, model, route and, for a Reality's own tunnel, the pack tunnel whose reach it runs with (`TunnelDescription`). `app.open` may carry `text`, what the terminal agent's input begins with, for the surface `agent` alone. A page may send `agent.send`, a line in system mode or a change the person asks for in play (`mode`), which `HostHandlers.agentSend` gives to the terminal agent in the same chat as the terminal; its reply streams to a page that reported 1.13 as `agent.output`, whose last part carries any decision it asks (`AgentDecision`: the proposal or card it names, its text, kind and answers), and the answer is the whole reply. A page may send `decision.answer` with the proposal or card it answers, the choice (do it, change the plan or never mind for a proposed change, or one of a choice's answers) and any notes, which `HostHandlers.decisionAnswer` gives to the agent. Both agent messages are refused to a folder whose manifest asks for no terminal agent. The page's connection gains `describeTunnels()`, `agent(text, mode, onOutput)` and `answer(proposal, choice, note)`, each refused with why on a host before 1.13, and `open`'s `text`, sent only to a 1.13 host. `HOST_CONTRACT` is 1.13.0 (`test/tunnels-agent-1.13.test.ts`, against a frozen copy of 1.12's vocabulary in `test/fixtures/host-message-1.12.ts`).

**Alternatives.** The page reading a tunnel's turn back from the engine after each reply, which stage M does and which lags the reply by a read and misses a turn the Reality keeps no record of; a tunnel's model read by the page from the platform, which the page cannot reach from its sandbox; the terminal agent reached by opening the terminal with the line, as stage M did, which takes the person out of play and shows the proposed change only in the terminal; engine 1's `agent.ask` and `agent.decide` (contract 0.3) carried over as they were, which stream nothing and answer a card by its id, which a page on engine 2 reads from the Reality's `ew:decision` by the proposal.

**Rationale.** Stages L and N of command-center #688's parity build plan (the #793 audit's themes 1 and 3; #817 M1, M4, M5, M12 and X9): a tunnel's record shows what each call changed and what the engine refused, and its model (FNP and the tunnels section, OPK02b); "change it with the terminal agent" opens the terminal with the tunnel named; a change request in play becomes a proposed change shown first in the feed, and system mode sends lines to the terminal agent over play, the same chat as the terminal (FNP.8, FNP.10; S12 F12.18).

## 2026-12-12: 1.12, the frame of play: a status line, a stop and the preferences notice

**Decision.** A page may send `status.set`, the Reality's status line of at most 140 characters ("day 21, morning, the Quay") with the day it reached, which the bridge hands to `HostHandlers.status` and answers `{ set: true }`; a host without the handler takes it and does nothing. A page may send `tunnel.stop` for one of the tunnels it may talk to; the bridge hands it to `HostHandlers.tunnelStop`, which abandons the run in flight so the `tunnel.send` that asked for it fails as stopped, and answers `{ stopped }`. The host may send `prefs.changed` with the page's preferences when they change outside the page, as when the terminal agent moves a panel for the person (`HostBridge.prefsChanged`). The page's `ready` gains `contract`, the version the page was built on, sent only to a host whose hello reports 1.12 or later; the bridge sends `prefs.changed` only to a page whose ready reported 1.12, so a page before 1.12 is sent nothing outside its vocabulary. The engine socket gains the call `status`, which the session holding a Reality in the cloud keeps for its heartbeat (`ServeOptions.status`, `SocketEngine.status`). The page's connection gains `status(line, day)`, which sends nothing to a host before 1.12, `stop(tunnel)`, which refuses there with why, and `onPrefs`. `HOST_CONTRACT` is 1.12.0 (`test/status-stop-1.12.test.ts`, against a frozen copy of 1.11's vocabulary in `test/fixtures/host-message-1.11.ts`).

**Alternatives.** The status line as part of `meter`, whose counts carry no text by design (#797); a status line the App composes from the engine's clock, which knows neither the calendar's words nor the place the pack's person is at; stopping a reply by closing the page's connection, which loses everything else in flight; a `prefs.changed` sent to every page, which a page before 1.12 refuses (its parser drops the message, but the contract promises an older page nothing outside its vocabulary); or the page polling its preferences, which delays the agent's change by the poll.

**Rationale.** Stage K of command-center #688's parity build plan (the #793 audit's theme 4): the pack supplies the one status line the App shows wherever a Reality is named (the pack matrix's NP2; S3 3.1a), on engine 2 as on engine 1, whose 0.3 port has `status`; STOP abandons a request in flight (OPK16); and a person's layout is moved by asking the terminal agent, which the page takes at once (OPK33).

## 2026-12-12: 1.11, a copy of a saved version

**Decision.** A page's `copy.request` may carry `version`, a saved version of the Reality to copy, which the host hands to `HostHandlers.copy` with the rest of the message; without it the copy is of the Reality as it stands, as before. The host makes the copy credited, as every copy is, and opens it for the person. `HOST_CONTRACT` is 1.11.0. The page's connection gains the argument (`copy(name, folder, version)`) and refuses a version on a host whose hello reports less than 1.11, which would refuse the field as malformed, rather than ask such a host for a copy of the Reality as it stands. Nothing the host sends a page changes, so a page built on 1.10 is unaffected (`test/copy-1.11.test.ts` parses every message a 1.11 host sends against a frozen copy of 1.10's vocabulary).

**Alternatives.** A message of its own for a copy of a save, which duplicates what `copy.request` already is; the page opening the App's saves for the person to find the right one and copy it there, which loses the save the ending or the scene named; or a copy of the Reality as it stands when an older host cannot copy a save, which starts the person somewhere other than they chose.

**Rationale.** Stage H of command-center #688's parity build plan: an ending's recap offers "copy and start", a credited copy started from the save the page names for the ending, and the scene artifacts offer "start a Reality from here", a credited copy of the save named where the scene folded (1.9's `save.request` answers with that version), as pack 1 offered both on engine 1.

## 2026-12-11: 1.10, the line the person typed and the meter

**Decision.** A page's `tunnel.send` may carry `typed`, the literal line the person typed, which must be contained in `text`; the bridge refuses one that is not as malformed, and hands it to `HostHandlers.tunnelSend` as a fourth argument, so the host checks the person's own words before any tunnel receives the message. A page's own note, such as a round of a battle to tell, carries none. A page may send `meter`, counts of play with no text in the shape of contract 0.3's message of that name (deltas, or a cumulative snapshot), which the bridge gives to `HostHandlers.meter` and which has no reply. The hello's `folder` gains `contract`, the contract version the host serves the folder on (`HOST_CONTRACT`, 1.10.0), and `hostSpeaks(hello, version)` reads it. The page's connection sends `typed` and `meter` only to a host whose hello reports 1.10 or later, so a page built on 1.10 plays on a 1.9 host as a 1.9 page does. Nothing else the host sends a page changes, so a page built on 1.9 is unaffected (`test/typed-meter-1.10.test.ts` parses every message a 1.10 host sends against a frozen copy of 1.9's vocabulary).

**Alternatives.** Report the version as a field of the hello itself, which a page before 1.10 refuses, since its hello is strict at the top and a page that refuses its hello never opens; `folder` drops keys it does not know. Send the version in a message of its own after the hello, which a page cannot rely on having before it sends its first line. Let the page probe the host by sending `typed` and reading a refusal, which costs the person their first line on a 1.9 host. Check every message to a tunnel as the person's words, which would also check the page's own notes and the scene it carries, and refuse play for words the person never typed. Make `meter` a request with a reply, which a host before 1.10 refuses for every count.

**Rationale.** Command-center #797 and #799 (audit #793, themes 11 and 26): engine 2 play reached none of the protections engine 1 play has. The App checks a typed line with the person-text check before a tunnel has it, which needs the line apart from the note the page heads it with, and engine 1's meters read the page's counts as contract 0.3 sent them.

## 2026-12-11: 1.9, a page names a save and offers a file

**Decision.** A page may send `save.request` with a name of at most 80 characters, the length the platform keeps with a saved version; the host saves the Reality now under that name through `HostHandlers.save` and answers with the saved version, `{ version }`. The page's connection gains `save(name)` and `exportFile(name, data)`, the second sending the existing `file.export`, whose `data` is now documented as the file's bytes in base64, as engine 1's export carries them. A host without a `save` handler refuses the message as unavailable, and a host before 1.9 refuses it as malformed, so a page that names saves plays on where they are not kept. Nothing the host sends a page changes, so a page built on 1.8 is unaffected (`test/save-1.9.test.ts` parses every message a 1.9 host sends against a frozen copy of 1.8's vocabulary).

**Alternatives.** Carry the name on the copy request, which makes a new Reality rather than a version of this one; let the page save through the engine socket's `save`, which the server gives only to the host's connection, so a page would gain the agent's reach; or leave `file.export` to the 0.3 line, which left an engine 2 page no way to hand the person a file.

**Rationale.** Stage G of command-center #688's parity build plan: a play page folds a scene when the person leaves a place, names a save for the place and the day, and keeps the version with the scene so a scene can later be started from; the scene artifacts export one scene or the whole chronicle as Markdown, as pack 1 did on engine 1.

## 2026-12-10: 1.8, the page may talk to the Reality's own tunnels

**Decision.** `HostHandlers.ownTunnels()` reports tunnels a person added to the Reality, kept in its own files; the bridge lets the page talk to them beside the pack's, asking at each message so a tunnel added while the page is open is reached at once. The host runs each with the reach of the pack tunnel it names.

**Alternatives.** Merge the Reality's tunnels into the manifest and contract the bridge opens with, which reaches a new tunnel only after the page opens again; or let the page talk to any name and leave the check to the handler, which drops the bridge's refusal of a tunnel never asked for.

**Rationale.** The founder asked to add a tunnel (critique 22), and the #793 audit found it promised and never built (command-center #688, theme 1).

## 2026-12-09 1.7: the host's connection can remove a file from the running Reality

**Decision.** The engine socket gains `remove`: a path within the folder, other than `state/` and `manifest.json`. A server answers it only for the host's connection, removing the file from the running Reality's folder so its next save leaves it out; `SocketEngine.remove` is optional, as `write` is.

**Alternatives.** Writing an empty file in its place, which a page or a module would still find and read as broken.

**Rationale.** The terminal over play changes the Reality's own files as Studio does, its page's look and code among them, and one undo removes a file the change added (command-center #731).

## 2026-12-08 1.6: the host's connection can write a file into the running Reality

**Decision.** The engine socket gains `write`: a path within the folder, other than `state/` and `manifest.json`, and the file's bytes (at most 8 MiB, in base64). A server answers it only for the host's connection, writing the file into the running Reality's folder so its next save keeps it; `SocketEngine.write` is optional, since an engine that runs beside the App has no server.

**Alternatives.** Committing the file to the folder beside the running session, which the session's next save drops, since it saves the files it started with; or closing the session, committing the file and opening it again, which races the session's last save.

**Rationale.** A person adds sounds to a Reality in Studio while it runs, for a module that plays them (command-center #688, stage E).

## 2026-12-06 1.5: a raw call may speak as one of the folder's tunnels

**Decision.** `RawCall` gains `as`, the name of a tunnel of the connection's folder. A server answers such a call under that tunnel's requester (the folder's name, a slash and the tunnel's), whose grants are the tunnel's reads and grants in the folder's contract, and refuses it when the folder runs no tunnel by that name. Without `as`, a raw call is answered under the agent's requester as in 1.3.

**Alternatives.** Running the tunnel's changes under the terminal agent's requester, which would let a tunnel change whatever the agent may; or a connection per tunnel, which a join ticket does not allow.

**Rationale.** A pack's tunnel answers a line typed in play in the App, and the engine must check what it changes against the tunnel's own grants (command-center #688, stage B).

## 2026-12-06 1.4: the host's connection can ask the server to save now

**Decision.** `serveEngine` takes an optional `save` answerer and `socketEngine` gains `save(reason)`, which asks the server holding the engine to save the Reality's running state into its folder now and returns the version. A server gives `save` only to the host's connection.

**Alternatives.** Waiting for the server's interval save, which leaves a build with no version to record at the end of each level.

**Rationale.** A build on engine 2 records a version after each level, as an engine 1 build does (command-center #731, stage E).

## 2026-12-06 1.3: the terminal agent's connection carries the engine's own API

**Decision.** `serveEngine` takes an optional `raw` answerer, and `socketEngine` gains `raw(call)`: a call to the engine's own API (`GET`, `POST` or `DELETE` on a path under `/api/`), answered with its status and body. A server gives `raw` only to the connection that speaks for the terminal agent; a page's connection refuses it.

**Alternatives.** Adding each of the agent's engine calls (describe, setup, structures, undo, copies) to the socket protocol, which would repeat the engine's API in the contract and change with it.

**Rationale.** The agent's engine tools use more of the engine than a page does, and in the cloud only the server holds the agent's token (command-center #731, stage D).

## 2026-12-06 1.2: a page in the App's frame takes its port with `framePort`

**Decision.** Contract 1.x gains `framePort` and `connectFrame`: the page's side of the App's handoff, one `MessagePort` posted by the parent with `{ ewHost: 1 }` once the sandboxed frame loads. `connectFrame` connects the page's `HostConnection` over it.

**Alternatives.** Leaving each page to write its own listener, which would let a page take a port from a source other than its parent.

**Rationale.** 1.0 was cut from 0.3 without the loader, so an engine 2 page had `connectHost` and no way to get the transport the App hands it (command-center #731, stage D).

## 2026-12-06 1.1: the engine port, and the engine messages over a socket

**Decision.** The bridge takes an `EnginePort`, which `EngineRelay` implements over the engine's HTTP API and `socketEngine` over a socket to a server that holds the engine; `serveEngine` is the server's side. Additive, so 1.1.0.

**Alternatives.** Proxying the engine's HTTP API through the server with a credential per folder, which would put the engine's own routes, and their changes, in the App's view.

**Rationale.** In the cloud the engine runs beside the server, which alone holds the requesters' tokens (command-center #731, stage C); one port with two carriers keeps the App's bridge the same in the cloud and on the computer.

## 2026-12-06 Contract 1.0 on main, 0.3 on its own branch

**Decision.** Publish contract 1.0 for the Emergence Engine 2 on `main` as package 1.0.0, and keep 0.3.15 on a `0.3` branch for fixes. 1.0 drops the engine interface, the nine engine calls, the core worker, save reasons, scoped transactions and the Studio validation family; it adds the structure contract, grants on the engine, tunnels, given and filled slots, the engine relay and requester admin, marks from engine ranges and structures, reconciliation types and the listing check.

**Alternatives.** A second package name, or 1.0 beside 0.3 in subpaths of one package. Both would keep two vocabularies in one tree and invite a consumer to mix them.

**Rationale.** Every consumer pins the contract by commit, so a breaking `main` changes nothing running (inventory H1). One engine (D7) does what each folder's own code did under 0.3 (the files and host contract page, Section 6), so the 0.3 seams for it have no 1.0 meaning.

## 2026-12-06 A requester for each running folder, made by the owner's host

**Decision.** The host makes one engine requester for a folder's page and one for each tunnel it names, with exactly the declared grants, through two owner-only routes on the engine's server; the folder never holds a token, and the bridge relays its engine messages under its own requester. An unknown or revoked token is a requester with no grants, never the public visitor.

**Alternatives.** Relaying every folder under the owner's token and filtering in the host, which would record every change under the owner and put the sandbox outside the engine.

**Rationale.** Grants are where D7's sandbox is enforced (Section 6), and the engine already checks each request when sent and when applied and records it with its requester; one requester per folder and tunnel lets one tunnel's changes be reverted alone (Section 11).

## 2026-11-10 Installed game projection on the admitted local socket

**Decision.** Carry private game projection on the same one-use local socket with a strict `ewPlayerProjection` frame. Keep the existing raw core wire. Projection close preserves the core connection and a core close ends both channels.

**Alternatives.** A second socket would add another authentication and lifetime boundary. Relaying tagged frames to the core would mix projection with saves, models and quit.

**Rationale.** E16 already supplies the authenticated local transport. Separating message families at that boundary preserves ordinary installed lifecycle and keeps guest admission on the Server.

## 2026-11-10 Private game projection for remote play

**Decision.** Add a versioned projection service on a separate private folder port. A game declares its callable methods and inputs and produces bounded snapshots and sender-specific notices. The server supplies the admitted public identity.

**Alternatives.** Relaying the general core port would expose unrelated operations. Making the Server parse each game's projection would couple admission to individual games.

**Rationale.** E7 and E8 separate the page, its game projection and the privileged host contract. The existing player transport can carry a game-authored projection while the Server keeps admission and delivery authority.

## 2026-10-21: Declare exact installed executables beside build prefixes

**Decision.** Add optional `entry.executables` with exactly the installed target set and confined own-tree paths. Preserve prefix strings and declarationless legacy manifests. Bind present declarations to unchanged canonical signed entries, including current/original artifact reuse and original reads.

**Alternatives.** A deployment-wide sample filename cannot serve an ordinary creator's layout. Replacing existing prefix strings with target objects would break the prefix contract. Filename guessing would not be an explicit declaration.

**Rationale.** The permanent files record describes any SDK build and names an entry for each system. The same sole High reviewer admitted this additive shape and the backward-compatibility/receipt equality requirements before implementation. Actual qualified execution and ordinary installation remain consumer obligations.

## 2026-10-20: Explicit image operation identity and original-only lookup

**Decision:** Add optional UUID requestId and originalOnly to image model requests. Lookup-only requires an explicit identity. These fields select the current account's existing original; they confer no account, session or provider authority. Older callers remain compatible. The private core grant advertises imageOriginals only when the host preserves identity and lookup-only semantics; new callers refuse explicit intents when this capability is absent.

**Alternatives:** Generate a new identity on each bridge call, or deduplicate prompts.

**Rationale:** A caller that durably saved its intent must recover that exact operation without repeating paid dispatch.


## 2026-10-18: Bind scoped transactions to the actual private host operation

**Decision:** Add an optional core-only transaction observation and closed actor/host/core/policy/proposal/decision/tree tuple. A reusable host helper runs within the caller's existing CoreOperations queue, captures authority callbacks, rechecks current authority after awaits and issues one observation. The complete outside tree excludes only enumerated exact Engine-owned paths. Unknown inverse persistence blocks further mutations until original-save recovery or persisted-state reload.

**Alternatives:** Infer actor or creator purpose from SYSTEM, ownership or a model payload; use the Engine state hash as a full folder identity; run a separate queue for observations; restore an older whole tree after scoped undo.

**Rationale:** The admitted R2 complete consumer continuation requires a one-use private observation after actual authority/save barriers. The public folder-port vocabulary is unchanged. This additive seam does not enable scoped play, approve a decision, provide current authority by shape or prove a selected Engine's guards. Pack, App and Server must compose their actual lifetimes, operation queues and persistence before activation.

## 2026-10-17: Retain explicit component entry and slot identity

**Decision:** Carry a closed optional SelectedComponents context through grants and exact-save Studio inputs, with a binding digest, nullable engine, explicit entry and exact slot fillers.

**Alternatives:** Recompute entry by object iteration, select modules by first-party short names, or omit selection when copying a save.

**Rationale:** The admitted Library module/pack batch needs the same immutable choice in normal play, copy, Check and publication. Several fillers may coexist for a pack slot. Source authority is established by callers and is never created by this metadata. CCd4c3872794 and canonical e522778209 define the complete batch.

## 2026-10-17: Preserve transitive engine metadata beside an explicit selection

**Decision:** When checking a selected engine, treat other resolved folders with a real engine interface as engines, while checking all pack/module requirements against the selected implementation.

**Alternatives:** Require a pack contract on the retained transitive base engine, or delete that declared dependency from the resolution.

**Rationale:** An explicit direct fork can replace runtime execution while a pack keeps its base dependency. The admitted R4 depth-selection and immutable-binding design preserves that complete graph without inventing a missing-contract incompatibility.

## 2026-10-17: Carry the host-selected exact engine into execution

**Decision:** Add optional closed SelectedEngine context to core grants and exact-save Studio inputs. It retains the selected immutable version, tree, interface, module and actual forecast capability. Existing input shapes remain valid.

**Alternatives:** Import a fixed first-party engine URL, or infer the chosen engine from object insertion order.

**Rationale:** The admitted R4 Library engine-change journey needs the same exact selected implementation in play, validation, sampling, scenarios and rendering. The trusted caller establishes identity and access; the context grants no dependency bytes. Command Center16a52cdfde/c112c22305 and permanent S6/S8 source7200495ba5 govern the complete branch.

## 2026-10-16: Separate nonblocking validation diagnostics

**Decision:** Add optional strict warnings to saved Studio validation results, with pass/warn/unavailable and unique identities across checks and warnings.

**Alternatives:** Add warn to required checks, or discard nonblocking findings.

**Rationale:** StudioCheck names an actual nonblocking controlled-variable diagnostic. Existing required failure semantics and legacy unperformed evidence remain unchanged.

## 2026-10-16: Retain named invariant facilities within authored changes

**Decision.** Add optional existing read/query/explain/forecast observations to each authored change transaction and check their actual count/outcome consistency.

**Alternatives.** Infer the facilities from a proposal forecast or total successful reads.

**Rationale.** Sourcefe3a522cbf requires actual named handler observations before a complete original-change trial can receive scoped protocol credit. Mutation and Platform model evidence remain independent; absent optional evidence cannot supply completion.

## 2026-10-16: Bind authored diagnostic choices to actual change observations

**Decision.** Add strict optional Studio sampling action and observation contracts for the exact authored diagnostic choice, original proposal/card, actual copied barrier/application/readback and any requested undo, with ordered nonreused call spans.

**Alternatives.** Infer approval from model prose, reuse an unrelated card or passing read trial, expose generic control scripts, or treat schema validation as actual execution.

**Rationale.** Sources7639aa1bfb/ffae18c751 require an actual disposable AgentSession transaction without granting live approval, Platform saves or complete model/handoff acceptance. Older optional absence remains unperformed.

## 2026-10-16: Bind read-only sampling facilities to the checked engine interface

**Decision.** Add optional engine-only interface metadata and named actual read/query/explain/forecast observations to the existing saved sampling contracts. Reuse the canonical EngineCall vocabulary through a small shared module.

**Alternatives.** Infer forecasting from method presence, model prose or an unverified claim, or treat aggregate reads as proof of every facility.

**Rationale.** Source d92f0563a7 requires exact interface provenance and actual operation evidence without new host ports or mutation authority. Missing earlier data supplies no forecast or complete acceptance credit.

## 2026-10-16: Retain actual sampled routing race winners

**Decision.** Add optional ordered authored agentRoutes observations with explicit race winner and nullable decision/span, separately from measured turns and SYSTEM questions.

**Alternatives.** Treat eventual successful model settlement as timely routing or count a fallback turn as a successful route.

**Rationale.** Source3857f19c1c requires genuine deadline-aware evidence while preserving older unavailable data and original turn accounting. This schema adds no execution authority.


## 2026-10-16: Keep read-only agent questions separate from sampled play turns

**Decision.** Add optional diagnostic identity/time and strict authored question observations to the existing sampling contract. Bind question identities/digests and ordered call spans independently from counted play turns.

**Alternatives.** Treat questions as turns, allow a module-supplied completed count, or require new input for every old caller.

**Rationale.** Source c1053d8350 requires real SYSTEM/AgentSession work without inventing route/timer or twenty-turn coverage. The actual producer must correlate retained model receipts and current authority.

## 2026-10-16: Preserve verified own-tree identities without expanding reads

**Decision**: Add optional cloned own path/hash/size metadata to Studio saved input, check selected bytes against it and preserve declared read selection.

**Alternatives**: Invent hashes for unselected assets, read every own asset into the guest input, or infer full-tree save behavior from selected state only.

**Rationale**: Source47a0604d2b supplies the minimal honest grant inventory for an actual headless save protocol check while keeping trusted immutable-tree derivation and older call sites explicit.

## 2026-10-16: Keep named template evidence separate from assembled requests

**Decision**: Extend sampling observations with optional named template inventory using existing source/text digests and unique classifier sequence references.

**Alternatives**: Count compiled templates as saved descriptions or infer their coverage from whichever prompts the trial happened to assemble.

**Rationale**: Source2c1b0420a5 requires actual scoped work while keeping distinct evidence and legacy observations unchanged.

## 2026-10-16: Declare an exact-save required scenario inventory

**Decision**: Define the strict saved suite, opaque recipe ids and explicit predicates at studio/scenarios.json, following source4f1362f103.

**Alternatives**: Infer the required set from historical interactive receipts or allow an empty predicate pass.

**Rationale**: Actual suite execution needs immutable author-defined acceptance goals. Parsing alone supplies no acceptance or publication authority.

## 2026-10-16: Explicit final-state scenario expectations

**Decision**: Add optional advertised tick/variable equality predicates and strict exact-recipe assertion evidence, following sourceba04bcb66c.

**Alternatives**: Infer expectations, accept arbitrary expressions, or treat completed tools as semantic success.

**Rationale**: Authored scalar checks can be evaluated against actual final state without granting additional host capabilities. Empty and historical runs retain unperformed evidence.

## 2026-10-16: Correlate actual sampling coverage without content retention

**Decision.** Standardize actual prompt-word encoding and optional digest-only description inventories with unique source identities and distinct ordered classifier sequences. Leave counts and verdict correlation to the retained parent authority.

**Alternatives.** A free-form clean flag or call count would not bind actual text. Retaining prompt/description words in metadata would extend their established retention.

**Rationale.** Source68a07b25bb requires actual named coverage prerequisites while arbitrary-entry completeness, full PV54 and publication remain unclaimed.

## 2026-10-16: Verify measured sampled-turn observations against authored inputs

**Decision.** Add strict dependency and turn observations with authored input digests, counter/tick/state continuity and ordered distinct call spans. Keep unavailable/failed outcomes and reject arbitrary clean/count flags.

**Alternatives.** Treating language call count as turn count would credit unperformed turns. Trusting a generic completed count would omit source and sequence evidence.

**Rationale.** Source3a87b4bdfe requires actual first-party core/turn execution plus independent consumer correlation to admitted call receipts. Structural validation is not semantic certification of arbitrary entry code.

## 2026-10-16: Declare authored exact-save sampling without manufacturing inputs

**Decision.** Add an optional actual-entry sampling module/corpus declaration and a cloned saved input contract with unique authored input identities. Keep the requested count separate from the number of supplied inputs and expose no model/save authority in this data helper.

**Alternatives.** Reusing folder-only archived exchanges loses exact-save provenance. Generating twenty generic strings would manufacture an unrecorded sample corpus. A declaration cannot certify execution or classifier safety.

**Rationale.** Source51999acf9f defines the bounded PV54 prerequisite before implementation. Actual runtime/model/classifier admission and the first-party turn adapter must independently establish their evidence.

## 2026-10-16: Record actual scenario tools without inventing semantic passes

**Decision.** Declare exact-save advance/set-variable recipes separately from checks, preserve action/tick/hash continuity and keep model turns/classifier unperformed. Reuse the saved-data selector without any host port.

**Alternatives.** Arbitrary privileged operations would bypass declared tool support. Static rows cannot prove a run. Invented player inputs or clean classifier turns would misrepresent PV54.

**Rationale.** S8.3 names these tools and saved named runs; sourceb9cfaff873 specifies the smallest executed recipe while other pack tools and authored assertions stay unavailable.

## 2026-10-16: Keep Studio saved render separate from play authority

**Decision.** Declare an optional immutable-folder studioRender module with cloned selected saved bytes, normalized manifest and display data. Give it only mount/update/unmount lifecycle, with no host ports.

**Alternatives.** Reusing the ordinary play entry starts a mutable core and grants unrelated lifecycle. A generic write RPC would define unrequested save/approval behavior.

**Rationale.** S8.2 leaves the render view to the pack while keeping Start and explicit editing actions distinct. Source23f12380bd settles the bounded first inspection contract and keeps asset authorization separate from input selection.

Appended newest first. Each entry records the decision, the alternatives considered, and the rationale.

## 2026-10-16: Declare pure Studio validation without an overall pass

**Decision.** Expose optional exact-byte validation declarations and strict finding/run results. Clone only the declared own reads, retain the caller's exact snapshot and validate actual run counters against its request.

**Alternatives.** A save-format inspection does not validate the graph or exercise ticks. Client-reported passes and lowered run counts cannot establish PV54. A checker declaration alone grants no execution or authority.

**Rationale.** S8.4 calls the engine and pack's own checks and requires an actual365-tick run. The caller still verifies immutable bytes, selects the actual entry validator and owns isolation/cancellation. Individual executed evidence stays distinct from unperformed classifier, behavioral and scenario checks and cannot enable handoff by itself.

## 2026-10-16: Share pure advertised-address normalization

**Decision.** Export one browser-compatible hostname/IP/port normalizer for machine configuration and API registry lookup, with no networking.

**Alternatives.** Normalize separately in each consumer, accept arbitrary URLs, or probe a caller-supplied destination.

**Rationale.** E10 registration and joining must identify the same canonical address. Rejecting ambiguous numeric rewrites and URL components prevents parsing from silently changing the destination. The registry, current fence and persisted admission rules remain authoritative.

## 2026-10-16: Declare pure save inspection separately from a running engine

**Decision.** Add optional saveInspection module/input paths and a strict semantic result schema. Keep declared saved input bytes separate from the full path inventory. Consumers isolate the module without host authority and require update preservation before a core starts.

**Alternatives.** Teach the App the first-party header path, load every image to detect a format, or infer format from an unchanged semver family.

**Rationale.** E18 preserves older saves even when opens remains compatible. The engine owns its state representation; exact input declarations make inspection small without hiding evidence of a partial state tree. Compatibility inspection does not replace full state validation.

## 2026-10-16: Public decision classification preserves private questions

**Decision.** AgentReply.decision optionally carries the actual card kind, build, change, layout, pause or other. Only explicit other distinguishes a private question. Older replies omit kind and retain the consumer's conservative change gate; unknown values fail runtime validation. The server independently classifies its durable active-chat card and rechecks authority.

**Alternatives.** Infer authority from button text or proposal presence; treat every decision as a Reality change.

**Rationale.** S12 server-terminal-decision-kind-20261016 permits private answers under read authority while retaining current policy for changes. Undo replies can omit proposal, so proposal presence cannot supply classification. The field is a projection and grants no server authority.

## 2026-10-16: Await page application across the remote frame boundary

**Decision.** Add optional asynchronous applyNotice to remotePort and await it before sequence advancement, acknowledgement or queued readiness. Abort on connection replacement, matching snapshot installation.

**Alternatives.** Count a MessagePort enqueue as application; delay only replacement snapshots.

**Rationale.** Replay can cross the iframe boundary after the socket has received ready. The canonical files clarification 991ff72fd6 requires actual application before release. Existing synchronous consumers remain compatible. The delayed-replay regression and all 113 host tests pass with typecheck and build.

## 2026-10-16: One canonical installed build encoding for check and install

**Decision.** Export strict build-list/envelope schemas and canonical helpers from the host root. The versioned bytes bind prefix and exact executable alongside immutable identity and complete sorted files. Share the native installer's exact vector and emit structural JSON schemas.

**Alternatives.** Keep independent signing and installing encoders, or let the signing callback choose unsigned prefix/entry metadata.

**Rationale.** The permanent files record already settles these exact bytes before implementation. A shared package prevents SDK check evidence and native installation from signing different executable authority. Runtime helpers enforce cross-field constraints that JSON Schema alone does not represent. Cryptographic verification remains native and uses the App-controlled key.

## 2026-10-15: Carry explicit host refusal data without deriving policy

**Decision.** Privileged reply envelopes accept optional code and JSON-object detail. Bridge and loader preserve these explicit fields and reconstruct HostRefusal, with HostRefusalError as an alias. Text-only errors keep their existing behavior. Invalid detail is omitted without inventing a replacement policy value.

**Alternatives.** Infer model policy from prose, collapse every refusal to text, or default absent needed data to false.

**Rationale.** E5 needs the consumer to distinguish explicitly optional work from needed or unknown work. The permanent files record gained the generic structure before code in `b3fd2ad46e`. The model-route host owns compute-out interpretation; the transport preserves it without making a model decision or granting guest access.

## 2026-10-15: Preserve page requests through explicit remote synchronization

**Decision.** remotePort returns the existing PortClient surface with snapshot installation, current readiness, input/agent/control access, and explicit reconnect. It retains pending opaque request identities across socket replacement, while separately correlating numeric port ids. It refreshes at 55 minutes and preserves one fixed five-minute disconnected window. The App chooses when to retry after connectivity returns; no immediate loop or unrecorded backoff is introduced.

**Alternatives.** Reuse a join ticket on every reconnect, discard requests through the local port's timeout, or resume input before an exact synchronization acknowledgment and the latest ready sequence.

**Rationale.** E8 and PV85 require authoritative page state before input and deduplicated retry. A stalled snapshot installer is raced against its attempt's abort signal; application code must honor that signal before committing its view. Server admission, method authorization, projection, account/payer identity and request outcomes remain server responsibilities.

## 2026-10-15: Validate the remote player wire by direction

**Decision.** Export distinct RemoteClientFrame and RemoteServerFrame schemas with fixed-error JSON codecs and emitted JSON Schemas. They carry E8's four player channels and synchronization controls, with safe integer sequences and port ids, a separate opaque request id, and no host/core vocabulary. Admitted resume credentials are opaque strings; trusted account identities remain server-side.

**Alternatives.** Reuse the privileged host vocabulary, or let the server and App define separate wire shapes.

**Rationale.** The permanent files record and the cycle's canonical E8 wire clarification define one direction-specific contract. Strict outer objects reject unknown authority fields. Server admission, sender stamping, method authorization, projection and request deduplication remain server obligations; a valid envelope grants no capability.

## 2026-10-15: Preserve the authenticated sender across folder dispatch

**Decision.** PortCall accepts optional from and servePort passes it separately from arguments. Remote adapters must overwrite this value from authenticated admission. Port closure rejects waiters and suppresses delayed replies.

**Alternatives.** Trust a sender inside call arguments or lose sender identity before the pack handles the call.

**Rationale.** E8 assigns sender stamping to the server and per-person behavior to pack handlers. The generic dispatch seam transports that identity without claiming to authenticate it.

## 2026-10-15: Host-owned away recap metadata

**Decision.** The optional grant away object carries pace and authoritative monthly compute percentage, with null for unavailable usage. The page may open the away App surface through its own connection.

**Alternatives.** Derive billing share inside the pack or substitute zero when usage is unavailable.

**Rationale.** NP8 reads simulation changes from the record, while pace and metered usage belong to the host. Canonical files amendment `8ed74c0ddd` defines this boundary.

## 2026-10-15: Adapt the server worker through the existing transport contract

**Decision.** `workerTransport(worker)` supports the Node worker_threads event emitter and Bun's Worker EventTarget without a runtime-specific import in shipped code. It forwards payloads, reports errors and termination through `onClose`, removes listeners on disposal, and requests termination once. Error text is a fixed transport description. An early startup buffer holds up to 1,000 messages until the bridge subscribes; this is an internal guard, not a limit on attached traffic. The loader and bridge retain schema, ask, and endpoint enforcement.

**Alternatives.** Node-only imports in the shared package (unusable in browser consumers). A worker-specific protocol (duplicates the host contract). Treating a worker as a sandbox (the approved plan makes no such guarantee).

**Rationale.** E11 requires the server's worker endpoint to carry the same vocabulary as the App. Local tests execute real Node 24.22.0 and Bun 1.4.3 workers, alongside deterministic message and lifecycle fixtures. The transport closes immediately when it observes failure or termination; graceful final save belongs to the correlated `quit` handler, and native exit observation belongs to the runner. Compiled executables and engine loading remain their own gates.

## 2026-10-15: Separate the authoritative core and per-person page connections

**Decision.** Add explicit core/page families to each bridge, enforce them before dispatch, stamp the grant's endpoint, and expose distinct loader APIs and a two-port parent handoff. Retain the deprecated combined connection only for existing local 0.3 consumers during migration.

**Alternatives.** Forward page requests through the shared core (mixes account-specific dialogs and preferences between people); remove the existing API immediately (breaks unchanged Wave 2 consumers before their migration is verified).

**Rationale.** Wave 3 E7 and the files record require per-person page operations to stay on that person's device while the authoritative core can run on a server. Each bridge owns its reply scope. New consumers explicitly choose a family and remote guests never receive combined. See split-endpoints.md for migration and acceptance boundaries.

## 2026-10-15: Observe a save before sending its request

**Decision.** Register the save waiter before sending save.request. If the send is refused or throws, remove and reject that waiter immediately.

**Alternatives.** Require asynchronous transports everywhere (an undocumented condition on Transport); poll for an already completed save (adds state and races).

**Rationale.** D8 promises the committed version in reply to requestSave. The previous ordering missed a synchronous transport's save because receive captured the waiter list before requestSave added it. The correction changes no message shape or policy value.

## 2026-10-15: startCore starts a classic worker that imports the core and holds the page's messages until it listens (0.3.3)

**Decision.** `startCore(url)` (`src/start-core.ts`, exported from the loader) starts the core with `new Worker(blobUrl)`, a classic worker, whose bootstrap imports the core with a dynamic `import()` of its absolute URL. Until the import has resolved, the bootstrap holds every message the worker receives, stops it reaching any other listener, and then dispatches each again in order with its ports, so the page's two handoffs (`handPort` and the pack's own port) reach the core once each. A core that does not load is thrown from the worker's global scope, which the page receives as the worker's error event, as before. `scripts/worker-check.mjs` (`pnpm check:worker`) loads the frame on 127.0.0.1 in an iframe sandboxed with `allow-scripts` only, under a parent on another port, with the App's headers and policy, and starts a core that imports a module under `/uses/` statically and another dynamically, the second loading a WebAssembly module, while both are served late and a third message arrives during the core's own import. It measured:

| Case | Chromium 156 (Playwright) | WebKit 27.2 (Playwright) | Gecko, Firefox 157 (Playwright) |
| --- | --- | --- | --- |
| `startCore`, a core that loads | both handoffs and their ports arrive once each, the late message once, the WebAssembly answers, worker origin `null` | the same | the same |
| `startCore`, a core that does not load | error event | error event | error event |
| the module bootstrap of 0.3.0 to 0.3.2 | error event before the worker runs | runs | runs |

Without the step that stops a held message reaching other listeners, a core listening at its top level and then awaiting an import received the late message twice in Chromium, so the bootstrap keeps that step. The classic form runs on all three engines, so no engine keeps the module form and nothing is detected.

**Alternatives.** The module form for WebKit alone, chosen by detection (not needed, since WebKit runs the classic form); a module worker from a `data:` URL (needs `data:` in the frame's `worker-src`); holding the messages on the page until the core says it listens (a second handshake in every pack's page and core).

**Rationale.** The App's request 9 (ew-app docs/ew-host-requests.md): on WebView2 and Android's WebView the pack's page loads and its core never starts, and the Reality stops at the 20 second opening ceiling (wave 2 faults 27 and 30).

## 2026-10-15: Marks read uses transitively; the journeys drive a Reality's page through hooks of its own

**Decision.** (1) `resolveUses` follows each used folder's own uses, so a Reality that names its pack reaches the engine and the pack's contract is checked against it. (2) A page starts its core with `startCore(url)`, a `blob:` bootstrap that imports the core by its absolute URL, since a sandboxed page cannot start a worker from its own URL. (3) `HostBridge` passes `app.open` to `HostHandlers.appOpen`, and a folder's `Host.open` sends it. (4) A progress of 1, or the first status line, tells the host the folder has opened. (5) `installJourneysHooks()` answers find, click, type, wait, read, and screen on the page's own elements, with the App seam's selector, only for the parent window and only once the App's handoff of the port says `journeys: true`; errors never repeat a typed value.

**Alternatives.** (1) The host flattening uses itself. (5) The journeys hooks over the host contract, which ends in the core's worker and has no page.

**Rationale.** The App team's requests 1 and 4 to 7 of 2026-10-15, found running Salt Harbor in the App.

## 2026-10-15: The host keeps the files it writes into a running folder

**Decision.** A save's listing is the folder core's complete tree, so a file absent from it is deleted. Files the host writes into a folder whose core is running (the agent's files and their provenance) are merged by the host into the version it makes from the core's next save; a core's listing never deletes them.

**Alternatives.** The agent writes only through the core (a second write path through every pack); the listing as a diff (a lost message loses a deletion).

**Rationale.** The agent writes files beside a running Reality in the terminal and the build (ew-agent's request, 2026-10-15), and the complete tree keeps saves simple to check.

## 2026-10-15: The host contract terminates in the folder's core, which runs in a worker everywhere

**Decision.** A folder's headless module (its core) is the one end of the host contract: the page receives the App's port with `framePort()` and hands it to the core's worker with `handPort()`, where `workerPort()` and `connect()` take it; the hidden runner and a server hand the same core a transport directly. The page talks to its core over the folder's own port (`src/port.ts`), a call-and-reply envelope the engine's nine calls and a pack's own calls ride. The resolved uses are served under `/uses/<ref>/` on the folder's origin, and the grant lists them with their versions and kinds.

**Alternatives.** The page as the end of the contract, relaying to the worker (two consumers of one channel, a second `ready`); the engine on the page's main thread (the plan puts it behind a port backed by a worker); a protocol per place.

**Rationale.** The same core then runs alike in the frame, in the hidden runner, and in a server, which is the plan's requirement for the engine (Section 3.2), and the page stays a view. The wave 2 design, D4 and D6.

## 2026-10-15: A save is one act, with its reason

**Decision.** `save.request` is a notice carrying a reason (`interval`, `leaving`, `pause`, `handoff`, `before-change`, `build`) and an optional name; the folder answers with its own `save` request carrying the reason, the complete tree with bytes for what changed since the version the host last confirmed (at start, the grant's listing), and the reply is the committed version. The bridge's `requestSave()` resolves when the folder's save for that reason has been committed. A path absent from the listing is a deleted file.

**Alternatives.** Answering `save.request` with a reply that is the listing and a second message for the version; the earlier `save` with `reply_to`, which gave two paths for one act.

**Rationale.** The folder learns its version by the same path whether it saved on request or on its own account, and the host has one handler. The wave 2 design, D8.

## 2026-10-15: The agent's channel carries structured queries, proposals with a preview in four groups, and a forecast or its absence

**Decision.** `state.query` takes a structured query (kind, name, tags, scope, neighbours, a bounded expression, a limit); `change.forecast` projects a change and stores nothing; `change.propose` takes `{ intent, ops, expectations }`, with `ops` in the engine's own documented vocabulary, and replies with a stored proposal, a preview in the four groups the decision card draws (adds, changes, needs, takes), a forecast or `{ available: false, reason }`, the checks, and the gaps; `change.apply` names who approved, the person or the approved plan of a build. Layouts move by `layout.set` and `layout.reset` in the pack's documented form.

**Alternatives.** Free text queries; ops typed in the host contract (which would bind every engine to one vocabulary); a preview as prose only.

**Rationale.** Any engine answers the parts it has and the agent, the App, and the pack parse one shape; the ops stay the engine's. The wave 2 design, D8 and D9.

## 2026-10-15: A Reality takes its entry from the pack it uses

**Decision.** A manifest with `asks` and no `entry` is valid when it uses a folder; the resolver (`resolveEntry`) takes the entry of the nearest used folder that names one, and the asks stay the Reality's own.

**Alternatives.** A one-line `index.html` in every Reality; an `entry` that names a path inside a used folder.

**Rationale.** The first-party Realities are manifests, the pack owns its built page and core, and a Reality asks for what it needs, which may be less than the pack can do. The wave 2 design, D5.

## 2026-10-15: Image jobs are named apart, and granted where the route offers an image model

**Decision.** `asks.models` names `jobs` (a language model) and `image_jobs` (an image model); `model.call` takes a text or an image request; an image job is granted only where the route offers an image model, and a Reality otherwise runs without pictures and its mark says so.

**Alternatives.** One job list with a kind per call; a Reality that asks for images marked won't work on a key with no image model (the plan's reading, put to the operator in the wave 2 design, D10).

**Rationale.** The images module is in the pack's default distribution and the only own key at launch offers no image model. The wave 2 design, D10.

## 2026-10-14: Public, Apache License 2.0

**Decision.** This repository is public under the Apache License 2.0 (the operator's decision of 2026-10-14).

**Alternatives.** Private, like the engine and the pack.

**Rationale.** Third parties write folders, engines, and packs against it, and the licence carries an explicit patent grant. Recorded from the build V2 plan, approved by the operator on 2026-10-14.

## 2026-10-14: The host contract is one JSON vocabulary over three transports

**Decision.** Version 1 of a message vocabulary whose families are the record's asks, carried by a message channel in the frame, a loopback socket for the SDK, and a WebSocket for a server; the bridge refuses any message for an ask the manifest does not make.

**Alternatives.** A protocol per host.

**Rationale.** The same engine and pack run in every place the record names. Recorded from the build V2 plan, approved by the operator on 2026-10-14.


### 2026-10-20: Stable saved image intent namespace

The native App supplies only a domain-separated SHA-256 namespace of the current account and Reality folder. It remains stable across session, device and relaunch. The module retains each journal under this namespace; a new copy or account uses a separate namespace without reading, resetting or releasing the old original. This namespace is not permission. The API still checks current original authority. A saved intent with a missing original in the same namespace remains unresolved and never automatically dispatches again. The current server Host grant does not advertise imageOriginals or this namespace, so this native recovery release does not implement server, Studio or away image recovery; previous exact component pins remain available.

### 2026-12-28: Whatever runs the world wakes its tunnels

**Decision.** A tunnel that acts on its own is woken by the session's server, or by the App for a Reality on the person's computer, and not by its page (command-center #575, gap B). `TurnRunner` (`./play`) reads the world's `ew:wake` rows; `tunnelHandler().turn` gives the turn; contract 1.20's hello says `folder.turns: "host"`, and a page that hears it keeps no timer of its own. The runner does not read `ew:cadence`, which stays the page's, so an older page and a newer host never both take one turn.

A stopped clock wakes no one, but time let pass and then stopped still brings the turns that fell due in it (2026-12-29).

**Alternatives.** The page's timers, which stop as the page closes and which only one pack has; a hidden page kept open in the cloud, which holds a browser's memory for each world.

**Rationale.** A character lives while its world runs, whichever pack shows it or none does.
