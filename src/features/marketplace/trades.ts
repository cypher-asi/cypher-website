/**
 * Marketplace trade builders — turn a trade request into the exact ordered
 * sequence of prepared custodial calls and execute them via the custodial rail.
 *
 * Escrow-on-list means `list` and `buy` each need an approval before the action:
 *   list = nft.setApprovalForAll(marketplace, true) → marketplace.list(...)
 *   buy  = WILD.approve(marketplace, price)         → marketplace.buy(listingId)
 * Both are returned as an ordered pair and sent as ONE atomic batched UserOp by
 * the custody layer, so the approval is effective for the action and a partial
 * trade is impossible. `cancel` needs no approval.
 *
 * All amounts are `bigint` (raw base units / tokenId); callers parse user input
 * into `bigint` before calling. Fail-loud: an inactive listing throws rather
 * than sending a doomed transaction.
 */
import {
  getContract,
  prepareContractCall,
  prepareEvent,
  parseEventLogs,
  readContract,
  waitForReceipt,
} from 'thirdweb';
import { getCustodialSigner, sendCustodialCalls, type CustodialSigner } from './custody';
import { readWildBalance } from './wild';
import type { ZeroIdentity } from './auth';
import { MarketplaceError } from './http';
import { assertTradeable } from './tradeable';
import { withSingleListing } from './open-listings';
import { isFillable } from './fillable';
import { LEGACY_MARKETPLACE_ADDRESS, sameAddress } from './listing-id';

// The marketplace `Listed` event — `listingId` is the first indexed field, so
// parsing it from the list tx receipt gives the new listing's id (the contract
// assigns it via nextListingId++), which the client needs for an instant grid.
const LISTED_EVENT = prepareEvent({
  signature:
    'event Listed(uint256 indexed listingId, address indexed seller, address indexed nftContract, uint256 tokenId, uint256 amount, uint256 price, uint8 tokenType)',
});

// Human-readable ABI fragments. Marketplace fragments verified against
// trading-contracts/contracts/NFTMarketplace.sol; approvals are the standard
// ERC-20 / ERC-721 / ERC-1155 interfaces (setApprovalForAll covers both NFT
// standards). `listings` uses unnamed returns for a deterministic tuple decode.
const LIST_METHOD =
  'function list(address nftContract, uint256 tokenId, uint256 amount, uint256 price) returns (uint256)';
const BUY_METHOD = 'function buy(uint256 listingId)';
const CANCEL_METHOD = 'function cancel(uint256 listingId)';
const LISTINGS_METHOD =
  'function listings(uint256) view returns (address, address, uint256, uint256, uint256, uint8, bool)';
const SET_APPROVAL_FOR_ALL_METHOD = 'function setApprovalForAll(address operator, bool approved)';
const ERC20_APPROVE_METHOD = 'function approve(address spender, uint256 amount) returns (bool)';

// Tuple indices of the `listings` getter return (see the Listing struct).
const LISTING_SELLER_INDEX = 0;
const LISTING_NFT_INDEX = 1;
const LISTING_TOKEN_INDEX = 2;
const LISTING_PRICE_INDEX = 4;
const LISTING_ACTIVE_INDEX = 6;

export interface ListParams {
  nftContract: string;
  tokenId: bigint;
  amount: bigint;
  price: bigint;
}

function marketplaceContract(
  signer: CustodialSigner,
  address: string = signer.config.marketplaceAddress,
) {
  return getContract({
    client: signer.client,
    chain: signer.chain,
    address,
  });
}

/**
 * List an NFT for a fixed price: approve the marketplace as operator, then list. Refuses an
 * item that is already listed. Returns the transaction hash.
 */
export async function executeList(
  identity: ZeroIdentity,
  params: ListParams,
): Promise<{ transactionHash: string; listingId: string | null }> {
  await assertTradeable(params.nftContract, params.tokenId);
  const signer = await getCustodialSigner(identity);
  const item = {
    seller: identity.zeroWalletAddress,
    nftContract: params.nftContract,
    tokenId: params.tokenId,
  };
  return withSingleListing(signer, item, () => sendListing(signer, params));
}

async function sendListing(
  signer: CustodialSigner,
  params: ListParams,
): Promise<{ transactionHash: string; listingId: string | null }> {
  const marketplace = marketplaceContract(signer);
  const nft = getContract({
    client: signer.client,
    chain: signer.chain,
    address: params.nftContract,
  });

  const approve = prepareContractCall({
    contract: nft,
    method: SET_APPROVAL_FOR_ALL_METHOD,
    params: [signer.config.marketplaceAddress, true],
  });
  const list = prepareContractCall({
    contract: marketplace,
    method: LIST_METHOD,
    params: [params.nftContract, params.tokenId, params.amount, params.price],
  });

  const transactionHash = await sendCustodialCalls(signer, [approve, list]);

  // Best-effort: read the new listingId from the Listed event so the client can
  // show the listing instantly. A parse miss just falls back to null (the client
  // then relies on the indexer refresh) — never fail the (already-settled) list.
  let listingId: string | null = null;
  try {
    const receipt = await waitForReceipt({
      client: signer.client,
      chain: signer.chain,
      transactionHash: transactionHash as `0x${string}`,
    });
    const events = parseEventLogs({ logs: receipt.logs, events: [LISTED_EVENT] });
    const listed = events.find(
      (e) => e.address.toLowerCase() === signer.config.marketplaceAddress.toLowerCase(),
    );
    if (listed) listingId = listed.args.listingId.toString();
  } catch {
    /* leave listingId null — the client falls back to the indexer refresh */
  }

  return { transactionHash, listingId };
}

