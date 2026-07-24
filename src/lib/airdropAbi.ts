export const airdropAbi = [
  'function owner() view returns (address)',
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function whitelist(address account) view returns (bool)',
  'function hasClaimed(address account) view returns (bool)',
  'function AIRDROP_AMOUNT() view returns (uint256)',
  'function claim() external',
  'function addToWhitelist(address[] users) external',
  'function removeFromWhitelist(address[] users) external',
] as const
