// BOT Chain network configuration — driven by VITE_CHAIN_ID so the same
// build can target either network. Defaults to Mainnet (677) since that's
// what a submitted/live deployment needs; set VITE_CHAIN_ID=968 in .env to
// point the app at Testnet during development instead.
const BOT_CHAIN_NETWORKS = {
  677: {
    chainId: '0x2a5', // 677 in hex
    chainName: 'BOT Chain',
    nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 },
    rpcUrls: ['https://rpc.botchain.ai'],
    blockExplorerUrls: ['https://scan.botchain.ai/'],
  },
  968: {
    chainId: '0x3c8', // 968 in hex
    chainName: 'BOT Chain Testnet',
    nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 },
    rpcUrls: ['https://rpc.bohr.life'],
    blockExplorerUrls: ['https://scan.bohr.life/'],
  },
} as const;

const configuredChainId = Number(import.meta.env.VITE_CHAIN_ID) || 677;
export const CHAIN_ID_DEC = configuredChainId in BOT_CHAIN_NETWORKS ? configuredChainId : 677;
export const CHAIN = BOT_CHAIN_NETWORKS[CHAIN_ID_DEC as keyof typeof BOT_CHAIN_NETWORKS];
export const EXPLORER_BASE = CHAIN.blockExplorerUrls[0].replace(/\/$/, '');
export const IS_MAINNET = CHAIN_ID_DEC === 677;

export const BOT_CHAIN_LINKS = {
  bridge: 'https://bridge.botchain.ai',
  dex: 'https://dex.botchain.ai',
  faucet: 'https://faucet.botchain.ai/basic',
  wallet: 'https://wallet.botchain.ai',
} as const;

// Set after you run scripts/deploy.js in axon-project — see .env.example.
export const MARKETPLACE_ADDRESS = import.meta.env.VITE_AXON_MARKETPLACE_ADDRESS as string | undefined;
export const ASSET_ADDRESS = import.meta.env.VITE_AXON_ASSET_ADDRESS as string | undefined;
export const contractsConfigured = Boolean(MARKETPLACE_ADDRESS && ASSET_ADDRESS);

// Real bridged USDT on BOT Chain Mainnet (6 decimals) — verified via the
// chain's Blockscout API and CoinGecko, see the repo README for details.
// Used only to hide the testnet-only "mint test aUSD" faucet button when
// the configured asset is real USDT, which has no public mint().
export const USDT_ADDRESS = '0xaBabc7Ddc03e501d190C676BF3d92ef0e6e87a3C';
export const canMintAsset = Boolean(ASSET_ADDRESS) && ASSET_ADDRESS?.toLowerCase() !== USDT_ADDRESS.toLowerCase();

// Known settlement-token symbols by address (lowercase), checked BEFORE
// trusting a live on-chain symbol() call. Real Tether/USDT deployments are
// notorious for a non-standard symbol()/name() ABI encoding on many chains,
// so a live call can revert or return garbage where decimals() succeeds
// fine — this lookup means the label is correct regardless. (Same fix
// applied to Botfolio and Meridian after hardcoded "mUSD" labels kept
// showing on real-USDT deployments — applying it here up front instead of
// waiting to hit it a third time.)
export const KNOWN_TOKEN_SYMBOLS: Record<string, string> = {
  [USDT_ADDRESS.toLowerCase()]: 'USDT',
};

export const ASSET_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function mint(address to, uint256 amount)',
] as const;

export const MARKETPLACE_ABI = [
  'function agentCount() view returns (uint256)',
  'function subscriptionCount() view returns (uint256)',
  'function registerAgent(string name, string metadataURI, uint256 pricePerPeriod, uint256 periodDuration, address attestor) returns (uint256)',
  'function setActive(uint256 agentId, bool active)',
  'function setAttestor(uint256 agentId, address attestor)',
  'function subscribe(uint256 agentId) returns (uint256)',
  'function completeSubscription(uint256 subscriptionId)',
  'function claimRefund(uint256 subscriptionId)',
  'function completionRateBps(uint256 agentId) view returns (uint256)',
  'function getAgent(uint256 agentId) view returns (tuple(address operator, address attestor, string name, string metadataURI, uint256 pricePerPeriod, uint256 periodDuration, uint256 subscriberCount, uint256 completedPeriods, uint256 totalRevenue, bool active))',
  'function getSubscription(uint256 subscriptionId) view returns (tuple(uint256 agentId, address subscriber, uint256 amount, uint256 purchasedAt, uint256 deadline, uint8 status))',
  'event AgentRegistered(uint256 indexed agentId, address indexed operator, string name, uint256 pricePerPeriod, uint256 periodDuration)',
  'event Subscribed(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed subscriber, uint256 amount, uint256 deadline)',
  'event SubscriptionCompleted(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed operator, uint256 amount)',
  'event SubscriptionRefunded(uint256 indexed subscriptionId, uint256 indexed agentId, address indexed subscriber, uint256 amount)',
] as const;

export const SUB_STATUS = ['Active', 'Completed', 'Refunded'] as const;