/**
 * Buy an active listing: approve the exact on-chain price of WILD, then buy.
 * Returns the transaction hash. Throws if the listing is not active, or lives on a
 * marketplace other than the current one (its number would name a different listing here).
 */
export async function executeBuy(
  identity: ZeroIdentity,
  listingId: bigint,
  listedOn?: string,
): Promise<string> {
  const signer = await getCustodialSigner(identity);
  if (listedOn && !sameAddress(listedOn, signer.config.marketplaceAddress)) {
    throw new MarketplaceError(
      409,
      'This listing is on the previous marketplace and can only be cancelled by its seller.',
    );
  }
  const marketplace = marketplaceContract(signer);

  const { price, seller, nftContract, tokenId } = await readActiveListing(marketplace, listingId);
  await assertTradeable(nftContract, tokenId);
  // Defence in depth (the UI hides Buy on your own listing): buying your own
  // listing only burns the marketplace fee, so reject it server-side too.
  if (seller.toLowerCase() === identity.zeroWalletAddress.toLowerCase()) {
    throw new MarketplaceError(400, 'You cannot buy your own listing — cancel it instead.');
  }

  // The item may have been moved or equipped since the page loaded. If this check itself
  // fails, let the purchase decide: it reverts as a whole, so no WILD can be lost.
  const fillable = await isFillable(signer, signer.config.marketplaceAddress, {
    seller,
    nftContract,
    tokenId,
  }).catch(() => true);
  if (!fillable) {
    throw new MarketplaceError(
      409,
      'The seller can no longer deliver this item. Refresh to see the next listing.',
    );
  }

  // Pre-flight the WILD balance so an underfunded buy fails with a clear message
  // rather than an opaque on-chain revert. The UI also disables Buy when short,
  // but this covers a bypass and the race where balance drops after that check.
  const balance = await readWildBalance(identity.zeroWalletAddress);
  if (balance < price) {
    throw new MarketplaceError(400, "You don't have enough WILD to buy this item.");
  }

  const wild = getContract({
    client: signer.client,
    chain: signer.chain,
    address: signer.config.wildAddress,
  });
  const approve = prepareContractCall({
    contract: wild,
    method: ERC20_APPROVE_METHOD,
    params: [signer.config.marketplaceAddress, price],
  });
  const buy = prepareContractCall({
    contract: marketplace,
    method: BUY_METHOD,
    params: [listingId],
  });

  return sendCustodialCalls(signer, [approve, buy]);
}

/**
 * Cancel your own active listing, on the marketplace it lives on: the current one or the
 * previous one, whose cancel returns the escrowed NFT. Returns the transaction hash.
 * Seller-only is enforced on-chain (`NotSeller`).
 */
export async function executeCancel(
  identity: ZeroIdentity,
  listingId: bigint,
  listedOn?: string,
): Promise<string> {
  const signer = await getCustodialSigner(identity);
  const address = listedOn ?? signer.config.marketplaceAddress;
  // The address comes from the client: only ever sign for our own marketplaces.
  if (
    !sameAddress(address, signer.config.marketplaceAddress) &&
    !sameAddress(address, LEGACY_MARKETPLACE_ADDRESS)
  ) {
    throw new MarketplaceError(400, 'Unknown marketplace.');
  }
  const marketplace = marketplaceContract(signer, address);

  const cancel = prepareContractCall({
    contract: marketplace,
    method: CANCEL_METHOD,
    params: [listingId],
  });

  return sendCustodialCalls(signer, [cancel]);
}

/** Read a listing's item, price + seller from the contract; throw if it is not active. */
async function readActiveListing(
  marketplace: ReturnType<typeof marketplaceContract>,
  listingId: bigint,
): Promise<{ price: bigint; seller: string; nftContract: string; tokenId: bigint }> {
  const listing = await readContract({
    contract: marketplace,
    method: LISTINGS_METHOD,
    params: [listingId],
  });

  if (!listing[LISTING_ACTIVE_INDEX]) {
    // Expected race: the grid can show a listing that just sold or was cancelled.
    throw new MarketplaceError(
      409,
      'This listing is no longer available — it may have just sold or been cancelled.',
    );
  }
  return {
    price: listing[LISTING_PRICE_INDEX] as bigint,
    seller: listing[LISTING_SELLER_INDEX] as string,
    nftContract: listing[LISTING_NFT_INDEX] as string,
    tokenId: listing[LISTING_TOKEN_INDEX] as bigint,
  };
}
