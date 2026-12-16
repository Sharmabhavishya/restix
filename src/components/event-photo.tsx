import Image from "next/image";
import { eventPhoto } from "@/lib/event-photos";

/** An event's photo filling its box: its own cover when it has one, else the picked stock photo. */
export function EventPhoto({ id, category, picked, cover, sizes, className = "", priority }: { id: string; category?: string | null; picked?: number | null; cover?: number | null; sizes: string; className?: string; priority?: boolean }) {
  return cover
    // eslint-disable-next-line @next/next/no-img-element -- served by our own cover route
    ? <img src={`/event-cover/${id}?v=${cover}`} alt="" loading={priority ? "eager" : "lazy"} decoding="async" className={`absolute inset-0 size-full object-cover ${className}`} />
    : <Image src={eventPhoto(category, id, picked)} alt="" fill placeholder="blur" priority={priority} sizes={sizes} className={`object-cover ${className}`} />;
}
