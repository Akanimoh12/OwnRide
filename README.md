# OwnRide

**Drive it. Pay it. Own it.** Fair hire purchase for cars, keke and okada, settled in tUSD8 on QDay Aevum testnet.

| | |
| --- | --- |
| **Live app** | [Open OwnRide](LIVE_APP_URL) <!-- replace LIVE_APP_URL with the Vercel production URL after `vercel --prod` --> |
| **Demo video** | [docs/OwnRide-Demo.mp4](docs/OwnRide-Demo.mp4) (3 min) |
| **Pitch deck** | [docs/OwnRide-Pitch-Deck.pptx](docs/OwnRide-Pitch-Deck.pptx) |
| **Contract** | `OwnRide` at [`0xD14Ae4Ac26085bef0316855DAB3433c38EA08a86`](https://explorer-test.qday.info/address/0xD14Ae4Ac26085bef0316855DAB3433c38EA08a86) on Aevum testnet (chain 44005): see [Deployment](#deployment-on-aevum-testnet) |
| **Track** | Aevum Builder Challenge #1 · Digital Ownership, with Native AI Assistants |

---

## The problem

Across Nigeria, keke, okada and cars are bought on "work and pay": the driver pays the owner every day or week, and the vehicle becomes theirs after a year or more. The record is a notebook or a WhatsApp thread. Drivers have no proof of what they have paid and can lose a vehicle they have nearly bought. Owners spend hours collecting and arguing, and only notice a missed payment when it is already late.

## What OwnRide does

- **The title is an NFT held by the agreement.** Each payment raises the driver's share. The final payment moves the title to the driver automatically. Nobody has to approve it.
- **Payments are gasless.** The driver signs one EIP-3009 authorisation on their phone. A relayer submits it, but cannot change who is paid or how much.
- **The vehicle pays for itself.** Fares go into the vehicle's wallet, held by the contract. The tracker's key can do exactly one thing: pay this agreement's instalment, once per period. It holds no money and no gas. Steal it and there is nothing to take.
- **It locks and unlocks on its own.** When grace runs out, the tracker reads the chain and immobilises the vehicle until the next payment lands.
- **It is fair to both sides.** No repossession inside grace. Once a third is paid, repossession also needs an independent arbiter. These rules are fixed when the agreement starts.
- **An assistant that can't overstep.** Drivers can ask for more time in English or Pidgin. The assistant can only grant the extensions the owner pre-approved, and the contract enforces the cap.

## How it works

```mermaid
flowchart LR
  O[Owner wallet] -- createAgreement: terms, driver, tracker, arbiter --> C[(OwnRide contract)]
  C -- mints title NFT, held in escrow --> C
  D[Driver phone] -- signs EIP-3009 --> R[Relayer /api/relay]
  R -- payWithAuthorization --> C
  C -- tUSD8 straight to owner --> O
  F[Fares] -- depositFares --> C
  T[Tracker device] -- signs TrackerPay for this period --> R
  R -- trackerPayWithSig --> C
  A[Assistant /api/assistant] -- extend, capped per 30 days --> C
  C -- isUnlocked / lockAt --> T
  C -- last payment: title NFT --> D
```

```mermaid
sequenceDiagram
  participant Owner
  participant Driver
  participant Relayer
  participant OwnRide
  participant Tracker
  Owner->>OwnRide: createAgreement (title NFT escrowed)
  Driver->>Relayer: signed ReceiveWithAuthorization (deposit)
  Relayer->>OwnRide: payWithAuthorization
  OwnRide-->>Owner: tUSD8 deposit
  Driver->>OwnRide: depositFaresWithAuthorization (via relayer)
  Tracker->>Relayer: signed TrackerPay(id, slot)
  Relayer->>OwnRide: trackerPayWithSig
  OwnRide-->>Owner: instalment from fares
  Note over OwnRide,Tracker: grace ends without payment -> isUnlocked = false -> vehicle locks
  Driver->>OwnRide: final payment (gasless)
  OwnRide-->>Driver: title NFT transferred
```

## Integration with QDay Aevum

| Platform piece | How OwnRide uses it |
| --- | --- |
| **tUSD8** (`0x4565…3483`, 6 decimals, EIP-712 domain `tUSD8` v2) | Every deposit, instalment and fare is tUSD8 on Aevum testnet. |
| **EIP-3009 `receiveWithAuthorization`** | Gasless driver payments and fare top-ups. The authorisation nonce is `keccak256(contract, chainId, agreementId, purpose, salt)`, so a signature for one agreement cannot be replayed against another, and the relayer cannot redirect it. |
| **Scoped device key (session-key pattern)** | The tracker key is limited in the contract: one payee (its agreement), one instalment per period, funded only from fares, revocable by the owner in one transaction. `trackerPayWithSig` (EIP-712) lets the device stay gasless. |
| **ERC-8004 identity** | Each tracker can carry an ERC-8004 agent id. When an identity registry is configured, `createAgreement` and `setTracker` require `ownerOf(agentId) == tracker`. |
| **Shanghai EVM** | Built with `evm_version = "shanghai"`. No Cancun opcodes. |
| **Legacy transactions** | All app and script writes use type-0 transactions on Aevum. |
| **RPC log limit** | Payment history reads `eth_getLogs` in 1,000-block chunks. Fleet views use on-chain indexes (`agreementsOf`, `agreementsFor`), so the app never needs a full log scan. |

## Safety and controls

| Risk | Control in the contract |
| --- | --- |
| Stolen tracker key | Can only call `trackerPay` for its own agreement. It cannot withdraw fares (`NotDriver`), rotate itself (`NotOwner`) or extend grace (`NotAssistant`), and it holds no tUSD8. |
| Runaway or replayed tracker payments | One payment per period (`AlreadyPaidThisPeriod`). Signatures cover the current period only. |
| Owner repossesses unfairly | Blocked until grace and any extension have run out (`StillInGrace`). Once a third is paid, it also needs the arbiter (`ArbiterRequired`). |
| Assistant misbehaves or is prompt-injected | It can only call `extend`, capped at `maxExtensions` per 30 days (`ExtensionLimit`). |
| Relayer tampering | Amount, payer and payee are inside the signed EIP-3009 message, and the nonce binds it to one agreement. |
| Overpayment | Capped at what is owed. Any excess goes back to the payer. |
| Privacy | The chassis or VIN number is stored only as a `keccak256` hash. |

Every state change emits an event: `Paid`, `FaresDeposited`, `Extended`, `TrackerSet`, `RepossessionApproved`, `Repossessed`, `Completed`.

## Repository layout

```
contracts/   Foundry project: OwnRide.sol, interfaces, mocks, tests (unit, fuzz, fork), Deploy script
web/         Next.js 15 app: landing, owner app, driver app, tracker screen, API routes (relay, tracker, assistant)
  scripts/   e2e.ts (full on-chain run), sync-abi.mjs, sync-deployment.mjs
deployments/ Addresses written by the deploy script, one file per chain id
runs/        Recorded e2e runs with transaction hashes
docs/        Pitch deck and demo video
```

| Route | What it is |
| --- | --- |
| `/` | Landing page |
| `/app` | Owner fleet dashboard |
| `/app/new` | Create an agreement from a vehicle template |
| `/app/agreements/[id]` | Agreement detail: share, history, tracker, rules, repossession |
| `/driver` | Driver app: gasless payments, fares, assistant (English and Pidgin) |
| `/device/[id]` | Tracker and immobiliser simulator, including the stolen-key test |

## Quick start (local chain)

Needs [Foundry](https://getfoundry.sh) and Node 20+.

```bash
make install                 # web dependencies
make test                    # 22 unit and fuzz tests
make anvil                   # terminal 1: local chain
make deploy-local            # terminal 2: MockTUSD8 + OwnRide, funds anvil accounts 0-4
cp web/.env.example web/.env.local
#   set NEXT_PUBLIC_CHAIN_ID=31337, NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545, clear NEXT_PUBLIC_TUSD8_ADDRESS,
#   RELAYER_PRIVATE_KEY = anvil key 4, TRACKER_PRIVATE_KEY = anvil key 2
make e2e                     # full flow on-chain, prints every tx
make dev                     # http://localhost:3000
```

## Deployment on Aevum testnet

1. Get testnet funds. Run `/faucet <address>` in the QDay Discord for tQDAY and tUSD8, or use [faucet.qday.info](https://faucet.qday.info/en) for tQDAY. The deployer, relayer and owner wallets need tQDAY. The driver needs tUSD8 only.
2. Deploy and sync:
   ```bash
   cp .env.example .env         # set DEPLOYER_PRIVATE_KEY
   make test-fork               # optional: checks gasless payments against the real tUSD8
   make deploy-aevum            # writes deployments/44005.json and updates the web app
   ```
3. Configure the app in `web/.env.local` (or in Vercel). Set `NEXT_PUBLIC_CHAIN_ID=44005`, `RELAYER_PRIVATE_KEY` and `TRACKER_PRIVATE_KEY`.
4. Record a full run with `make e2e`. This also needs `OWNER_PRIVATE_KEY` and `DRIVER_PRIVATE_KEY`, and writes `runs/44005-e2e.json`.

| Item | Address / value |
| --- | --- |
| OwnRide | [`0xD14Ae4Ac26085bef0316855DAB3433c38EA08a86`](https://explorer-test.qday.info/address/0xD14Ae4Ac26085bef0316855DAB3433c38EA08a86) |
| tUSD8 | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |
| Deploy transaction | [`0xa3582d92…aa4cac`](https://explorer-test.qday.info/tx/0xa3582d928e6e14018d5fb586f7a6bf89dddcc5a228f2a6f6668fc6d250aa4cac) (block 5180601) |
| Deploy commit | [`97387e4`](https://github.com/Akanimoh12/OwnRide/tree/97387e47456deacdaa4223282fb439a9fc857973) (source deployed, `97387e47456deacdaa4223282fb439a9fc857973`) |
| E2E transactions | [runs/44005-e2e.json](runs/44005-e2e.json), agreement #1, listed below |

**Recorded end-to-end run on Aevum** (`make e2e`):

| # | Step | Result |
| --- | --- | --- |
| 1 | Owner lists a keke and mints the title | [`0xaac8…bffb`](https://explorer-test.qday.info/tx/0xaac8288f34e64766a1a16eb9a48a5999520abba763a9668cddbb08654b79bffb) |
| 2 | Driver pays the deposit, gasless (EIP-3009 via relayer) | [`0x07cc…9ad2`](https://explorer-test.qday.info/tx/0x07ccaf9ab4ea89c002874be8438a5e92c93682b709ea52d14dd20ca959c69ad2) |
| 3 | Driver loads fares into the vehicle wallet, gasless | [`0x61a9…509b`](https://explorer-test.qday.info/tx/0x61a9b5a09e10e0ee547f3744c23b1d5fa926fe1df3cc0df59c11b3693054509b) |
| 4 | Stolen tracker key tries to withdraw fares | reverted `NotDriver` |
| 5 | Stolen tracker key tries to swap in a new tracker | reverted `NotOwner` |
| 6 | Tracker tries to pay twice in the deposit period | reverted `AlreadyPaidThisPeriod` |
| 7 | Tracker pays the instalment from fares (signed, relayed, no gas) | [`0xe794…d9f8`](https://explorer-test.qday.info/tx/0xe794b5c4ea7ed0c60a249c792c558f633bb8169b9ef05e3b183ef94d3409d9f8) |
| 8 | Assistant grants one extension within the owner's limit | [`0xae86…0c9b`](https://explorer-test.qday.info/tx/0xae86f0c71eefd7407342d81a0c9120eccd7d1b92aba68bbced4c1f243a080c9b) |
| 9 | Assistant tries a second extension | reverted `ExtensionLimit` |
| 10 | Driver pays the rest, gasless | [`0x32bb…1941`](https://explorer-test.qday.info/tx/0x32bba02c9d90d05406e9ac8b35ce9a8de628cddeaf8e8abad1c36564957f1941) |
| 11 | Title NFT #1 transferred to the driver | `0x2A9756AcF6619f3276a7e2Edf8E6E7bBAeAE91e1` |

The Aevum explorer cannot verify contracts yet, so the address, source commit and transaction hashes above are the verification record.

### Deploy the web app to Vercel

```bash
cd web
npx vercel --prod
```

Set these environment variables in Vercel: `NEXT_PUBLIC_CHAIN_ID=44005`, `NEXT_PUBLIC_RPC_URL=https://rpc-test.qday.info`, `RELAYER_PRIVATE_KEY`, `TRACKER_PRIVATE_KEY`, and optionally `ASSISTANT_PRIVATE_KEY`. Addresses are read from `web/src/deployments.json`. If you import the GitHub repo in the Vercel dashboard instead, set **Root Directory** to `web`.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CHAIN_ID` | web | `44005` Aevum, `31337` local |
| `NEXT_PUBLIC_RPC_URL` | web | RPC endpoint |
| `NEXT_PUBLIC_OWNRIDE_ADDRESS`, `NEXT_PUBLIC_TUSD8_ADDRESS`, `NEXT_PUBLIC_DEPLOY_BLOCK` | web | Optional overrides of `deployments.json` |
| `RELAYER_PRIVATE_KEY` | web (server) | Pays gas for gasless driver and tracker transactions |
| `TRACKER_PRIVATE_KEY` | web (server) | Demo tracker device key. Holds nothing |
| `ASSISTANT_PRIVATE_KEY` | web (server) | Optional. Defaults to the relayer key |
| `OWNER_PRIVATE_KEY`, `DRIVER_PRIVATE_KEY`, `ARBITER_ADDRESS` | e2e only | Wallets for the scripted run |
| `DEPLOYER_PRIVATE_KEY`, `AEVUM_RPC_URL`, `ERC8004_IDENTITY_REGISTRY` | root `.env` | Contract deployment |

## Contract interface

| Function | Who | Does |
| --- | --- | --- |
| `createAgreement(NewAgreement)` | owner | Sets terms and parties, mints the title NFT into escrow |
| `pay` / `payWithAuthorization` | anyone / relayer | First payment must equal the deposit. Later payments carry over partial amounts |
| `depositFares` / `depositFaresWithAuthorization` | anyone / relayer | Loads the vehicle wallet |
| `trackerPay` / `trackerPayWithSig` | tracker | One instalment per period, from fares |
| `withdrawFares` | driver | Fares back to the driver only |
| `extend` | owner or assistant | Bounded grace extension |
| `setTracker`, `setAssistant`, `cancel` | owner | Rotate or revoke keys. Cancel before the deposit |
| `repossess` / `approveRepossession` | owner / arbiter | Only after grace. Arbiter needed once a third is paid |
| `isUnlocked`, `lockAt`, `ownershipBps`, `isProtected`, `trackerCanPay`, `agreementsOf`, `agreementsFor`, `tokenURI` | views | Read by the tracker, apps and wallets |

## Judging criteria map

| Criterion | Where to look |
| --- | --- |
| User experience | Driver app: one tap, no gas, English and Pidgin. Tracker screen with a live lock state |
| Demo | `make e2e` reproduces the full flow. The demo video shows it end to end |
| Documentation | This README: architecture, env vars, addresses, reproduction |
| Innovation | A vehicle that pays for itself with a key that can't steal. The Digital Ownership track. Rules that protect both sides |
| Technical quality | 22 tests including fuzz and fork. Custom errors. Reentrancy guards. Shanghai-safe build |
| Real-world utility | Work-and-pay is how many Nigerian drivers already buy keke, okada and cars |
| Safety and controls | See [Safety and controls](#safety-and-controls) |

## Known constraints

- The tracker is simulated in the browser. Hardware is a GPS tracker plus immobiliser relay that polls `isUnlocked`.
- The relayer rate limit is held in memory. Use a shared store such as Upstash for multiple instances.
- The assistant's intent detection is rule-based. Its only power is the on-chain `extend` call, so swapping in an LLM changes the wording, not the limits.
- ERC-8004 checks run only when an identity registry address is configured.
- Some wallets (MetaMask included) flag EIP-3009 signatures as token-transfer authorisations. The driver app shows the exact amount and agreement before signing, and the contract only accepts authorisations bound to that agreement.
- Testnet only: tUSD8 and tQDAY have no value.

## Roadmap

1. Hardware tracker with an immobiliser relay, signing `TrackerPay` on the device.
2. Fleet financing: transferable agreements, so lenders can fund owners against live repayment data.
3. Post-quantum device keys as QDay moves to hybrid ECDSA + ML-DSA signatures.
4. Mainnet launch alongside QDay mainnet, with local on-ramps to tUSD8.

## License

MIT. Third-party code and credits are listed in [NOTICE.md](NOTICE.md).
