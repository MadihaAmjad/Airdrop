import cors from 'cors'
import express from 'express'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ethers } from 'ethers'
import solc from 'solc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
const contractPath = path.join(projectRoot, 'contracts', 'AirdropToken.sol')

const RPC_URLS = {
  testnet: 'https://data-seed-prebsc-1-s1.binance.org:8545/',
  mainnet: 'https://bsc-dataseed.binance.org/',
}

const resolveImport = (importPath) => {
  const candidates = []

  if (importPath.startsWith('@openzeppelin/')) {
    candidates.push(path.join(projectRoot, 'node_modules', importPath))
  }

  candidates.push(path.join(path.dirname(contractPath), importPath))
  candidates.push(path.join(projectRoot, importPath))

  const resolved = candidates.find((candidate) => existsSync(candidate))
  if (!resolved) {
    throw new Error(`Unable to resolve import: ${importPath}`)
  }

  return resolved
}

const compileContract = () => {
  const source = readFileSync(contractPath, 'utf8')
  const input = {
    language: 'Solidity',
    sources: {
      'AirdropToken.sol': {
        content: source,
      },
    },
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode.object'],
        },
      },
    },
  }

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), {
      import: (importPath) => {
        const resolvedPath = resolveImport(importPath)
        return {
          contents: readFileSync(resolvedPath, 'utf8'),
        }
      },
    }),
  )

  const contractOutput = output.contracts['AirdropToken.sol'].AirdropToken
  if (!contractOutput) {
    throw new Error('Compilation did not produce a contract artifact.')
  }

  return {
    abi: contractOutput.abi,
    bytecode: contractOutput.evm.bytecode.object,
  }
}

const app = express()
app.use(cors({ origin: true }))
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.post('/api/deploy', async (req, res) => {
  try {
    const { privateKey, network = 'testnet', rpcUrl } = req.body || {}

    if (!privateKey) {
      return res.status(400).json({ error: 'Private key is required.' })
    }

    const selectedRpcUrl = rpcUrl || RPC_URLS[network] || RPC_URLS.testnet
    const provider = new ethers.JsonRpcProvider(selectedRpcUrl)
    const wallet = new ethers.Wallet(privateKey, provider)
    const { abi, bytecode } = compileContract()
    const factory = new ethers.ContractFactory(abi, bytecode, wallet)
    const contract = await factory.deploy()
    await contract.waitForDeployment()

    return res.json({
      address: await contract.getAddress(),
      network,
      rpcUrl: selectedRpcUrl,
      txHash: contract.deploymentTransaction()?.hash ?? null,
    })
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Deployment failed',
    })
  }
})

app.listen(3001, () => {
  console.log('Deploy API listening on http://localhost:3001')
})
