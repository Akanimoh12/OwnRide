// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice ERC-8004 identity registries are ERC-721 based: each agent id is a token owned by the agent.
interface IERC8004Identity {
    function ownerOf(uint256 agentId) external view returns (address);
}
