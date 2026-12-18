/** Link state that tells an event page the visitor came from a list they can go back to. */
export const FROM_LIST = { fromList: true };

/** Link state from an invitation: Back returns to it, and the page opens at the tickets. */
export const FROM_INVITE = { fromInvite: true, openTickets: true };

/** Link state for an entry that should keep the page where it is, such as an open viewer. */
export const KEEP_SCROLL = { keepScroll: true };
