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

const main = async () => {
  const privateKey = process.env.PRIVATE_KEY
  const network = process.env.NETWORK || 'testnet'
  const rpcUrl = process.env.RPC_URL || RPC_URLS[network] || RPC_URLS.testnet

  if (!privateKey) {
    throw new Error('Set PRIVATE_KEY in the environment before deploying.')
  }

  const { abi, bytecode } = compileContract()
  const provider = new ethers.JsonRpcProvider(rpcUrl)
  const wallet = new ethers.Wallet(privateKey, provider)
  const factory = new ethers.ContractFactory(abi, bytecode, wallet)
  const contract = await factory.deploy()
  await contract.waitForDeployment()

  console.log(JSON.stringify({
    address: await contract.getAddress(),
    network,
    rpcUrl,
  }, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
