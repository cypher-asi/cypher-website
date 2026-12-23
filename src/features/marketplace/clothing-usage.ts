/**
 * Read-only clothing equip-state helper. Server-only (shares the rail's RPC/client
 * config via getReadContext). A WilderClothing token that is in in-game use (equipped)
 * is locked against transfer on-chain, so it cannot be sold — a listing of it could
 * never fill. The trade panel uses this to gate listing on an unlocked token.
 */
import 'server-only';
import { getContract, readContract } from 'thirdweb';
import { getReadContext } from './custody';

// WilderCollection/AttestedUsageCollection: `mapping(uint256 => Usage) public usage`,
// where Usage = (bytes32 contextId, bytes32 eligibilityHash). A token is equipped
// (in use, transfer-locked) iff its contextId is non-zero.
const USAGE_METHOD =
  'function usage(uint256 tokenId) view returns (bytes32 contextId, bytes32 eligibilityHash)';
const ZERO_BYTES32 = `0x${'0'.repeat(64)}`;

/** True when the token is currently equipped in-game (transfer-locked, so not sellable). */
export async function isClothingTokenEquipped(
  collectionAddress: string,
  tokenId: string,
): Promise<boolean> {
  const { client, chain } = getReadContext();
  const contract = getContract({ client, chain, address: collectionAddress });
  const result = await readContract({
    contract,
    method: USAGE_METHOD,
    params: [BigInt(tokenId)],
  });
  // Two return values decode to a tuple [contextId, eligibilityHash].
  const contextId = Array.isArray(result) ? (result[0] as string) : (result as unknown as string);
  return typeof contextId === 'string' && contextId.toLowerCase() !== ZERO_BYTES32;
}
