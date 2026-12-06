// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

/// @notice Minimal ERC-8004-style identity registry for local runs: register() mints the next agent id.
contract MockIdentityRegistry is ERC721 {
    uint256 public next = 1;

    constructor() ERC721("Agent Identity", "AGENT") {}

    function register() external returns (uint256 agentId) {
        agentId = next++;
        _mint(msg.sender, agentId);
    }
}
