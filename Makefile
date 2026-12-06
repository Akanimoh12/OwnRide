# OwnRide — common tasks. Needs Foundry (forge, anvil) and Node 20+.
-include .env
export

ANVIL_KEY := 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
AEVUM_RPC_URL ?= https://rpc-test.qday.info

.PHONY: install build test test-fork anvil deploy-local deploy-aevum sync e2e dev

install:            ## install web dependencies
	cd web && npm install

build:              ## compile contracts and regenerate the ABI
	cd contracts && forge build && cd ../web && npm run abi

test:               ## unit + fuzz tests
	cd contracts && forge test -vv

test-fork:          ## tests against the real tUSD8 on an Aevum fork
	cd contracts && AEVUM_RPC_URL=$(AEVUM_RPC_URL) forge test --match-contract OwnRideForkTest -vv

anvil:              ## local chain (run in its own terminal)
	anvil --chain-id 31337

deploy-local:       ## deploy MockTUSD8 + identity mock + OwnRide to anvil
	cd contracts && forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key $(ANVIL_KEY)
	$(MAKE) sync

deploy-aevum:       ## deploy OwnRide to QDay Aevum testnet (needs DEPLOYER_PRIVATE_KEY with tQDAY)
	cd contracts && forge script script/Deploy.s.sol --rpc-url $(AEVUM_RPC_URL) --broadcast --legacy --slow --private-key $(DEPLOYER_PRIVATE_KEY)
	$(MAKE) sync

sync:               ## copy ABI + deployment addresses into the web app
	cd web && npm run abi && npm run sync

e2e:                ## full on-chain flow with recorded tx hashes (uses web/.env.local)
	cd web && npm run e2e

dev:                ## run the web app on http://localhost:3000
	cd web && npm run dev
