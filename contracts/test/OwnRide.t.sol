// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {OwnRide} from "../src/OwnRide.sol";
import {MockTUSD8} from "../src/mocks/MockTUSD8.sol";
import {MockIdentityRegistry} from "../src/mocks/MockIdentityRegistry.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC8004Identity} from "../src/interfaces/IERC8004Identity.sol";

contract OwnRideTest is Test {
    MockTUSD8 usd;
    MockIdentityRegistry reg;
    OwnRide ride;

    address owner = makeAddr("owner");
    address tracker = makeAddr("tracker");
    address arbiter = makeAddr("arbiter");
    address assistant = makeAddr("assistant");
    address attacker = makeAddr("attacker");
    uint256 driverPk = 0xD21;
    address driver;

    uint128 constant PRICE = 400e6;
    uint128 constant DEPOSIT = 40e6;
    uint128 constant INST = 25e6;
    uint32 constant WEEK = 7 days;
    uint32 constant GRACE = 3 days;

    function setUp() public {
        driver = vm.addr(driverPk);
        usd = new MockTUSD8();
        reg = new MockIdentityRegistry();
        ride = new OwnRide(IERC20(address(usd)), IERC8004Identity(address(reg)));
        usd.mint(driver, 1_000e6);
        vm.prank(driver);
        usd.approve(address(ride), type(uint256).max);
    }

    function _terms() internal pure returns (OwnRide.Terms memory) {
        return OwnRide.Terms(PRICE, DEPOSIT, INST, WEEK, GRACE, 1 days, 2);
    }

    function _create(uint256 agentId) internal returns (uint256 id) {
        OwnRide.NewAgreement memory p = OwnRide.NewAgreement({
            driver: driver,
            tracker: tracker,
            trackerAgentId: agentId,
            arbiter: arbiter,
            assistant: assistant,
            kind: OwnRide.Kind.Car,
            model: "Toyota Corolla 2014",
            plate: "RSH 482 KA",
            vinHash: keccak256("VIN-123"),
            terms: _terms()
        });
        vm.prank(owner);
        id = ride.createAgreement(p);
    }

    function _active() internal returns (uint256 id) {
        id = _create(0);
        vm.prank(driver);
        ride.pay(id, DEPOSIT);
    }

    function _sign(uint256 id, uint8 purpose, uint256 amount, bytes32 salt)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        bytes32 structHash = keccak256(
            abi.encode(
                usd.RECEIVE_WITH_AUTHORIZATION_TYPEHASH(),
                driver,
                address(ride),
                amount,
                0,
                block.timestamp + 1 hours,
                ride.authNonce(id, purpose, salt)
            )
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", usd.DOMAIN_SEPARATOR(), structHash));
        (v, r, s) = vm.sign(driverPk, digest);
    }

    function test_CreateEscrowsTitle() public {
        uint256 id = _create(0);
        assertEq(ride.ownerOf(id), address(ride));
        assertEq(uint8(ride.getAgreement(id).status), uint8(OwnRide.Status.Pending));
        assertEq(ride.agreementsOf(owner)[0], id);
        assertEq(ride.agreementsFor(driver)[0], id);
    }

    function test_RevertBadTerms() public {
        OwnRide.NewAgreement memory p;
        p.driver = driver;
        p.terms = OwnRide.Terms(100, 100, 10, WEEK, GRACE, 0, 0);
        vm.expectRevert(OwnRide.BadTerms.selector);
        ride.createAgreement(p);
    }

    function test_DepositActivatesAndPaysOwner() public {
        uint256 id = _active();
        OwnRide.Agreement memory a = ride.getAgreement(id);
        assertEq(uint8(a.status), uint8(OwnRide.Status.Active));
        assertEq(a.paidUntil, block.timestamp + WEEK);
        assertEq(usd.balanceOf(owner), DEPOSIT);
        assertTrue(ride.isUnlocked(id));
    }

    function test_WrongDepositReverts() public {
        uint256 id = _create(0);
        vm.prank(driver);
        vm.expectRevert(OwnRide.WrongDeposit.selector);
        ride.pay(id, DEPOSIT - 1);
    }

    function test_GaslessDepositAndPayment() public {
        uint256 id = _create(0);
        (uint8 v, bytes32 r, bytes32 s) = _sign(id, 1, DEPOSIT, bytes32("a"));
        vm.prank(attacker); // relayer pays gas, cannot redirect funds
        ride.payWithAuthorization(id, driver, DEPOSIT, 0, block.timestamp + 1 hours, bytes32("a"), v, r, s);
        assertEq(usd.balanceOf(owner), DEPOSIT);

        (v, r, s) = _sign(id, 1, INST, bytes32("b"));
        ride.payWithAuthorization(id, driver, INST, 0, block.timestamp + 1 hours, bytes32("b"), v, r, s);
        assertEq(ride.getAgreement(id).paid, DEPOSIT + INST);
    }

    function test_SignatureBoundToAgreement() public {
        uint256 a = _active();
        uint256 b = _create(0);
        (uint8 v, bytes32 r, bytes32 s) = _sign(a, 1, DEPOSIT, bytes32("x"));
        vm.expectRevert(MockTUSD8.InvalidSignature.selector);
        ride.payWithAuthorization(b, driver, DEPOSIT, 0, block.timestamp + 1 hours, bytes32("x"), v, r, s);
    }

    function test_PartialPaymentsCarryOver() public {
        uint256 id = _active();
        uint64 before = ride.getAgreement(id).paidUntil;
        vm.startPrank(driver);
        ride.pay(id, INST / 2);
        assertEq(ride.getAgreement(id).paidUntil, before);
        ride.pay(id, INST / 2);
        vm.stopPrank();
        assertEq(ride.getAgreement(id).paidUntil, before + WEEK);
    }

    function test_TrackerPaysOncePerPeriod() public {
        uint256 id = _active();
        vm.prank(driver);
        ride.depositFares(id, 100e6);

        vm.prank(tracker);
        vm.expectRevert(OwnRide.AlreadyPaidThisPeriod.selector); // deposit covers period 0
        ride.trackerPay(id);

        vm.warp(block.timestamp + WEEK);
        vm.prank(tracker);
        ride.trackerPay(id);
        assertEq(ride.getAgreement(id).fares, 75e6);

        vm.prank(tracker);
        vm.expectRevert(OwnRide.AlreadyPaidThisPeriod.selector);
        ride.trackerPay(id);
    }

    function test_TrackerPayWithSigIsGaslessAndSlotBound() public {
        uint256 trackerPk = 0x7AC;
        address dev = vm.addr(trackerPk);
        uint256 id = _active();
        vm.prank(owner);
        ride.setTracker(id, dev, 0);
        vm.prank(driver);
        ride.depositFares(id, 100e6);
        vm.warp(block.timestamp + WEEK);
        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                _domain(),
                keccak256(abi.encode(ride.TRACKER_PAY_TYPEHASH(), id, ride.currentSlot(id)))
            )
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(trackerPk, digest);
        vm.prank(attacker);
        ride.trackerPayWithSig(id, abi.encodePacked(r, s, v));
        assertEq(ride.getAgreement(id).fares, 75e6);
        vm.warp(block.timestamp + WEEK); // old signature is for the old slot
        vm.expectRevert(OwnRide.NotTracker.selector);
        ride.trackerPayWithSig(id, abi.encodePacked(r, s, v));
    }

    function _domain() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("OwnRide"),
                keccak256("1"),
                block.chainid,
                address(ride)
            )
        );
    }

    function test_StolenTrackerKeyCannotMoveMoney() public {
        uint256 id = _active();
        vm.prank(driver);
        ride.depositFares(id, 100e6);
        vm.startPrank(tracker);
        vm.expectRevert(OwnRide.NotDriver.selector);
        ride.withdrawFares(id, 100e6);
        vm.expectRevert(OwnRide.NotOwner.selector);
        ride.setTracker(id, attacker, 0);
        vm.expectRevert(OwnRide.NotAssistant.selector);
        ride.extend(id);
        vm.stopPrank();
        assertEq(usd.balanceOf(tracker), 0);
    }

    function test_RevokedTrackerIsDead() public {
        uint256 id = _active();
        vm.prank(owner);
        ride.setTracker(id, address(0), 0);
        vm.warp(block.timestamp + WEEK);
        vm.prank(tracker);
        vm.expectRevert(OwnRide.NotTracker.selector);
        ride.trackerPay(id);
    }

    function test_LocksAfterGrace() public {
        uint256 id = _active();
        vm.warp(block.timestamp + WEEK + GRACE);
        assertTrue(ride.isUnlocked(id));
        vm.warp(block.timestamp + 1);
        assertFalse(ride.isUnlocked(id));
        vm.prank(driver);
        ride.pay(id, INST);
        assertTrue(ride.isUnlocked(id));
    }

    function test_AssistantExtensionsAreBounded() public {
        uint256 id = _active();
        uint64 lock0 = ride.lockAt(id);
        vm.startPrank(assistant);
        ride.extend(id);
        ride.extend(id);
        vm.expectRevert(OwnRide.ExtensionLimit.selector);
        ride.extend(id);
        vm.stopPrank();
        assertEq(ride.lockAt(id), lock0 + 2 days);
        vm.warp(block.timestamp + 31 days);
        vm.prank(assistant);
        ride.extend(id);
    }

    function test_NoRepossessionInGrace() public {
        uint256 id = _active();
        vm.warp(block.timestamp + WEEK + GRACE);
        vm.prank(owner);
        vm.expectRevert(OwnRide.StillInGrace.selector);
        ride.repossess(id);
    }

    function test_RepossessBeforeThird() public {
        uint256 id = _active();
        vm.warp(block.timestamp + WEEK + GRACE + 1);
        vm.prank(owner);
        ride.repossess(id);
        assertEq(ride.ownerOf(id), owner);
    }

    function test_ProtectedNeedsArbiter() public {
        uint256 id = _active();
        vm.prank(driver);
        ride.pay(id, 100e6); // 140 of 400 paid: over a third
        assertTrue(ride.isProtected(id));
        vm.warp(ride.lockAt(id) + 1);
        vm.prank(owner);
        vm.expectRevert(OwnRide.ArbiterRequired.selector);
        ride.repossess(id);
        vm.prank(arbiter);
        ride.approveRepossession(id);
        vm.prank(owner);
        ride.repossess(id);
        assertEq(ride.ownerOf(id), owner);
    }

    function test_FinalPaymentTransfersTitle() public {
        uint256 id = _active();
        uint256 balBefore = usd.balanceOf(driver);
        vm.prank(driver);
        ride.pay(id, 1_000e6 - DEPOSIT); // overpays: capped to what is owed
        assertEq(ride.ownerOf(id), driver);
        assertEq(uint8(ride.getAgreement(id).status), uint8(OwnRide.Status.Completed));
        assertEq(balBefore - usd.balanceOf(driver), PRICE - DEPOSIT);
        assertEq(ride.ownershipBps(id), 10_000);
        assertTrue(ride.isUnlocked(id));
    }

    function test_TrackerIdentityChecked() public {
        vm.prank(tracker);
        uint256 agentId = reg.register();
        _create(agentId);
        vm.prank(attacker);
        uint256 other = reg.register();
        vm.expectRevert(OwnRide.TrackerIdentityMismatch.selector);
        _create(other);
    }

    function test_CancelPendingBurnsTitle() public {
        uint256 id = _create(0);
        vm.prank(owner);
        ride.cancel(id);
        vm.expectRevert();
        ride.ownerOf(id);
    }

    function test_TokenURI() public {
        uint256 id = _active();
        assertGt(bytes(ride.tokenURI(id)).length, 100);
    }

    function testFuzz_PaidNeverExceedsPrice(uint96[5] calldata amounts) public {
        uint256 id = _active();
        usd.mint(driver, 10_000e6);
        for (uint256 i; i < amounts.length; i++) {
            uint256 amt = bound(amounts[i], 1, 300e6);
            if (uint8(ride.getAgreement(id).status) != uint8(OwnRide.Status.Active)) break;
            uint64 before = ride.getAgreement(id).paidUntil;
            vm.prank(driver);
            ride.pay(id, amt);
            assertGe(ride.getAgreement(id).paidUntil, before);
            assertLe(ride.getAgreement(id).paid, PRICE);
        }
    }
}
