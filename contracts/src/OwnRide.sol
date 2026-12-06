// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IERC3009} from "./interfaces/IERC3009.sol";
import {IERC8004Identity} from "./interfaces/IERC8004Identity.sol";

/// @title OwnRide — fair, on-chain hire purchase for vehicles
/// @notice Each agreement escrows a vehicle title NFT. Payments in tUSD8 go straight to the owner,
///         raise the driver's share, and the final payment transfers the title to the driver.
///         The vehicle's tracker key can only pay its own agreement's instalment, once per period.
contract OwnRide is ERC721, EIP712, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using Strings for uint256;

    enum Kind { Bike, Keke, Car, Bus }
    enum Status { Pending, Active, Completed, Repossessed, Cancelled }

    struct Terms {
        uint128 price; // total price incl. deposit
        uint128 deposit;
        uint128 instalment;
        uint32 period; // seconds per instalment (1 day, 1 week, or short in demo mode)
        uint32 grace; // seconds after paidUntil before the vehicle locks
        uint32 extension; // seconds one assistant extension adds
        uint8 maxExtensions; // per rolling 30 days
    }

    struct NewAgreement {
        address driver;
        address tracker;
        uint256 trackerAgentId; // ERC-8004 agent id of the tracker (0 = none)
        address arbiter; // co-signs repossession once a third is paid
        address assistant; // may grant bounded extensions (AI assistant key)
        Kind kind;
        string model;
        string plate;
        bytes32 vinHash; // keccak256 of the chassis / VIN number, never the plain value
        Terms terms;
    }

    struct Agreement {
        address owner;
        address driver;
        address tracker;
        address arbiter;
        address assistant;
        Status status;
        Kind kind;
        bool arbiterApproved;
        uint8 extUsed;
        uint128 paid;
        uint128 carry; // partial instalment not yet converted into time
        uint128 fares; // tUSD8 the tracker can spend on instalments
        uint64 start;
        uint64 paidUntil;
        uint64 extra; // extension time granted since the last covered period
        uint64 extWindow; // start of the current 30-day extension window
        uint64 nextTrackerSlot; // first period index the tracker may still pay
        uint256 trackerAgentId;
        bytes32 vinHash;
        Terms terms;
        string model;
        string plate;
    }

    uint8 internal constant PURPOSE_PAY = 1;
    uint8 internal constant PURPOSE_FARES = 2;
    uint64 internal constant WINDOW = 30 days;
    bytes32 public constant TRACKER_PAY_TYPEHASH = keccak256("TrackerPay(uint256 id,uint64 slot)");

    IERC20 public immutable token;
    IERC8004Identity public immutable identity;
    uint256 public nextId = 1;

    mapping(uint256 => Agreement) internal _a;
    mapping(address => uint256[]) internal _byOwner;
    mapping(address => uint256[]) internal _byDriver;

    event AgreementCreated(uint256 indexed id, address indexed owner, address indexed driver, Kind kind, uint256 price);
    event Paid(uint256 indexed id, address indexed payer, uint256 amount, uint256 totalPaid, uint64 paidUntil, bool byTracker);
    event FaresDeposited(uint256 indexed id, address indexed from, uint256 amount);
    event FaresWithdrawn(uint256 indexed id, uint256 amount);
    event Extended(uint256 indexed id, address indexed by, uint64 lockAt);
    event TrackerSet(uint256 indexed id, address tracker, uint256 agentId);
    event AssistantSet(uint256 indexed id, address assistant);
    event RepossessionApproved(uint256 indexed id, address arbiter);
    event Repossessed(uint256 indexed id);
    event Completed(uint256 indexed id, address indexed driver);
    event Cancelled(uint256 indexed id);

    error BadTerms();
    error NotOwner();
    error NotDriver();
    error NotTracker();
    error NotArbiter();
    error NotAssistant();
    error WrongStatus(Status status);
    error WrongDeposit();
    error ZeroAmount();
    error AlreadyPaidThisPeriod();
    error InsufficientFares();
    error StillInGrace();
    error ArbiterRequired();
    error ExtensionLimit();
    error TrackerIdentityMismatch();

    constructor(IERC20 token_, IERC8004Identity identity_) ERC721("OwnRide Title", "RIDE") EIP712("OwnRide", "1") {
        token = token_;
        identity = identity_;
    }

    // ------------------------------------------------------------------ owner

    function createAgreement(NewAgreement calldata p) external returns (uint256 id) {
        Terms calldata t = p.terms;
        if (
            p.driver == address(0) || t.instalment == 0 || t.period == 0 || t.deposit >= t.price
                || t.instalment > t.price - t.deposit
        ) revert BadTerms();
        _checkTracker(p.tracker, p.trackerAgentId);

        id = nextId++;
        Agreement storage a = _a[id];
        a.owner = msg.sender;
        a.driver = p.driver;
        a.tracker = p.tracker;
        a.trackerAgentId = p.trackerAgentId;
        a.arbiter = p.arbiter;
        a.assistant = p.assistant;
        a.kind = p.kind;
        a.model = p.model;
        a.plate = p.plate;
        a.vinHash = p.vinHash;
        a.terms = t;
        _byOwner[msg.sender].push(id);
        _byDriver[p.driver].push(id);

        _mint(address(this), id); // title is escrowed by the agreement
        emit AgreementCreated(id, msg.sender, p.driver, p.kind, t.price);
    }

    function cancel(uint256 id) external {
        Agreement storage a = _owned(id);
        if (a.status != Status.Pending) revert WrongStatus(a.status);
        a.status = Status.Cancelled;
        _burn(id);
        emit Cancelled(id);
    }

    /// @notice Rotate or revoke (tracker = 0) the vehicle's tracker key.
    function setTracker(uint256 id, address tracker, uint256 agentId) external {
        Agreement storage a = _owned(id);
        _checkTracker(tracker, agentId);
        a.tracker = tracker;
        a.trackerAgentId = agentId;
        emit TrackerSet(id, tracker, agentId);
    }

    function setAssistant(uint256 id, address assistant) external {
        _owned(id).assistant = assistant;
        emit AssistantSet(id, assistant);
    }

    /// @notice Take the vehicle back. Only after grace (and any extension) has run out,
    ///         and only with the arbiter's approval once the driver has paid a third.
    function repossess(uint256 id) external nonReentrant {
        Agreement storage a = _owned(id);
        if (a.status != Status.Active) revert WrongStatus(a.status);
        if (block.timestamp <= lockAt(id)) revert StillInGrace();
        if (isProtected(id) && !a.arbiterApproved) revert ArbiterRequired();
        a.status = Status.Repossessed;
        _transfer(address(this), a.owner, id);
        emit Repossessed(id);
    }

    function approveRepossession(uint256 id) external {
        Agreement storage a = _a[id];
        if (msg.sender != a.arbiter || a.arbiter == address(0)) revert NotArbiter();
        if (a.status != Status.Active) revert WrongStatus(a.status);
        if (block.timestamp <= lockAt(id)) revert StillInGrace();
        a.arbiterApproved = true;
        emit RepossessionApproved(id, msg.sender);
    }

    // ------------------------------------------------------------- payments

    /// @notice Pay from msg.sender (needs tUSD8 approval). The first payment must equal the deposit.
    function pay(uint256 id, uint256 amount) external nonReentrant {
        uint256 used = _credit(id, msg.sender, amount, false);
        token.safeTransferFrom(msg.sender, _a[id].owner, used);
    }

    /// @notice Gasless payment: the payer signs an EIP-3009 ReceiveWithAuthorization to this contract,
    ///         and anyone (the relayer) submits it. The nonce binds the signature to this agreement.
    function payWithAuthorization(
        uint256 id,
        address from,
        uint256 amount,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 salt,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        IERC3009(address(token)).receiveWithAuthorization(
            from, address(this), amount, validAfter, validBefore, authNonce(id, PURPOSE_PAY, salt), v, r, s
        );
        uint256 used = _credit(id, from, amount, false);
        token.safeTransfer(_a[id].owner, used);
        if (amount > used) token.safeTransfer(from, amount - used);
    }

    /// @notice Load fares into the vehicle's wallet (held by this contract, spendable only on instalments).
    function depositFares(uint256 id, uint256 amount) external nonReentrant {
        _addFares(id, msg.sender, amount);
        token.safeTransferFrom(msg.sender, address(this), amount);
    }

    function depositFaresWithAuthorization(
        uint256 id,
        address from,
        uint256 amount,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 salt,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        _addFares(id, from, amount);
        IERC3009(address(token)).receiveWithAuthorization(
            from, address(this), amount, validAfter, validBefore, authNonce(id, PURPOSE_FARES, salt), v, r, s
        );
    }

    /// @notice The tracker's only power: pay exactly one instalment per period, from fares, to this agreement.
    function trackerPay(uint256 id) external nonReentrant {
        _trackerPay(id, msg.sender);
    }

    /// @notice Same as trackerPay, signed by the tracker and submitted by a relayer, so the device needs no gas.
    ///         The signature covers the current period only, so it cannot be replayed later.
    function trackerPayWithSig(uint256 id, bytes calldata signature) external nonReentrant {
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(TRACKER_PAY_TYPEHASH, id, currentSlot(id))));
        _trackerPay(id, ECDSA.recover(digest, signature));
    }

    /// @notice Only the driver can take fares out, and only to their own wallet.
    function withdrawFares(uint256 id, uint256 amount) external nonReentrant {
        Agreement storage a = _a[id];
        if (msg.sender != a.driver) revert NotDriver();
        if (amount > a.fares) revert InsufficientFares();
        a.fares -= uint128(amount);
        token.safeTransfer(a.driver, amount);
        emit FaresWithdrawn(id, amount);
    }

    /// @notice Bounded grace extension, granted by the owner or the owner's assistant key.
    function extend(uint256 id) external {
        Agreement storage a = _a[id];
        if (msg.sender != a.owner && (msg.sender != a.assistant || a.assistant == address(0))) revert NotAssistant();
        if (a.status != Status.Active) revert WrongStatus(a.status);
        if (block.timestamp >= a.extWindow + WINDOW) {
            a.extWindow = uint64(block.timestamp);
            a.extUsed = 0;
        }
        if (a.extUsed >= a.terms.maxExtensions) revert ExtensionLimit();
        a.extUsed++;
        a.extra += a.terms.extension;
        emit Extended(id, msg.sender, lockAt(id));
    }

    // ------------------------------------------------------------------ views

    function getAgreement(uint256 id) external view returns (Agreement memory) {
        return _a[id];
    }

    function agreementsOf(address owner) external view returns (uint256[] memory) {
        return _byOwner[owner];
    }

    function agreementsFor(address driver) external view returns (uint256[] memory) {
        return _byDriver[driver];
    }

    /// @notice Time after which the vehicle locks if no further payment arrives.
    function lockAt(uint256 id) public view returns (uint64) {
        Agreement storage a = _a[id];
        return a.paidUntil + a.terms.grace + a.extra;
    }

    function isUnlocked(uint256 id) external view returns (bool) {
        Agreement storage a = _a[id];
        if (a.status == Status.Completed) return true;
        return a.status == Status.Active && block.timestamp <= lockAt(id);
    }

    /// @notice Driver's share of the vehicle in basis points.
    function ownershipBps(uint256 id) public view returns (uint256) {
        Agreement storage a = _a[id];
        return a.terms.price == 0 ? 0 : (uint256(a.paid) * 10_000) / a.terms.price;
    }

    /// @notice Once a third is paid, repossession needs the arbiter.
    function isProtected(uint256 id) public view returns (bool) {
        Agreement storage a = _a[id];
        return uint256(a.paid) * 3 >= a.terms.price;
    }

    function currentSlot(uint256 id) public view returns (uint64) {
        Agreement storage a = _a[id];
        return uint64((block.timestamp - a.start) / a.terms.period);
    }

    function trackerCanPay(uint256 id) external view returns (bool) {
        Agreement storage a = _a[id];
        return a.status == Status.Active && currentSlot(id) >= a.nextTrackerSlot
            && a.fares >= _min(a.terms.instalment, a.terms.price - a.paid);
    }

    function authNonce(uint256 id, uint8 purpose, bytes32 salt) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), block.chainid, id, purpose, salt));
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        Agreement storage a = _a[id];
        string[4] memory kinds = ["Okada", "Keke", "Car", "Bus"];
        string[5] memory states = ["Pending", "Active", "Completed", "Repossessed", "Cancelled"];
        bytes memory json = abi.encodePacked(
            '{"name":"OwnRide Title #', id.toString(),
            '","description":"Vehicle title escrowed by an OwnRide hire-purchase agreement.","attributes":[',
            '{"trait_type":"Vehicle","value":"', kinds[uint8(a.kind)], '"},',
            '{"trait_type":"Model","value":"', a.model, '"},',
            '{"trait_type":"Plate","value":"', a.plate, '"},',
            '{"trait_type":"Status","value":"', states[uint8(a.status)], '"},',
            '{"trait_type":"Driver share (bps)","value":', ownershipBps(id).toString(), "}]}"
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    // --------------------------------------------------------------- internal

    function _credit(uint256 id, address payer, uint256 amount, bool byTracker) internal returns (uint256 used) {
        Agreement storage a = _a[id];
        if (amount == 0) revert ZeroAmount();
        Terms storage t = a.terms;

        if (a.status == Status.Pending) {
            if (amount != t.deposit) revert WrongDeposit();
            a.status = Status.Active;
            a.start = uint64(block.timestamp);
            a.paidUntil = uint64(block.timestamp) + t.period;
            a.extWindow = uint64(block.timestamp);
            a.nextTrackerSlot = 1; // the deposit covers period 0
            a.paid = uint128(amount);
            emit Paid(id, payer, amount, amount, a.paidUntil, byTracker);
            return amount;
        }
        if (a.status != Status.Active) revert WrongStatus(a.status);

        used = _min(amount, t.price - a.paid);
        a.paid += uint128(used);
        a.carry += uint128(used);
        uint256 periods = a.carry / t.instalment;
        if (periods > 0) {
            a.carry -= uint128(periods * t.instalment);
            a.paidUntil += uint64(periods * t.period);
            a.extra = 0;
        }
        emit Paid(id, payer, used, a.paid, a.paidUntil, byTracker);

        if (a.paid == t.price) {
            a.status = Status.Completed;
            _transfer(address(this), a.driver, id);
            emit Completed(id, a.driver);
        }
    }

    function _trackerPay(uint256 id, address caller) internal {
        Agreement storage a = _a[id];
        if (caller != a.tracker || a.tracker == address(0)) revert NotTracker();
        if (a.status != Status.Active) revert WrongStatus(a.status);
        uint64 slot = currentSlot(id);
        if (slot < a.nextTrackerSlot) revert AlreadyPaidThisPeriod();
        uint256 amount = _min(a.terms.instalment, a.terms.price - a.paid);
        if (a.fares < amount) revert InsufficientFares();
        a.fares -= uint128(amount);
        a.nextTrackerSlot = slot + 1;
        _credit(id, caller, amount, true);
        token.safeTransfer(a.owner, amount);
    }

    function _addFares(uint256 id, address from, uint256 amount) internal {
        Agreement storage a = _a[id];
        if (amount == 0) revert ZeroAmount();
        if (a.status != Status.Active && a.status != Status.Pending) revert WrongStatus(a.status);
        a.fares += uint128(amount);
        emit FaresDeposited(id, from, amount);
    }

    function _checkTracker(address tracker, uint256 agentId) internal view {
        if (agentId != 0 && address(identity) != address(0) && identity.ownerOf(agentId) != tracker) {
            revert TrackerIdentityMismatch();
        }
    }

    function _owned(uint256 id) internal view returns (Agreement storage a) {
        a = _a[id];
        if (msg.sender != a.owner) revert NotOwner();
    }

    function _min(uint256 x, uint256 y) internal pure returns (uint256) {
        return x < y ? x : y;
    }
}
