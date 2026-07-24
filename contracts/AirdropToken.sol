// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract AirdropToken is ERC20, Ownable {
    uint256 public constant AIRDROP_AMOUNT = 100 * 10 ** 18;

    mapping(address => bool) public whitelist;
    mapping(address => bool) public hasClaimed;

    constructor() ERC20("Airdrop Token", "ADT") Ownable(msg.sender) {}

    /// @notice Add users to whitelist
    function addToWhitelist(address[] calldata users) external onlyOwner {
        for (uint256 i = 0; i < users.length; i++) {
            whitelist[users[i]] = true;
        }
    }

    /// @notice Remove users from whitelist
    function removeFromWhitelist(address[] calldata users) external onlyOwner {
        for (uint256 i = 0; i < users.length; i++) {
            whitelist[users[i]] = false;
        }
    }

    /// @notice Claim airdrop tokens (only once)
    function claim() external {
        require(whitelist[msg.sender], "Not whitelisted");
        require(!hasClaimed[msg.sender], "Already claimed");

        hasClaimed[msg.sender] = true;
        _mint(msg.sender, AIRDROP_AMOUNT);
    }
}
