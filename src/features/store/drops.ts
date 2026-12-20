import 'server-only';
import { createThirdwebClient, getContract, readContract, defineChain } from 'thirdweb';
import { resolveEditionId } from './editions';
import { isRetiredDrop, dropEditionQuantity } from '@/sites/wilderworld/marketplace/drop-products';

/**
 * Live availability for a drop edition, read straight from the WilderClothing
 * contract: `remaining = cap - minted`. The cap is also enforced on-chain, so this
 * read is for display only and fails loud rather than guessing.
 */

const CLOTHING_ADDRESS = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const Z_CHAIN_MAINNET = 9369;
const EDITION_METHOD =
  'function editions(bytes32) view returns (bytes32 productId, bytes32 colorwayId, uint64 cap, uint64 minted, string uri)';

export type DropAvailability = { total: number; remaining: number; finalMinted?: number };

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export async function dropAvailability(productId: string, variantId: string): Promise<DropAvailability> {
  const editionId = resolveEditionId(productId, variantId) as `0x${string}`;
  const client = createThirdwebClient({ secretKey: requireEnv('THIRDWEB_SECRET_KEY') });
  const contract = getContract({
    client,
    chain: defineChain({ id: Z_CHAIN_MAINNET, rpc: requireEnv('ZCHAIN_RPC_URL') }),
    address: CLOTHING_ADDRESS,
  });
  const edition = await readContract({ contract, method: EDITION_METHOD, params: [editionId] });
  const cap = Number(edition[2]);
  const minted = Number(edition[3]);
  if (!Number.isSafeInteger(cap) || cap <= 0 || !Number.isSafeInteger(minted) || minted < 0 || minted > cap) {
    throw new Error('Invalid on-chain supply');
  }
  if (isRetiredDrop(variantId)) {
    if (cap !== dropEditionQuantity(variantId)) throw new Error('Unexpected retired edition cap');
    return { total: cap, remaining: 0, finalMinted: minted };
  }
  return { total: cap, remaining: cap - minted };
}
