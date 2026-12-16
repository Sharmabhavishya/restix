import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-redirect";
import { requireViewer } from "@/server/auth/viewer";
import { privateProfile } from "@/server/profile";
import { ProfileForm } from "../(app)/account/profile-form";
import { Wordmark } from "@/components/logo";
import { firstName } from "@/lib/format";
import Image from "next/image";
import co2Jets from "@/assets/photos/own-co2-jets-wide.jpg";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const viewer = await requireViewer("/welcome");
  if (viewer.onboarded) redirect(next);
  const priv = await privateProfile(viewer.id);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-6 sm:py-12">
      {/* One screen, one button: the night you came for, two questions, go. */}
      <div className="relative isolate mb-6 flex aspect-[16/9] flex-col justify-between overflow-hidden rounded-[26px] bg-[#1a0a12] p-5 text-white sm:p-7">
        <Image src={co2Jets} alt="" placeholder="blur" priority sizes="(min-width: 512px) 480px, 100vw" className="absolute inset-0 -z-20 size-full object-cover" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(12_3_7/0.92),rgb(12_3_7/0.35)_65%,rgb(12_3_7/0.55))]" />
        <Wordmark className="text-[24px]" />
        <div>
          <h1 className="font-display text-[clamp(2.2rem,9vw,3.25rem)] leading-[0.92] font-extrabold tracking-[-0.045em] text-balance">you&apos;re in, {firstName(viewer.displayName)}.</h1>
          <p className="mt-2 text-[15px] text-white/85">One tick and you&apos;re set.</p>
        </div>
      </div>
      <ProfileForm displayName={viewer.displayName} whatsapp={priv?.whatsappNumber ?? null} onboarding next={next} />
    </main>
  );
}
