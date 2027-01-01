# ew-host

The seams every part shares: the host contract, its manifest, structure and contract schemas, the message vocabulary between a folder's page and its host, the way a host reaches the Emergence Engine for a folder, the compatibility marks, the reconciliation types and the check before listing.

This repository is public, under the Apache License 2.0.

## Two lines

| Line | Branch | For | Who uses it |
|---|---|---|---|
| 1.0 | `main` | The Emergence Engine 2 and the settled layers (D6, D7) | New work on engine 2: the App, the server and the platform as they move (command-center #731), pack 2.0 and its modules (#688), the agent |
| 0.3 | `0.3` | Build V2 on engine 1 (`emergence-engine` 1.x) | The 1.x pack, the App, the server and the agent at their current pins; fixes only |

Every consumer pins the contract by commit, so nothing running on 0.3 changes until it moves to 1.0 under its own ticket. Contract 0.3's history, its status notes and its documents are kept on the `0.3` branch.

## The record it answers to

The [files and host contract page](https://github.com/emergent-worlds/command-center/blob/main/docs/product/files-and-host-contract.html), Sections 2 to 13, written under command-center #689 on 2026-12-05; the rows H1 to H19 of #696's [repositories inventory](https://github.com/emergent-worlds/command-center/blob/main/dep-ops/product-development/cycles/2026-11-18-new-leap/notes/ticket-696/inventory-repositories.md); and #689's [build plan for 1.0](https://github.com/emergent-worlds/command-center/blob/main/dep-ops/product-development/cycles/2026-11-18-new-leap/output/ticket-689/build-plan-1.0.md).

## What 1.0 holds

| Module | What it is | Inventory |
|---|---|---|
| `manifest.ts` | `manifest.json`: name, kind (reality, pack, module, structure, assets), version, owner, the engine range, uses, the structures it needs, other engines carried for information, lineage, terms, entry, asks, tags. The asks: surface, input, grants on the engine, model calls for named tunnels and image jobs, the agent inside the folder, network, running while away, players | H1, H5, H7, H10 |
| `structure.ts` | `structure.json` as the engine reads it, checked for its outer shape and namespace before it reaches a Reality | H6 |
| `contract.ts` | A pack's or module's `contract.json`: its page module, the slots it gives and fills by names of its own choosing, its tunnels (what wakes each, what it reads, what it may change, its recommended model), the files it keeps, and its listing check | H8, H9, H11, H16 |
| `engine.ts` | The engine's declaration; the requesters a folder runs as (one for its page, one per tunnel); the admin client with which the owner's host makes and revokes them; the relay that answers a folder's engine messages under its own requester | H2, H3, H4 |
| `protocol.ts`, `host.ts`, `folder.ts` | The page's messages and the host's (`ew: 2`): engine reads, subscriptions, requests and forecasts; a request that settles the Reality at once with no world time passing, answered `settled` false by an engine that cannot (1.17, `EngineRequest.settle`, `POST /api/settle`); kept files; preferences; copies, of a saved version where the page names one (1.11); saves named by the page (1.9); tunnels, with the line the person typed marked for the host to check (1.10), a reply in flight stopped (1.12), the turn on a reply's last part (the model, the units and each change applied or refused) and a description of each tunnel's job, model and route (1.13), with its calls from the platform's ledger (1.14); a page's undo of its own last change to the engine, with what the named systems did in answer (1.14, `engine.undo`, `EnginePort.undo`, the socket's `undo`); the terminal agent reached from play, a line in system mode or a change asked for, with its reply streamed and the person's answer to its decision (1.13), and a what-if's projection with its reply, the findings only and checked, to a page on 1.15 (`AgentProjection`, `agentProjection`); counts of play for the meter (1.10); the Reality's status line with the day it reached, which the App shows wherever the Reality is named (1.12); the page's preferences changed outside it, sent to a page whose ready reports 1.12 (1.12); pictures; App surfaces, the terminal with a text to begin with (1.13), and the file dialogs; the frame's fixed insets. The host's bridge refuses what the manifest and contract never asked for, and its hello reports the contract version it serves the folder on (1.10, `folder.contract`, read with `hostSpeaks`); the page's connection is `connectHost` | H4, H12, H13 |
| `engine-socket.ts` | The engine messages over a socket (`serveEngine`, `socketEngine`): for a Reality in the cloud, the server that holds the engine and the requesters' tokens serves one folder's engine calls to the App, which uses them through `EnginePort` exactly as an `EngineRelay` on the computer (1.1); the host's connection also carries the engine's own API for the terminal agent (`raw`, 1.3), or for one of the folder's tunnels under the tunnel's requester (`raw` with `as`, 1.5), and a save now (1.4) | H4 |
| `play/` (`@emergent-worlds/host/play`, 1.18) | The host-neutral part of an engine 2 page's host, which the App and the MCP server both mount (command-center #894): the connection to a cloud session's engine by join ticket or resume credential, with the server's close and saves told on it (`cloud.ts`), its return after a drop (`reconnect.ts`), the page hosted over it (`hostEngine2Page`), the page's tunnels run through a `TunnelRunner` the host gives (the agent's `tellTunnel` and `tunnelMemoryOf`) with the check of a typed line before any tunnel has it (`tunnels.ts`) and each tunnel's requests put into the engine's shape by the agent's repair the host gives (`shape.ts`), the files the page is hosted with and its layout (`page-files.ts`), the clock stopped as a Reality opens and held while the person decides (`clock.ts`), the calls to a model that a Reality keeps as data, which whatever runs it carries out with no page open (`calls.ts`, 1.19), and the platform's play calls for a host with a credential of its own: a model call and a typed line's check in the held session, what a version uses, the Reality's jobs on plan compute and a version's files (`platform.ts`). What a host draws around the page stays with it | H4 |
| `marks.ts` | Works, may work, won't work, from the engine range, the structures, the items used and the slots filled; grants marked for human review | H14 |
| `reconcile.ts` | The published form, the parts of a difference with who changed each, the person's choices, the reconciled version | H15 |
| `listing-check.ts` | The request and result of the check on a throwaway copy, and its verdict | H16 |

Carried unchanged from 0.3 (H18): the remote page's transport and wire schemas, installed builds and their signed lists, the installed player transport, the loopback and worker transports, the folder port, server addresses, structured refusals and the journeys hooks.

## How a host runs a folder on engine 2

1. It reads the folder's `manifest.json` and `contract.json`, marks it against the Reality, and shows the person what it asks.
2. With the owner's token, which only the host holds, it makes the folder's requesters with `RequesterAdmin` (`POST /api/requesters` on the engine's server): one for the page with the manifest's grants, one per named tunnel with the tunnel's reads and grants. Each gets a token the host keeps in memory.
3. It opens a `HostBridge` to the page with an `EngineRelay` under the page's requester. The page reads, subscribes, requests and forecasts through it; the engine checks every request when sent and when applied, and records it under the folder's name.
4. When the folder stops, or the person withdraws a grant, the host revokes the requester (`DELETE /api/requesters/{id}`): its grants go at once and its token stops working.

## What it depends on

Nothing of its own; every other part depends on it. It names the engine's API version and does not copy its types, which are the engine's JSON Schema (`emergence-engine-rs/schema/engine-api.json`).

## Layout

`src/`, `test/` (the live tests run against `../emergence-engine-rs/target/debug/emergence-server` when it is built), `schemas/` (emitted by `pnpm build`), `docs/`.

## Technology

TypeScript, Zod, JSON Schema. The reasons are in [`docs/decisions.md`](./docs/decisions.md).
