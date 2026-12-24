/**
 * The request was sent, but its result is not known: the connection dropped or the server
 * failed part-way. The trade may still have gone through, so this must not read as a failure.
 */
export class UnconfirmedTradeError extends Error {
  constructor() {
    super('This may still have gone through. Refresh the page and check your item and WILD before trying again.');
    this.name = 'UnconfirmedTradeError';
  }
}
