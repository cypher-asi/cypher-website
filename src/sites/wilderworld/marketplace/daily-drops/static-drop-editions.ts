/**
 * On-chain edition ids of the hand-built drops (001-005), by variant. Their pages are plain
 * components, and the catalogue that holds these ids is server-only and too large to ship.
 * A test checks them against that catalogue. Automated drops get theirs from the server page.
 */
export const STATIC_DROP_EDITIONS: Readonly<Record<string, string>> = {
  'MAT-EYWR_016-sand': '0xd1168df53d5d55a1e5325537c58b3980e226e8b47d54ce7ef205491ce2f6eff6',
  'MAT-HDWR_023-bone': '0xfd65b67172b7f359b06d08d8efc280f41f86f6773029ee9bf0a23549c48d1c86',
  'MAT-HDWR_047-charcoal': '0xedf5a62bb3ad5824d65241736231b22576514dc2e50367942cdc46420d8e1726',
  'MAT-FTWR_015-wiami-sand': '0x692d657b0c99975a374223b8df548f713ca4eca6217afc070a130459af0ffc23',
  'MAT-HDWR_021-storm': '0xcb2da61dabfef2d6e83046d580aa14dc995d08839b56e23d86c1b5e5ded9e3a5',
};
