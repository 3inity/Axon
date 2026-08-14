// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Demo/testnet-only stablecoin standing in for a real USD-pegged
/// asset (e.g. a bridged USDC) that users pay AI agent subscriptions with.
/// Anyone can mint for testing purposes — this contract is NOT meant to
/// hold real value and must be swapped for a real stablecoin before any
/// Mainnet deployment.
contract AxonUSD is ERC20 {
    constructor() ERC20("Axon Mock USD", "aUSD") {
        _mint(msg.sender, 1_000_000 ether);
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
