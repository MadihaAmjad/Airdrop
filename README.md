# Airdrop Token Frontend

This project is a React + TypeScript frontend for interacting with an airdrop token smart contract on Binance Smart Chain (BSC) and BSC Testnet.

It supports:
- connecting a wallet
- switching to BSC Testnet or Mainnet
- loading a deployed contract
- claiming tokens if the wallet is whitelisted
- adding/removing whitelist entries (owner only)
- deploying a new contract from a private key

## Step 1: Install dependencies

Run:

```bash
npm install
```

## Step 2: Start the frontend

Run:

```bash
npm run dev
```

Open the local URL shown in the terminal, usually:

```text
http://localhost:5173/
```

## Step 3: Start the deployment server

This project includes a local API for deploying the smart contract from a private key.

Run:

```bash
node server/index.mjs
```

The server will start on:

```text
http://localhost:3001
```

## Step 4: Connect your wallet

Use MetaMask or another wallet that supports BSC networks.

1. Click Connect Wallet
2. Choose Binance Smart Chain Testnet or Mainnet
3. Approve the network switch if prompted

## Step 5: Deploy the contract

If you want to deploy the contract yourself:

1. Make sure your wallet has enough funds on the selected network
2. Paste a private key into the Deploy Contract section
3. Click Deploy Contract

The deployed contract address will be filled into the contract address field automatically.

## Step 6: Use the deployed contract

After deployment:

1. Paste the deployed contract address in the Contract Address field
2. Connect your wallet
3. Use the claim and whitelist sections

## Step 7: Claim tokens

To claim:

1. Make sure your wallet address is whitelisted
2. Click Claim for Myself

If you are not whitelisted, the contract will reject the claim.

## Step 8: Build for production

To create a production build:

```bash
npm run build
```

## Important security notes

- Never share your private key with anyone.
- Use a test wallet with small funds first.
- For production, use a secure backend and do not expose private keys in frontend code.

## Smart contract location

The Solidity contract is available at:

```text
contracts/AirdropToken.sol
```

## Network details

- BSC Testnet: `0x61`
- BSC Mainnet: `0x38`


