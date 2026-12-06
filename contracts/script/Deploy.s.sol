// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {OwnRide} from "../src/OwnRide.sol";
import {MockTUSD8} from "../src/mocks/MockTUSD8.sol";
import {MockIdentityRegistry} from "../src/mocks/MockIdentityRegistry.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC8004Identity} from "../src/interfaces/IERC8004Identity.sol";

/// @notice Aevum:  forge script script/Deploy.s.sol --rpc-url aevum --broadcast --legacy --private-key $DEPLOYER_PRIVATE_KEY
///         Local:  forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <anvil key 0>
contract Deploy is Script {
    address constant AEVUM_TUSD8 = 0x456569838f1d43009A91ebA4263147Afd7233483;

    function run() external {
        address tokenAddr;
        address identityAddr = vm.envOr("ERC8004_IDENTITY_REGISTRY", address(0));
        string memory tokenNote = "tUSD8 (official)";

        vm.startBroadcast();
        if (block.chainid == 31337) {
            MockTUSD8 mock = new MockTUSD8();
            tokenAddr = address(mock);
            tokenNote = "MockTUSD8 (local)";
            if (identityAddr == address(0)) identityAddr = address(new MockIdentityRegistry());
            // fund anvil accounts 0 (owner), 1 (driver), 3 (arbiter), 4 (relayer).
            // Account 2 is the tracker key and deliberately holds nothing.
            for (uint32 i; i < 5; i++) {
                if (i == 2) continue;
                mock.mint(vm.addr(vm.deriveKey("test test test test test test test test test test test junk", i)), 10_000e6);
            }
        } else {
            tokenAddr = vm.envOr("TUSD8_ADDRESS", AEVUM_TUSD8);
        }
        OwnRide ride = new OwnRide(IERC20(tokenAddr), IERC8004Identity(identityAddr));
        vm.stopBroadcast();

        string memory k = "deploy";
        vm.serializeUint(k, "chainId", block.chainid);
        vm.serializeUint(k, "deployBlock", block.number);
        vm.serializeAddress(k, "token", tokenAddr);
        vm.serializeString(k, "tokenNote", tokenNote);
        vm.serializeAddress(k, "identityRegistry", identityAddr);
        string memory json = vm.serializeAddress(k, "ownRide", address(ride));
        vm.writeJson(json, string.concat("../deployments/", vm.toString(block.chainid), ".json"));
        console2.log("OwnRide deployed at", address(ride));
    }
}
