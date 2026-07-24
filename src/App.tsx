import { useEffect, useMemo, useState } from 'react'
import {
  BrowserProvider,
  Contract,
  formatUnits,
  isAddress,
  type Eip1193Provider,
  type TransactionReceipt,
} from 'ethers'
import './App.css'
import { airdropAbi } from './lib/airdropAbi'

type ContractState = {
  owner: string
  tokenName: string
  tokenSymbol: string
  tokenDecimals: number
  airdropAmount: bigint
  balance: bigint
  isWhitelisted: boolean
  hasClaimed: boolean
}

type AirdropContract = Contract & {
  owner(): Promise<string>
  name(): Promise<string>
  symbol(): Promise<string>
  decimals(): Promise<number>
  balanceOf(account: string): Promise<bigint>
  whitelist(account: string): Promise<boolean>
  hasClaimed(account: string): Promise<boolean>
  AIRDROP_AMOUNT(): Promise<bigint>
  claim(): Promise<{ wait(): Promise<TransactionReceipt> }>
  addToWhitelist(users: string[]): Promise<{ wait(): Promise<TransactionReceipt> }>
  removeFromWhitelist(users: string[]): Promise<{ wait(): Promise<TransactionReceipt> }>
}

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
    }
  }
}

type NetworkName = 'mainnet' | 'testnet'

type NetworkConfig = {
  chainId: string
  chainName: string
  rpcUrl: string
  blockExplorerUrl: string
}

const BSC_MAINNET: NetworkConfig = {
  chainId: '0x38',
  chainName: 'Binance Smart Chain',
  rpcUrl: 'https://bsc-dataseed.binance.org/',
  blockExplorerUrl: 'https://bscscan.com/',
}

const BSC_TESTNET: NetworkConfig = {
  chainId: '0x61',
  chainName: 'Binance Smart Chain Testnet',
  rpcUrl: 'https://data-seed-prebsc-1-s1.binance.org:8545/',
  blockExplorerUrl: 'https://testnet.bscscan.com/',
}

const NETWORKS: Record<NetworkName, NetworkConfig> = {
  mainnet: BSC_MAINNET,
  testnet: BSC_TESTNET,
}

const normalizeChainId = (value: string) => {
  if (!value) {
    return ''
  }

  if (value.startsWith('0x')) {
    return value.toLowerCase()
  }

  return `0x${Number(value).toString(16)}`
}

const formatAmount = (value: bigint, decimals: number) =>
  Number(formatUnits(value, decimals)).toLocaleString(undefined, {
    maximumFractionDigits: 4,
  })

const parseAddressList = (value: string) =>
  value
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean)

