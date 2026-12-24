/**
 * Which items may be listed or bought. Enforced on the server because the list and buy
 * routes take a contract and token from the client: hiding the panel is not enough.
 *
 * For now only daily drops trade, and only once every copy is sold or 24 hours after
 * release, whichever comes first, so resale does not compete with our own sale. Cancelling is never restricted.
 */
import 'server-only';
import { getContract, readContract } from 'thirdweb';
import { dropAvailability } from '@/features/store/drops';
import { findEdition } from '@/features/store/editions';
import { isDropTradingOpen, isDropVariant } from '@/sites/wilderworld/marketplace/drop-products';
import { STORE_CATALOGUE_TRADING_ENABLED } from '@/sites/wilderworld/marketplace/launch-flags';
import { getReadContext } from './custody';
import { MarketplaceError } from './http';
import { sameAddress } from './listing-id';

export const CLOTHING_ADDRESS = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const TOKEN_EDITION_METHOD = 'function tokenEdition(uint256 tokenId) view returns (bytes32)';

/** Throw unless this token is one players may trade right now. */
export async function assertTradeable(nftContract: string, tokenId: bigint): Promise<void> {
  const refuse = () => new MarketplaceError(403, 'This item cannot be traded yet.');
  if (!sameAddress(nftContract, CLOTHING_ADDRESS)) throw refuse();

  const { client, chain } = getReadContext();
  const editionId = await readContract({
    contract: getContract({ client, chain, address: CLOTHING_ADDRESS }),
    method: TOKEN_EDITION_METHOD,
    params: [tokenId],
  });
  const edition = findEdition(editionId);
  if (!edition) throw refuse();

  if (!isDropVariant(edition.colorway)) {
    if (STORE_CATALOGUE_TRADING_ENABLED) return;
    throw refuse();
  }
  if (isDropTradingOpen(edition.colorway)) return;
  // Within its first 24 hours: open only if every copy has been minted.
  const { remaining } = await dropAvailability(edition.sourceId, edition.colorway);
  if (remaining > 0) {
    throw new MarketplaceError(403, 'Trading for this drop opens once it has sold out, or 24 hours after release.');
  }
}
