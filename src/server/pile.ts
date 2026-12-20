import "server-only";
import type { PileTicket } from "@/components/stack-grid";
import { displayStatus, type ListingCard } from "./listings";

/** A listing as the light data a ticket needs on screen: nothing about the seller, nothing unused. */
export function toPileTicket(l: ListingCard, viewerId: string): PileTicket {
  return {
    id: l.id, eventId: l.eventId, eventName: l.eventName, eventStartsAt: l.eventStartsAt, eventDateTentative: l.eventDateTentative, eventIsFixture: l.eventIsFixture, eventCategory: l.eventCategory,
    eventPhoto: l.eventPhoto, eventCoverVersion: l.eventCoverVersion, ticketTypeName: l.ticketTypeName, format: l.format, quantity: l.quantity,
    askingPricePaise: l.askingPricePaise, faceValuePaise: l.faceValuePaise, priceNegotiable: l.priceNegotiable, bulkMinQuantity: l.bulkMinQuantity, bulkPricePaise: l.bulkPricePaise,
    meetupArea: l.meetupArea, marketMedianPaise: l.marketMedianPaise, marketCount: l.marketCount, confirmedAt: l.confirmedAt, previousPricePaise: l.previousPricePaise,
    status: displayStatus(l), saved: Boolean(l.saved), mine: l.sellerId === viewerId,
  };
}
