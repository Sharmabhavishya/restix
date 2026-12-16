// A good photo for every event that has no cover yet: three for each kind, so neighbours differ. All are
// CC0 (public domain) from Wikimedia Commons, listed in src/assets/events/CREDITS.md, with no
// clear faces. They stand for the kind of night, never for the event itself: a moderator's own cover
// always replaces them.
import type { StaticImageData } from "next/image";
import { photoIndex } from "./photo-index";
import fest1 from "@/assets/events/fest-1.jpg";
import fest2 from "@/assets/events/fest-2.jpg";
import fest3 from "@/assets/events/fest-3.jpg";
import concert1 from "@/assets/events/concert-1.jpg";
import concert2 from "@/assets/events/concert-2.jpg";
import concert3 from "@/assets/events/concert-3.jpg";
import party1 from "@/assets/events/party-1.jpg";
import party2 from "@/assets/events/party-2.jpg";
import party3 from "@/assets/events/party-3.jpg";
import prom1 from "@/assets/events/prom-1.jpg";
import prom2 from "@/assets/events/prom-2.jpg";
import prom3 from "@/assets/events/prom-3.jpg";
import workshop1 from "@/assets/events/workshop-1.jpg";
import workshop2 from "@/assets/events/workshop-2.jpg";
import workshop3 from "@/assets/events/workshop-3.jpg";
import sports1 from "@/assets/events/sports-1.jpg";
import sports2 from "@/assets/events/sports-2.jpg";
import sports3 from "@/assets/events/sports-3.jpg";
import other1 from "@/assets/events/other-1.jpg";
import other2 from "@/assets/events/other-2.jpg";
import other3 from "@/assets/events/other-3.jpg";

const PHOTOS: Record<string, StaticImageData[]> = {
  fest: [fest1, fest2, fest3],
  concert: [concert1, concert2, concert3],
  party: [party1, party2, party3],
  prom: [prom1, prom2, prom3],
  workshop: [workshop1, workshop2, workshop3],
  sports: [sports1, sports2, sports3],
  other: [other1, other2, other3],
};

/** The three to choose from for a kind of event. */
export function photosFor(category: string | null | undefined): StaticImageData[] {
  return PHOTOS[category ?? "other"] ?? PHOTOS.other;
}

/** The photo someone picked, or a steady choice from its id for events made before picking existed. */
export function eventPhoto(category: string | null | undefined, eventId: string, picked?: number | null): StaticImageData {
  return photosFor(category)[photoIndex(eventId, picked) - 1];
}