function App() {
  const [contractAddress, setContractAddress] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [state, setState] = useState<ContractState | null>(null)
  const [whitelistInput, setWhitelistInput] = useState('')
  const [removeWhitelistInput, setRemoveWhitelistInput] = useState('')
  const [deployPrivateKey, setDeployPrivateKey] = useState('')
  const [signer, setSigner] = useState<Awaited<ReturnType<BrowserProvider['getSigner']>> | null>(null)
  const [contract, setContract] = useState<AirdropContract | null>(null)
  const [chainId, setChainId] = useState('')
  const [network, setNetwork] = useState<NetworkName>('testnet')

  const connectedAddress = useMemo(() => walletAddress || 'No wallet connected', [walletAddress])

  const refreshContractState = async (loadedContract: AirdropContract, account: string) => {
    const [owner, tokenName, tokenSymbol, tokenDecimals, airdropAmount, balance, isWhitelisted, hasClaimed] = await Promise.all([
      loadedContract.owner(),
      loadedContract.name(),
      loadedContract.symbol(),
      loadedContract.decimals(),
      loadedContract.AIRDROP_AMOUNT(),
      account ? loadedContract.balanceOf(account) : Promise.resolve(0n),
      account ? loadedContract.whitelist(account) : Promise.resolve(false),
      account ? loadedContract.hasClaimed(account) : Promise.resolve(false),
    ])

    setState({
      owner,
      tokenName,
      tokenSymbol,
      tokenDecimals,
      airdropAmount,
      balance,
      isWhitelisted,
      hasClaimed,
    })
  }

  useEffect(() => {
    if (!window.ethereum || !contractAddress || !isAddress(contractAddress)) {
      return
    }

    const init = async () => {
      try {
        setLoading(true)
        setError('')
        const browserProvider = new BrowserProvider(window.ethereum as Eip1193Provider)
        const loadedContract = new Contract(contractAddress, airdropAbi, browserProvider) as unknown as AirdropContract
        setContract(loadedContract)
        await refreshContractState(loadedContract, walletAddress)
        const currentChainId = (await browserProvider.send('eth_chainId', [])) as string
        setChainId(normalizeChainId(currentChainId))
      } catch (caughtError) {
        setError((caughtError as Error).message)
      } finally {
        setLoading(false)
      }
    }

    void init()
  }, [contractAddress, walletAddress])

  const connectWallet = async () => {
    try {
      setError('')
      setSuccess('')
      if (!window.ethereum) {
        throw new Error('MetaMask or another Ethereum wallet provider is required.')
      }

      const selectedNetwork = NETWORKS[network]

      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: selectedNetwork.chainId }],
        })
      } catch (switchError) {
        if ((switchError as { code?: number }).code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: selectedNetwork.chainId,
              chainName: selectedNetwork.chainName,
              nativeCurrency: {
                name: 'BNB',
                symbol: 'BNB',
                decimals: 18,
              },
              rpcUrls: [selectedNetwork.rpcUrl],
              blockExplorerUrls: [selectedNetwork.blockExplorerUrl],
            }],
          })
        }
      }

      const browserProvider = new BrowserProvider(window.ethereum as Eip1193Provider)
      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts',
      })) as string[]

      if (!accounts.length) {
        throw new Error('No wallet accounts were available.')
      }

      const signerInstance = await browserProvider.getSigner()
      const address = await signerInstance.getAddress()
      const currentChainId = (await browserProvider.send('eth_chainId', [])) as string

      setSigner(signerInstance)
      setWalletAddress(address)
      setConnected(true)
      setChainId(normalizeChainId(currentChainId))
      setSuccess(`Wallet connected successfully. You are ready to claim on ${selectedNetwork.chainName}.`)

      if (contract) {
        await refreshContractState(contract, address)
      }
    } catch (caughtError) {
      setError((caughtError as Error).message)
    }
  }

  const handleClaim = async () => {
    if (!contract || !signer) {
      setError('Connect your wallet before claiming.')
      return
    }

    try {
      setLoading(true)
      setError('')
      setSuccess('')

      if (!state?.isWhitelisted) {
        throw new Error('Your wallet is not whitelisted for this airdrop.')
      }

      if (state.hasClaimed) {
        throw new Error('You have already claimed your tokens.')
      }

      const connectedContract = contract.connect(signer) as unknown as AirdropContract
      const tx = await connectedContract.claim()
      const receipt = (await tx.wait()) as TransactionReceipt
      setSuccess(`Claim successful. Tx hash: ${receipt.hash}`)
      await refreshContractState(contract, walletAddress)
    } catch (caughtError) {
      setError((caughtError as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleAddToWhitelist = async () => {
    if (!contract || !signer) {
      setError('Connect your wallet before updating the whitelist.')
      return
    }

    try {
      setLoading(true)
      setError('')
      setSuccess('')
      const entries = parseAddressList(whitelistInput)
      if (!entries.length) {
        throw new Error('Add at least one address to the whitelist.')
      }

      const invalidAddress = entries.find((entry) => !isAddress(entry))
      if (invalidAddress) {
        throw new Error(`Invalid address: ${invalidAddress}`)
      }

      const connectedContract = contract.connect(signer) as unknown as AirdropContract
      const tx = await connectedContract.addToWhitelist(entries)
      const receipt = (await tx.wait()) as TransactionReceipt
      setSuccess(`Whitelist updated. Tx hash: ${receipt.hash}`)
    } catch (caughtError) {
      setError((caughtError as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveFromWhitelist = async () => {
    if (!contract || !signer) {
      setError('Connect your wallet before removing whitelist entries.')
      return
    }

    try {
      setLoading(true)
      setError('')
      setSuccess('')
      const entries = parseAddressList(removeWhitelistInput)
      if (!entries.length) {
        throw new Error('Add at least one address to remove from the whitelist.')
      }

      const invalidAddress = entries.find((entry) => !isAddress(entry))
      if (invalidAddress) {
        throw new Error(`Invalid address: ${invalidAddress}`)
      }

      const connectedContract = contract.connect(signer) as unknown as AirdropContract
      const tx = await connectedContract.removeFromWhitelist(entries)
      const receipt = (await tx.wait()) as TransactionReceipt
      setSuccess(`Whitelist entries removed. Tx hash: ${receipt.hash}`)
    } catch (caughtError) {
      setError((caughtError as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleDeploy = async () => {
    try {
      setLoading(true)
      setError('')
      setSuccess('')

      if (!deployPrivateKey.trim()) {
        throw new Error('Enter a private key before deploying.')
      }

      const response = await fetch('http://localhost:3001/api/deploy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          privateKey: deployPrivateKey.trim(),
          network,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Deployment failed.')
      }

      setContractAddress(data.address)
      setSuccess(`Contract deployed successfully at ${data.address}`)
    } catch (caughtError) {
      setError((caughtError as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">BSC-ready dapp</p>
          <h1>Airdrop Token Claim</h1>
        </div>
        <button type="button" className="primary-btn" onClick={connectWallet}>
          {connected ? `Connected: ${connectedAddress}` : 'Connect Wallet'}
        </button>
      </header>

      <div className="status-strip">
        <label className="inline-field">
          <span>Contract Address</span>
          <input
            value={contractAddress}
            onChange={(event) => setContractAddress(event.target.value)}
            placeholder="0x..."
          />
        </label>
        <div className="pill-group">
          <label className="inline-field" style={{ minWidth: '220px' }}>
            <span>Network</span>
            <select value={network} onChange={(event) => setNetwork(event.target.value as NetworkName)}>
              <option value="testnet">Binance Smart Chain Testnet</option>
              <option value="mainnet">Binance Smart Chain Mainnet</option>
            </select>
          </label>
          <span className="pill">{connected ? 'Wallet Ready' : 'Wallet Offline'}</span>
          <span className="pill">{chainId ? `Chain: ${chainId}` : 'Chain: unknown'}</span>
          <span className="pill">{loading ? 'Loading...' : 'Idle'}</span>
        </div>
      </div>

      {error ? <div className="notice error">{error}</div> : null}
      {success ? <div className="notice success">{success}</div> : null}

      <main className="dashboard-grid">
        <section className="card card-wide">
          <div className="card-header">
            <h2>Token Overview</h2>
            <span className="metric-badge">{NETWORKS[network].chainName}</span>
          </div>

          {state ? (
            <div className="stats-grid">
              <div className="stat-box">
                <span>Token</span>
                <strong>{state.tokenName}</strong>
                <small>{state.tokenSymbol}</small>
              </div>
              <div className="stat-box">
                <span>Owner</span>
                <strong>{state.owner.slice(0, 8)}...{state.owner.slice(-6)}</strong>
              </div>
              <div className="stat-box">
                <span>Airdrop Amount</span>
                <strong>{formatAmount(state.airdropAmount, state.tokenDecimals)}</strong>
              </div>
              <div className="stat-box">
                <span>Your Balance</span>
                <strong>{formatAmount(state.balance, state.tokenDecimals)}</strong>
              </div>
              <div className="stat-box">
                <span>Whitelisted</span>
                <strong>{state.isWhitelisted ? 'Yes' : 'No'}</strong>
              </div>
              <div className="stat-box">
                <span>Claimed</span>
                <strong>{state.hasClaimed ? 'Yes' : 'No'}</strong>
              </div>
            </div>
          ) : (
            <p className="empty-state">Enter a valid contract address and connect your wallet to load the token details.</p>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Claim Tokens</h2>
          </div>
          <p className="helper-text">Your wallet must be whitelisted and have not claimed before.</p>
          <button type="button" className="primary-btn" onClick={handleClaim}>
            Claim for Myself
          </button>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Owner: Add to Whitelist</h2>
          </div>
          <p className="helper-text">Paste one or more addresses separated by commas or new lines.</p>
          <textarea
            value={whitelistInput}
            onChange={(event) => setWhitelistInput(event.target.value)}
            placeholder="0x1234...\n0x5678..."
          />
          <button type="button" className="secondary-btn" onClick={handleAddToWhitelist}>
            Add to Whitelist
          </button>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Owner: Remove from Whitelist</h2>
          </div>
          <textarea
            value={removeWhitelistInput}
            onChange={(event) => setRemoveWhitelistInput(event.target.value)}
            placeholder="0x1234...\n0x5678..."
          />
          <button type="button" className="secondary-btn" onClick={handleRemoveFromWhitelist}>
            Remove from Whitelist
          </button>
        </section>

        <section className="card card-wide">
          <div className="card-header">
            <h2>Deploy Your Own Contract</h2>
          </div>
          <p className="helper-text">Paste a private key for a funded wallet on the selected network. The contract will be deployed and the new address will be used automatically.</p>
          <label className="field-stack">
            <span>Private Key</span>
            <input
              value={deployPrivateKey}
              onChange={(event) => setDeployPrivateKey(event.target.value)}
              placeholder="0x..."
              type="password"
            />
          </label>
          <button type="button" className="primary-btn" onClick={handleDeploy}>
            Deploy Contract
          </button>
        </section>
      </main>
    </div>
  )
}

export default App
