// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {OwnRide} from "../src/OwnRide.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC8004Identity} from "../src/interfaces/IERC8004Identity.sol";

/// @notice Runs against the real tUSD8 on a fork of Aevum testnet. Skipped unless AEVUM_RPC_URL is set.
///         forge test --match-contract OwnRideForkTest --fork-url $AEVUM_RPC_URL
contract OwnRideForkTest is Test {
    address constant TUSD8 = 0x456569838f1d43009A91ebA4263147Afd7233483;
    bytes32 constant RECEIVE_TYPEHASH = keccak256(
        "ReceiveWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );
    OwnRide ride;
    uint256 driverPk = 0xA11CE;
    address driver;
    address owner = makeAddr("owner");

    function setUp() public {
        string memory rpc = vm.envOr("AEVUM_RPC_URL", string(""));
        if (bytes(rpc).length == 0) return;
        vm.createSelectFork(rpc);
        driver = vm.addr(driverPk);
        ride = new OwnRide(IERC20(TUSD8), IERC8004Identity(address(0)));
        deal(TUSD8, driver, 100e6);
    }

    function test_Fork_GaslessDepositWithRealTUSD8() public {
        if (address(ride) == address(0)) return;
        OwnRide.NewAgreement memory p;
        p.driver = driver;
        p.kind = OwnRide.Kind.Keke;
        p.model = "Bajaj RE";
        p.terms = OwnRide.Terms(10e6, 1e6, 1e6, 1 days, 1 days, 0, 0);
        vm.prank(owner);
        uint256 id = ride.createAgreement(p);

        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("tUSD8"),
                keccak256("2"),
                block.chainid,
                TUSD8
            )
        );
        uint256 before = block.timestamp + 1 hours;
        bytes32 nonce = ride.authNonce(id, 1, bytes32("fork"));
        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01", domain, keccak256(abi.encode(RECEIVE_TYPEHASH, driver, address(ride), 1e6, 0, before, nonce))
            )
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(driverPk, digest);
        ride.payWithAuthorization(id, driver, 1e6, 0, before, bytes32("fork"), v, r, s);
        assertEq(IERC20(TUSD8).balanceOf(owner), 1e6);
        assertTrue(ride.isUnlocked(id));
    }
}
