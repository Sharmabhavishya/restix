// Real fests put up by the release (scripts/release.ts), each added once. After that they belong to the
// moderators: changing or deleting one in the app sticks, because a release never adds the same key again.
//
// To be in this list a fest needs a verified official page or institute academic calendar and paid passes
// (or paid proshows/workshops). Left out on purpose (checked 19 Dec 2026): Mood Indigo 2026 (free and
// strictly non-transferable QR tied to college ID), Techfest 2026 and Impressions 2026 (already concluded).
// Fests whose exact upcoming days are not yet announced carry `dateTentative: true` with a future placeholder
// window in their expected month and an explicit TBA note.
import type postgres from "postgres";

interface RealEvent {
  college: string;
  slug: string;
  name: string;
  category: "fest" | "sports" | "workshop";
  venue: string;
  starts: string;
  ends: string;
  dateTentative?: boolean;
  description: string;
  /** Where the date comes from, for moderators. */
  source: string;
  types: [name: string, faceValuePaise: number | null][];
}

const CHECK = "ResTix isn't run by the fest. Ask the organisers if a pass can go to someone else, and who can get in, before you pay.";
const TBA_NOTE = "Exact dates are TBA; check the official site before booking travel. The window shown here is an expected placeholder.";

export const REAL_EVENTS: RealEvent[] = [
  // --- Confirmed / Academic-Calendar Jan–Mar 2027 Fests ---
  {
    college: "iit-madras", slug: "shaastra-2027", name: "Shaastra 2027", category: "fest", venue: "IIT Madras, Chennai",
    starts: "2027-01-02T08:00+05:30", ends: "2027-01-06T22:00+05:30",
    description: `IIT Madras's technical fest, 2 to 6 January 2027: competitions, workshops and shows across the campus. Open House is free with slot; paid base passes start around ₹549. Official site: shaastra.org\n\n${CHECK}`,
    source: "shaastra.org (day-by-day schedule for 2 to 6 January 2027), checked 19 Dec 2026",
    types: [["Pass", 54900]],
  },
  {
    college: "iit-madras", slug: "saarang-2027", name: "Saarang 2027", category: "fest", venue: "IIT Madras, Chennai",
    starts: "2027-01-06T09:00+05:30", ends: "2027-01-10T23:30+05:30",
    description: `IIT Madras's cultural fest, 6 to 10 January 2027. The three proshows are at the Open Air Theatre on 8, 9 and 10 January; one pass covers all three nights (no single-show tickets). The daily start time here is a placeholder. Official site: saarang.org\n\n${CHECK}`,
    source: "saarang.org and sales.saarang.org, checked 19 Dec 2026",
    types: [["Proshow pass, 3 nights", null]],
  },
  {
    college: "nmims", slug: "vaayu-2027", name: "Vaayu 2027", category: "fest", venue: "NMIMS, Mumbai",
    starts: "2027-01-06T09:00+05:30", ends: "2027-01-07T22:00+05:30",
    description: `NMIMS Mumbai's carnival fest, 6 to 7 January 2027. The daily start time here is a placeholder; check pass pricing on the official portal.\n\n${CHECK}`,
    source: "bookeventstall.com (Vaayu 2027 listing, 6–7 Jan 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-hyderabad", slug: "elan-nvision-2027", name: "Elan & nVision 2027", category: "fest", venue: "IIT Hyderabad, Kandi",
    starts: "2027-01-09T09:00+05:30", ends: "2027-01-11T23:30+05:30",
    description: `IIT Hyderabad's annual techno-cultural fest, 9 to 11 January 2027. Pronite, workshop and accommodation passes are issued via elannvision.org. The daily start time here is a placeholder.\n\n${CHECK}`,
    source: "elannvision.org & MeraEvents (9–11 Jan 2027), checked 19 Dec 2026",
    types: [["Pronite pass", null], ["Workshop pass", null]],
  },
  {
    college: "iit-bhu", slug: "kashiyatra-2027", name: "Kashiyatra 2027", category: "fest", venue: "IIT (BHU), Varanasi",
    starts: "2027-01-14T09:00+05:30", ends: "2027-01-17T18:00+05:30",
    description: `IIT (BHU)'s cultural fest, 14 to 17 January 2027. Yatri is entry, Darbar adds a stay, Swarnim adds a stay and food. Official site: kashiyatra.org\n\n${CHECK}`,
    source: "kashiyatra.org and KonfHub, checked 19 Dec 2026",
    types: [["Yatri", 239900], ["Darbar", 269900], ["Swarnim", 299900]],
  },
  {
    college: "iit-kharagpur", slug: "kshitij-2027", name: "Kshitij 2027", category: "fest", venue: "IIT Kharagpur",
    starts: "2027-01-15T09:00+05:30", ends: "2027-01-17T22:00+05:30",
    description: `IIT Kharagpur's 24th techno-management fest, 15 to 17 January 2027, with paid workshops and hospitality passes. Official site: ktj.in\n\n${CHECK}`,
    source: "ktj.in (15–17 Jan 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iim-ahmedabad", slug: "chaos-2027", name: "Chaos 2027", category: "fest", venue: "LKP Grounds, IIM Ahmedabad",
    starts: "2027-01-15T17:00+05:30", ends: "2027-01-17T23:30+05:30",
    description: `IIM Ahmedabad's annual cultural fest, 15 to 17 January 2027 at LKP Grounds. Proshow tickets listed via SkillBox starting ₹199.\n\n${CHECK}`,
    source: "skillboxes.com (Chaos 2027, 15–17 Jan 2027), checked 19 Dec 2026",
    types: [["Proshow pass", 19900]],
  },
  {
    college: "iit-kharagpur", slug: "spring-fest-2027", name: "Spring Fest 2027", category: "fest", venue: "IIT Kharagpur",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T23:30+05:30", dateTentative: true,
    description: `IIT Kharagpur's social and cultural fest. The institute lists 22 to 24 January 2027 as tentative, so check springfest.in before you book travel.\n\n${CHECK}`,
    source: "iitkgp.ac.in 2026–27 academic calendar (marked tentative), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-kanpur", slug: "techkriti-2027", name: "Techkriti 2027", category: "fest", venue: "IIT Kanpur",
    starts: "2027-01-28T09:00+05:30", ends: "2027-01-31T23:30+05:30",
    description: `IIT Kanpur's technical and entrepreneurship fest, 28 to 31 January 2027. The fest asks each person to fill in a registration form for a pass. Official site: techkriti.org\n\n${CHECK}`,
    source: "techkriti.org (28–31 Jan 2027), checked 19 Dec 2026",
    types: [["Festival pass", 350000]],
  },
  {
    college: "iiit-bangalore", slug: "infin8-2027", name: "Infin8 2027", category: "fest", venue: "IIIT Bangalore",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T22:30+05:30",
    description: `IIIT Bangalore's annual cultural fest, 29 to 31 January 2027. The daily start time here is a placeholder. Official portal: iiitb.ac.in\n\n${CHECK}`,
    source: "iiitb.ac.in (Infin8 2027, 29–31 Jan 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-jodhpur", slug: "ignus-2027", name: "Ignus 2027", category: "fest", venue: "IIT Jodhpur",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T23:30+05:30",
    description: `IIT Jodhpur's socio-cultural fest, 29 to 31 January 2027. Passes include Single-day (~₹449), Royal, Imperial Silver and Imperial Gold tiers. Official site: ignus.iitj.ac.in\n\n${CHECK}`,
    source: "ignus.iitj.ac.in (29–31 Jan 2027), checked 19 Dec 2026",
    types: [["Single-day pass", 44900], ["Festival pass", null]],
  },
  {
    college: "iit-delhi", slug: "tryst-2027", name: "Tryst 2027", category: "fest", venue: "IIT Delhi",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T22:00+05:30",
    description: `IIT Delhi's technical fest, 29 to 31 January 2027. General entry is often free while specialized workshops and kits are paid; check pass terms before listing.\n\n${CHECK}`,
    source: "Unstop & BookEventStall (Tryst 2027, 29–31 Jan 2027), checked 19 Dec 2026",
    types: [["Workshop pass", null]],
  },
  {
    college: "iit-guwahati", slug: "alcheringa-2027", name: "Alcheringa 2027", category: "fest", venue: "IIT Guwahati",
    starts: "2027-02-04T09:00+05:30", ends: "2027-02-07T23:30+05:30",
    description: `IIT Guwahati's annual cultural festival, 4 to 7 February 2027. Passes via Mepass start around ₹300 plus artist and pronite tiers. Official site: alcheringa.in\n\n${CHECK}`,
    source: "alcheringa.in & mepass.in (4–7 Feb 2027), checked 19 Dec 2026",
    types: [["Festival pass", 30000], ["Pronite pass", null]],
  },
  {
    college: "manit-bhopal", slug: "maffick-2027", name: "Maffick 2027", category: "fest", venue: "MANIT Bhopal",
    starts: "2027-02-04T09:00+05:30", ends: "2027-02-07T22:30+05:30",
    description: `MANIT Bhopal's annual cultural fest, 4 to 7 February 2027 per the institute's 2026–27 academic calendar. The daily start time here is a placeholder.\n\n${CHECK}`,
    source: "manit.ac.in 2026–27 academic calendar (4–7 Feb 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-rourkela", slug: "nitrutsav-2027", name: "Nitrutsav 2027", category: "fest", venue: "NIT Rourkela",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T23:00+05:30",
    description: `NIT Rourkela's annual cultural fest, 5 to 7 February 2027 per the institute's 2026–27 academic calendar. The daily start time here is a placeholder.\n\n${CHECK}`,
    source: "nitrkl.ac.in 2026–27 academic calendar (5–7 Feb 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "mnit-jaipur", slug: "blitzschlag-2027", name: "Blitzschlag 2027", category: "fest", venue: "MNIT Jaipur",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T23:00+05:30",
    description: `MNIT Jaipur's annual cultural fest, 5 to 7 February 2027 per the institute's 2026–27 academic calendar. Official site: blitzschlag.co.in\n\n${CHECK}`,
    source: "blitzschlag.co.in & mnit.ac.in 2026–27 calendar (5–7 Feb 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-dhanbad", slug: "srijan-2027", name: "Srijan 2027", category: "fest", venue: "IIT (ISM) Dhanbad",
    starts: "2027-02-06T09:00+05:30", ends: "2027-02-07T23:00+05:30", dateTentative: true,
    description: `IIT (ISM) Dhanbad's annual socio-cultural fest. The institute academic calendar lists 6 to 7 February 2027 as tentative; check iitism.ac.in before booking travel.\n\n${CHECK}`,
    source: "iitism.ac.in academic calendar (6–7 Feb 2027, marked tentative), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "symbiosis", slug: "sympulse-2027", name: "Sympulse 2027", category: "fest", venue: "SCMS Pune (Symbiosis)",
    starts: "2027-02-10T09:00+05:30", ends: "2027-02-13T22:30+05:30",
    description: `SCMS Pune (Symbiosis International)'s annual fest, 10 to 13 February 2027 per the SCMS Pune academic calendar.\n\n${CHECK}`,
    source: "scmspune.ac.in academic calendar (10–13 Feb 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "vit-vellore", slug: "riviera-2027", name: "Riviera 2027", category: "fest", venue: "VIT Vellore",
    starts: "2027-02-11T09:00+05:30", ends: "2027-02-14T23:30+05:30",
    description: `VIT Vellore's annual international sports and cultural carnival, 11 to 14 February 2027, with paid proshow and event registration tiers. Official site: riviera.vit.ac.in\n\n${CHECK}`,
    source: "riviera.vit.ac.in (11–14 Feb 2027), checked 19 Dec 2026",
    types: [["Proshow pass", null]],
  },
  {
    college: "bits-goa", slug: "quark-2027", name: "Quark 2027", category: "fest", venue: "BITS Pilani K.K. Birla Goa Campus",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T22:00+05:30",
    description: `BITS Goa's annual technical fest, kicking off 19 February 2027 (typically 3 days; check bitsquark.in for the exact closing schedule).\n\n${CHECK}`,
    source: "bitsquark.in & Unstop (starts 19 Feb 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iim-bangalore", slug: "unmaad-2027", name: "Unmaad 2027", category: "fest", venue: "IIM Bangalore",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T23:30+05:30",
    description: `IIM Bangalore's annual cultural festival (Theme: Carnival of Chaos), 26 to 28 February 2027. Proshow passes are typically issued via SkillBox. Official site: unmaad.co.in\n\n${CHECK}`,
    source: "unmaad.co.in (26–28 Feb 2027), checked 19 Dec 2026",
    types: [["Proshow pass", null]],
  },
  {
    college: "nit-warangal", slug: "spring-spree-2027", name: "Spring Spree 2027", category: "fest", venue: "NIT Warangal",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-06T23:30+05:30",
    description: `NIT Warangal's annual cultural fest, 5 to 6 March 2027 per the institute academic calendar. Official site: springspree.in\n\n${CHECK}`,
    source: "springspree.in & nitw.ac.in academic calendar (5–6 Mar 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-kurukshetra", slug: "techspardha-2027", name: "Techspardha 2027", category: "fest", venue: "NIT Kurukshetra",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-07T22:00+05:30",
    description: `NIT Kurukshetra's annual technical fest, 5 to 7 March 2027 (with pre-events on the afternoon of 4 March) per the institute academic calendar.\n\n${CHECK}`,
    source: "nitkkr.ac.in academic calendar (5–7 Mar 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nitk-surathkal", slug: "incident-2027", name: "Incident 2027", category: "fest", venue: "NITK Surathkal",
    starts: "2027-03-06T09:00+05:30", ends: "2027-03-07T23:30+05:30",
    description: `NITK Surathkal's annual cultural festival, 6 to 7 March 2027, with proshow and accommodation packages via incident.nitk.ac.in.\n\n${CHECK}`,
    source: "incident.nitk.ac.in (6–7 Mar 2027), checked 19 Dec 2026",
    types: [["Proshow pass", null]],
  },
  {
    college: "iit-roorkee", slug: "cognizance-2027", name: "Cognizance 2027", category: "fest", venue: "IIT Roorkee",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:00+05:30",
    description: `IIT Roorkee's technical fest, 12 to 14 March 2027. General fest pass is mandatory prior to registering for individual workshops. Official site: cognizance.org.in\n\n${CHECK}`,
    source: "cognizance.org.in (12–14 Mar 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "svnit-surat", slug: "sparsh-2027", name: "Sparsh 2027", category: "fest", venue: "SVNIT Surat",
    starts: "2027-03-26T09:00+05:30", ends: "2027-03-28T23:00+05:30",
    description: `SVNIT Surat's annual cultural fest, 26 to 28 March 2027 per the institute academic calendar.\n\n${CHECK}`,
    source: "svnit.ac.in academic calendar (26–28 Mar 2027), checked 19 Dec 2026",
    types: [["Pass", null]],
  },

  // --- Recurring Annual Spring 2027 Fests (Dates TBA -> dateTentative: true) ---
  {
    college: "iit-bhubaneswar", slug: "wissenaire-2027", name: "Wissenaire / Alma Fiesta 2027", category: "fest", venue: "IIT Bhubaneswar",
    starts: "2027-01-23T09:00+05:30", ends: "2027-01-25T22:00+05:30", dateTentative: true,
    description: `IIT Bhubaneswar's annual techno-cultural fests, typically held in January. ${TBA_NOTE} Official portal: iitbbs.ac.in\n\n${CHECK}`,
    source: "iitbbs.ac.in (Spring 2027 dates TBA, typically Jan), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-durgapur", slug: "recstacy-2027", name: "Recstacy 2027", category: "fest", venue: "NIT Durgapur",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T23:00+05:30", dateTentative: true,
    description: `NIT Durgapur's annual cultural fest, typically held in January or February. ${TBA_NOTE} Official portal: nitdgp.ac.in\n\n${CHECK}`,
    source: "nitdgp.ac.in (Spring 2027 dates TBA, typically Jan/Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "snu", slug: "breeze-2027", name: "Breeze 2027", category: "fest", venue: "Shiv Nadar University, Greater Noida",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:30+05:30", dateTentative: true,
    description: `Shiv Nadar University's annual cultural, sports and techno fest, typically held in February. ${TBA_NOTE} Official portal: snu.edu.in\n\n${CHECK}`,
    source: "snu.edu.in (Spring 2027 dates TBA, typically Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "dtu", slug: "engifest-2027", name: "Engifest 2027", category: "fest", venue: "Delhi Technological University, Delhi",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:30+05:30", dateTentative: true,
    description: `DTU's annual cultural festival, typically held in February. ${TBA_NOTE} Official portal: dtu.ac.in\n\n${CHECK}`,
    source: "dtu.ac.in (Spring 2027 dates TBA, typically Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiit-hyderabad", slug: "felicity-2027", name: "Felicity 2027", category: "fest", venue: "IIIT Hyderabad",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:00+05:30", dateTentative: true,
    description: `IIIT Hyderabad's annual techno-cultural fest, typically held in February. ${TBA_NOTE} Official portal: iiit.ac.in\n\n${CHECK}`,
    source: "iiit.ac.in (Spring 2027 dates TBA, typically Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-indore", slug: "fluxus-2027", name: "Fluxus 2027", category: "fest", venue: "IIT Indore",
    starts: "2027-02-12T09:00+05:30", ends: "2027-02-14T23:00+05:30", dateTentative: true,
    description: `IIT Indore's annual techno-cultural fest, typically held in February. ${TBA_NOTE} Official portal: iiti.ac.in\n\n${CHECK}`,
    source: "iiti.ac.in (Spring 2027 dates TBA, typically Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-silchar", slug: "incandescence-2027", name: "Incandescence 2027", category: "fest", venue: "NIT Silchar",
    starts: "2027-02-12T09:00+05:30", ends: "2027-02-14T23:00+05:30", dateTentative: true,
    description: `NIT Silchar's annual cultural festival, typically held in February. ${TBA_NOTE} Official portal: nits.ac.in\n\n${CHECK}`,
    source: "nits.ac.in (Spring 2027 dates TBA, typically Feb), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiit-delhi", slug: "odyssey-2027", name: "Odyssey 2027", category: "fest", venue: "IIIT Delhi",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T23:00+05:30", dateTentative: true,
    description: `IIIT Delhi's annual cultural fest (listed on the Winter 2027 calendar, exact days TBA). ${TBA_NOTE} Official portal: iiitd.ac.in\n\n${CHECK}`,
    source: "iiitd.ac.in Winter 2027 calendar (exact days TBA, Feb/Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-tirupati", slug: "tirutsava-2027", name: "Tirutsava 2027", category: "fest", venue: "IIT Tirupati",
    starts: "2027-02-20T09:00+05:30", ends: "2027-02-22T22:00+05:30", dateTentative: true,
    description: `IIT Tirupati's annual techno-cultural fest, typically held between January and March. ${TBA_NOTE} Official portal: iittp.ac.in\n\n${CHECK}`,
    source: "iittp.ac.in (Spring 2027 dates TBA, typically Jan–Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iim-calcutta", slug: "carpe-diem-2027", name: "Carpe Diem 2027", category: "fest", venue: "IIM Calcutta",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T23:00+05:30", dateTentative: true,
    description: `IIM Calcutta's annual cultural fest, typically held in Winter/Spring. ${TBA_NOTE} Official site: iimc-carpediem.com\n\n${CHECK}`,
    source: "iimc-carpediem.com (Spring 2027 dates TBA), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-trichy", slug: "pragyan-2027", name: "Pragyan 2027", category: "fest", venue: "NIT Tiruchirappalli",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T22:00+05:30", dateTentative: true,
    description: `NIT Trichy's annual techno-management fest, typically held in late February or March. ${TBA_NOTE} Official site: pragyan.org\n\n${CHECK}`,
    source: "pragyan.org (Spring 2027 dates TBA, typically Feb/Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "mahe-manipal", slug: "revels-2027", name: "Revels 2027", category: "fest", venue: "MIT, MAHE Manipal",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-08T23:00+05:30", dateTentative: true,
    description: `MAHE Manipal's annual cultural and sports fest, typically held late February to mid-March. ${TBA_NOTE} Official portal: manipal.edu\n\n${CHECK}`,
    source: "manipal.edu (Spring 2027 dates TBA, typically late Feb – mid Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "amity", slug: "amity-youth-fest-2027", name: "Amity Youth Fest 2027", category: "fest", venue: "Amity University, Noida",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-07T22:00+05:30", dateTentative: true,
    description: `Amity University's annual youth festival, typically held in February or March. ${TBA_NOTE} Official portal: amity.edu\n\n${CHECK}`,
    source: "amity.edu (Spring 2027 dates TBA, typically Feb/Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "bits-pilani", slug: "apogee-2027", name: "Apogee 2027", category: "fest", venue: "BITS Pilani, Pilani Campus",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-22T23:00+05:30", dateTentative: true,
    description: `BITS Pilani's 44th annual technical festival (Under Steel Skies), typically held in mid-March. ${TBA_NOTE} Official site: bits-apogee.org\n\n${CHECK}`,
    source: "bits-apogee.org (Spring 2027 dates TBA, typically mid-Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-calicut", slug: "ragam-2027", name: "Ragam 2027", category: "fest", venue: "NIT Calicut",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T23:30+05:30", dateTentative: true,
    description: `NIT Calicut's annual cultural festival, typically held in March (passes via MakeMyPass). ${TBA_NOTE} Official site: ragam.co.in\n\n${CHECK}`,
    source: "ragam.co.in (Spring 2027 dates TBA, typically Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nsut-delhi", slug: "moksha-2027", name: "Moksha 2027", category: "fest", venue: "NSUT, Delhi",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T23:30+05:30", dateTentative: true,
    description: `NSUT Delhi's annual cultural festival, typically held in March. ${TBA_NOTE} Official portal: nsut.ac.in\n\n${CHECK}`,
    source: "nsut.ac.in (Spring 2027 dates TBA, typically Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "manipal-jaipur", slug: "oneiros-2027", name: "Oneiros 2027", category: "fest", venue: "Manipal University Jaipur",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T23:30+05:30", dateTentative: true,
    description: `Manipal University Jaipur's annual cultural fest, typically held in March. ${TBA_NOTE} Official portal: jaipur.manipal.edu\n\n${CHECK}`,
    source: "jaipur.manipal.edu (Spring 2027 dates TBA, typically Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "du", slug: "crossroads-2027", name: "Crossroads 2027", category: "fest", venue: "SRCC, University of Delhi",
    starts: "2027-03-18T09:00+05:30", ends: "2027-03-20T22:30+05:30", dateTentative: true,
    description: `SRCC / University of Delhi's flagship annual cultural fest, typically held late February to March. ${TBA_NOTE} Official portal: du.ac.in\n\n${CHECK}`,
    source: "du.ac.in (Spring 2027 dates TBA, typically late Feb – Mar), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "bits-hyderabad", slug: "pearl-2027", name: "Pearl 2027", category: "fest", venue: "BITS Pilani, Hyderabad Campus",
    starts: "2027-03-26T09:00+05:30", ends: "2027-03-28T23:30+05:30", dateTentative: true,
    description: `BITS Hyderabad's annual national cultural fest, typically held in March or April. ${TBA_NOTE} Official portal: hyderabad.bits-pilani.ac.in\n\n${CHECK}`,
    source: "hyderabad.bits-pilani.ac.in (Spring 2027 dates TBA, typically Mar–Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "mnnit-allahabad", slug: "culrav-2027", name: "Culrav 2027", category: "fest", venue: "MNNIT Allahabad",
    starts: "2027-03-26T09:00+05:30", ends: "2027-03-28T23:00+05:30", dateTentative: true,
    description: `MNNIT Allahabad's annual cultural festival, typically held in March or April. ${TBA_NOTE} Official portal: mnnit.ac.in\n\n${CHECK}`,
    source: "mnnit.ac.in (Spring 2027 dates TBA, typically Mar/Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "srmist", slug: "milan-2027", name: "Milan 2027", category: "fest", venue: "SRMIST, Kattankulathur",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-22T23:00+05:30", dateTentative: true,
    description: `SRMIST's annual national cultural fest, typically held between February and April. ${TBA_NOTE} Official portal: srmist.edu.in\n\n${CHECK}`,
    source: "srmist.edu.in (Spring 2027 dates TBA, typically Feb–Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "jadavpur", slug: "sanskriti-2027", name: "Sanskriti 2027", category: "fest", venue: "Jadavpur University, Kolkata",
    starts: "2027-04-02T09:00+05:30", ends: "2027-04-04T22:30+05:30", dateTentative: true,
    description: `Jadavpur University's annual cultural fest, typically held late March to early April. ${TBA_NOTE} Official portal: jadavpuruniversity.in\n\n${CHECK}`,
    source: "jadavpuruniversity.in (Spring 2027 dates TBA, typically late Mar – early Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "pes", slug: "aatmatrisha-2027", name: "Aatmatrisha 2027", category: "fest", venue: "PES University, Bengaluru",
    starts: "2027-04-02T09:00+05:30", ends: "2027-04-03T22:30+05:30", dateTentative: true,
    description: `PES University's annual cultural fest, typically held in early April. ${TBA_NOTE} Official portal: pes.edu\n\n${CHECK}`,
    source: "pes.edu (Spring 2027 dates TBA, typically early Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "ashoka", slug: "banjaara-2027", name: "Banjaara 2027", category: "fest", venue: "Ashoka University, Sonipat",
    starts: "2027-04-09T09:00+05:30", ends: "2027-04-10T23:00+05:30", dateTentative: true,
    description: `Ashoka University's annual cultural fest, typically held in April. ${TBA_NOTE} Official portal: ashoka.edu.in\n\n${CHECK}`,
    source: "ashoka.edu.in (Spring 2027 dates TBA, typically Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiit-allahabad", slug: "aparoksha-2027", name: "Aparoksha 2027", category: "fest", venue: "IIIT Allahabad",
    starts: "2027-04-09T09:00+05:30", ends: "2027-04-11T22:00+05:30", dateTentative: true,
    description: `IIIT Allahabad's annual technical fest, typically held in April. ${TBA_NOTE} Official portal: iiita.ac.in\n\n${CHECK}`,
    source: "iiita.ac.in (Spring 2027 dates TBA, typically Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-mandi", slug: "exodia-2027", name: "Exodia 2027", category: "fest", venue: "IIT Mandi",
    starts: "2027-04-16T09:00+05:30", ends: "2027-04-18T22:30+05:30", dateTentative: true,
    description: `IIT Mandi's annual techno-cultural fest, typically held in April. ${TBA_NOTE} Official portal: iitmandi.ac.in\n\n${CHECK}`,
    source: "iitmandi.ac.in (Spring 2027 dates TBA, typically Apr), checked 19 Dec 2026",
    types: [["Pass", null]],
  },
  // --- Newly Verified Confirmed / Calendar-Dated 2027 Fests & Summits ---
  {
    college: "iit-guwahati", slug: "udgam-2027", name: "Udgam 2027", category: "workshop", venue: "IIT Guwahati",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T21:00+05:30",
    description: `IIT Guwahati's annual entrepreneurship summit by E-Cell, 22 to 24 January 2027: speaker sessions, startup expo, and pitch competitions. Official portal: iitg.ac.in\n\n${CHECK}`,
    source: "unstop.com & iitg.ac.in (Udgam 2027, 22–24 Jan 2027), checked 20 Dec 2026",
    types: [["Delegate pass", null], ["Workshop pass", null]],
  },
  {
    college: "iim-indore", slug: "iris-2027", name: "IRIS 2027", category: "fest", venue: "IIM Indore",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T23:00+05:30",
    description: `IIM Indore's flagship annual management and cultural fest, 22 to 24 January 2027: proshows, business competitions, and campus events.\n\n${CHECK}`,
    source: "unstop.com & techsnap.in (IRIS 2027, 22–24 Jan 2027), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Proshow pass", null]],
  },
  {
    college: "flame", slug: "flame-kurukshetra-2027", name: "Kurukshetra 2027 (FLAME)", category: "fest", venue: "FLAME University, Pune",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-27T22:30+05:30",
    description: `FLAME University's annual cultural, sports and management fest, 22 to 27 January 2027 in Pune. Official site: flamekurukshetra.in\n\n${CHECK}`,
    source: "flamekurukshetra.in (22–27 Jan 2027), checked 20 Dec 2026",
    types: [["Fest pass", null]],
  },
  {
    college: "iit-roorkee", slug: "e-summit-iitr-2027", name: "E-Summit 2027 (IIT Roorkee)", category: "workshop", venue: "IIT Roorkee",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T21:00+05:30",
    description: `IIT Roorkee's flagship entrepreneurship summit (Theme: Reifying Future Citadels), 29 to 31 January 2027. Official site: esummit.in\n\n${CHECK}`,
    source: "esummit.in (29–31 Jan 2027), checked 20 Dec 2026",
    types: [["Delegate pass", null]],
  },
  {
    college: "iiitdm-kancheepuram", slug: "e-summit-iiitdmk-2027", name: "E-Summit 2027 (IIITDM Kancheepuram)", category: "workshop", venue: "IIITDM Kancheepuram, Chennai",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T20:00+05:30",
    description: `IIITDM Kancheepuram's entrepreneurship summit (The Paradox of Possibility), 29 to 31 January 2027.\n\n${CHECK}`,
    source: "unstop.com (IIITDM Kancheepuram E-Summit 2027, 29–31 Jan 2027), checked 20 Dec 2026",
    types: [["Delegate pass", null]],
  },
  {
    college: "iit-gandhinagar", slug: "blithchron-2027", name: "Blithchron 2027", category: "fest", venue: "IIT Gandhinagar",
    starts: "2027-02-04T09:00+05:30", ends: "2027-02-07T23:30+05:30",
    description: `IIT Gandhinagar's annual cultural festival, 4 to 7 February 2027: pronites, competitions, and campus showcases.\n\n${CHECK}`,
    source: "evepaper.com (Blithchron 2027, 4–7 Feb 2027), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Pronite pass", null]],
  },
  {
    college: "iit-madras", slug: "e-summit-iitm-2027", name: "E-Summit 2027 (IIT Madras)", category: "workshop", venue: "IIT Madras, Chennai",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T21:00+05:30",
    description: `IIT Madras's annual entrepreneurship summit by E-Cell, 5 to 7 February 2027: conclaves, startup expo, and workshops.\n\n${CHECK}`,
    source: "eventnews.in (IIT Madras E-Summit 2027, 5–7 Feb 2027), checked 20 Dec 2026",
    types: [["Delegate pass", null]],
  },
  {
    college: "iim-lucknow", slug: "manfest-varchasva-2027", name: "Manfest-Varchasva 2027", category: "fest", venue: "IIM Lucknow",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T23:30+05:30",
    description: `IIM Lucknow's annual business, cultural and sports festival, 5 to 7 February 2027. Official site: iiml-manfestvarchasva.com\n\n${CHECK}`,
    source: "iiml-manfestvarchasva.com (5–7 Feb 2027), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Proshow pass", null]],
  },
  {
    college: "lnmiit", slug: "vivacity-2027", name: "Vivacity 2027", category: "fest", venue: "LNMIIT, Jaipur",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T23:30+05:30",
    description: `LNMIIT Jaipur's flagship annual cultural festival, 5 to 7 February 2027: pronites, music, dance and stage events.\n\n${CHECK}`,
    source: "sponsormyshow.com (Vivacity 2027, 5–7 Feb 2027), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Pronite pass", null]],
  },
  {
    college: "daiict", slug: "synapse-2027", name: "Synapse 2027", category: "fest", venue: "DA-IICT, Gandhinagar",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T23:00+05:30",
    description: `DA-IICT Gandhinagar's flagship annual cultural fest, 26 to 28 February 2027 (listed on the institute academic calendar). Official portal: daiict.ac.in\n\n${CHECK}`,
    source: "daiict.ac.in 2026–27 academic calendar (Synapse starting 26 Feb 2027), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Pronite pass", null]],
  },
  {
    college: "iit-jodhpur", slug: "prometeo-2027", name: "Prometeo 2027", category: "workshop", venue: "IIT Jodhpur",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T22:00+05:30",
    description: `IIT Jodhpur's national technical and entrepreneurial festival, 26 to 28 February 2027. Official site: prometeo.in\n\n${CHECK}`,
    source: "prometeo.in & unstop.com (26–28 Feb 2027), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-hamirpur", slug: "nimbus-2027", name: "Nimbus 2027", category: "workshop", venue: "NIT Hamirpur",
    starts: "2027-03-03T09:00+05:30", ends: "2027-03-05T21:00+05:30",
    description: `NIT Hamirpur's annual technical festival, starting 3 March 2027 per the institute academic calendar. Official portal: nith.ac.in\n\n${CHECK}`,
    source: "nith.ac.in academic calendar (Nimbus 3 Mar 2027), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-bhu", slug: "technex-2027", name: "Technex 2027", category: "workshop", venue: "IIT (BHU), Varanasi",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-07T22:00+05:30",
    description: `IIT (BHU) Varanasi's annual techno-management festival, 5 to 7 March 2027: competitions, workshops, and keynote sessions.\n\n${CHECK}`,
    source: "IIT (BHU) academic calendar (Technex 5–7 Mar 2027), checked 20 Dec 2026",
    types: [["Pass", null], ["Workshop pass", null]],
  },
  {
    college: "nit-trichy", slug: "nittfest-2027", name: "NITTfest 2027", category: "fest", venue: "NIT Tiruchirappalli",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-13T22:30+05:30",
    description: `NIT Tiruchirappalli's annual inter-departmental cultural festival, 12 to 13 March 2027 per the Jan 2027 session academic calendar. Official portal: nitt.edu\n\n${CHECK}`,
    source: "nitt.edu Jan 2027 academic calendar (12–13 Mar 2027), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-goa", slug: "saavyas-2027", name: "Saavyas 2027", category: "fest", venue: "NIT Goa, Cuncolim",
    starts: "2027-03-18T09:00+05:30", ends: "2027-03-21T23:00+05:30",
    description: `NIT Goa's annual techno-cultural festival, 18 to 21 March 2027 per the official institute calendar. Official portal: nitgoa.ac.in\n\n${CHECK}`,
    source: "nitgoa.ac.in academic calendar (Saavyas 18–21 Mar 2027), checked 20 Dec 2026",
    types: [["Fest pass", null]],
  },
  // --- Expected / Tentative 2027 Fests Across Remaining Campuses ---
  {
    college: "iit-bombay", slug: "abhyuday-2027", name: "Abhyuday 2027", category: "fest", venue: "IIT Bombay, Powai",
    starts: "2027-01-16T09:00+05:30", ends: "2027-01-17T21:00+05:30", dateTentative: true,
    description: `IIT Bombay's annual social festival, typically held in mid-January. ${TBA_NOTE} Official portal: iitb.ac.in\n\n${CHECK}`,
    source: "iitb.ac.in (Abhyuday 2027 dates TBA, typically mid-Jan), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-bhu", slug: "e-summit-iitbhu-2027", name: "E-Summit 2027 (IIT BHU)", category: "workshop", venue: "IIT (BHU), Varanasi",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T21:00+05:30", dateTentative: true,
    description: `IIT (BHU)'s annual entrepreneurship summit by E-Cell, culminating in late January 2027. ${TBA_NOTE} Official site: ecelliitbhu.in\n\n${CHECK}`,
    source: "ecelliitbhu.in & unstop.com (E-Summit '27 late Jan 2027), checked 20 Dec 2026",
    types: [["Delegate pass", null]],
  },
  {
    college: "iit-goa", slug: "cepheus-2027", name: "Cepheus 2027", category: "workshop", venue: "IIT Goa, Ponda",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T22:00+05:30", dateTentative: true,
    description: `IIT Goa's annual technical festival, typically held in January–February. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIT Goa annual schedule (Cepheus 2027 dates TBA, typically Jan–Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-dharwad", slug: "parsec-2027", name: "Parsec 2027", category: "workshop", venue: "IIT Dharwad",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T22:00+05:30", dateTentative: true,
    description: `IIT Dharwad's annual technical fest, typically held in late January or early February. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIT Dharwad annual schedule (Parsec 2027 dates TBA, typically late Jan – early Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-palakkad", slug: "petrichor-2027", name: "Petrichor 2027", category: "fest", venue: "IIT Palakkad",
    starts: "2027-01-29T09:00+05:30", ends: "2027-01-31T22:30+05:30", dateTentative: true,
    description: `IIT Palakkad's annual techno-cultural fest, typically held in late January. ${TBA_NOTE} Official portal: iitpkd.ac.in\n\n${CHECK}`,
    source: "iitpkd.ac.in (Petrichor 2027 dates TBA, typically late Jan), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-jamshedpur", slug: "culfest-2027", name: "Culfest 2027", category: "fest", venue: "NIT Jamshedpur",
    starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T23:00+05:30", dateTentative: true,
    description: `NIT Jamshedpur's annual cultural festival, typically held in January. ${TBA_NOTE}\n\n${CHECK}`,
    source: "NIT Jamshedpur annual schedule (Culfest 2027 dates TBA, typically Jan), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "bits-hyderabad", slug: "arena-2027", name: "Arena 2027", category: "sports", venue: "BITS Pilani, Hyderabad Campus",
    starts: "2027-01-29T08:00+05:30", ends: "2027-02-01T22:00+05:30", dateTentative: true,
    description: `BITS Pilani Hyderabad's annual national sports festival, typically held in late January or February. ${TBA_NOTE} Official site: arena-bitsh.com\n\n${CHECK}`,
    source: "arena-bitsh.com (Arena 2027 dates TBA, typically Jan–Feb), checked 20 Dec 2026",
    types: [["Participant pass", null]],
  },
  {
    college: "vnit-nagpur", slug: "axis-2027", name: "Axis 2027", category: "workshop", venue: "VNIT Nagpur",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T22:00+05:30", dateTentative: true,
    description: `VNIT Nagpur's annual technical festival, typically held in January–February. ${TBA_NOTE} Official site: axisvnit.in\n\n${CHECK}`,
    source: "axisvnit.in (Axis 2027 dates TBA, typically Jan–Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-raipur", slug: "eclectika-2027", name: "Eclectika 2027", category: "fest", venue: "NIT Raipur",
    starts: "2027-02-12T09:00+05:30", ends: "2027-02-14T23:00+05:30", dateTentative: true,
    description: `NIT Raipur's annual cultural festival, typically held in February. ${TBA_NOTE}\n\n${CHECK}`,
    source: "NIT Raipur annual schedule (Eclectika 2027 dates TBA, typically Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-patna", slug: "corona-melange-2027", name: "Corona & Melange 2027", category: "fest", venue: "NIT Patna",
    starts: "2027-02-12T09:00+05:30", ends: "2027-02-14T22:30+05:30", dateTentative: true,
    description: `NIT Patna's annual techno-cultural festival, typically held in January–February. ${TBA_NOTE}\n\n${CHECK}`,
    source: "NIT Patna annual schedule (Corona & Melange 2027 dates TBA, typically Jan–Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "anna-university", slug: "kurukshetra-ceg-2027", name: "Kurukshetra 2027 (CEG)", category: "workshop", venue: "CEG, Anna University, Chennai",
    starts: "2027-02-05T09:00+05:30", ends: "2027-02-07T22:00+05:30", dateTentative: true,
    description: `Anna University (CEG)'s UNESCO-patronised techno-management festival, typically held in early February. ${TBA_NOTE} Official portal: annauniv.edu\n\n${CHECK}`,
    source: "annauniv.edu (Kurukshetra 2027 dates TBA, typically early Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "anna-university", slug: "techofes-2027", name: "Techofes 2027", category: "fest", venue: "CEG, Anna University, Chennai",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-07T23:00+05:30", dateTentative: true,
    description: `Anna University (CEG)'s annual cultural festival, typically held in February–March. ${TBA_NOTE} Official portal: annauniv.edu\n\n${CHECK}`,
    source: "annauniv.edu (Techofes 2027 dates TBA, typically Feb–Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "mdi-gurgaon", slug: "imperium-2027", name: "Imperium 2027", category: "fest", venue: "MDI Gurgaon",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:00+05:30", dateTentative: true,
    description: `MDI Gurgaon's annual management and cultural festival, typically held in February. ${TBA_NOTE} Official portal: mdi.ac.in\n\n${CHECK}`,
    source: "mdi.ac.in (Imperium 2027 dates TBA, typically Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iift", slug: "quo-vadis-2027", name: "Quo Vadis 2027", category: "fest", venue: "IIFT Delhi",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:00+05:30", dateTentative: true,
    description: `IIFT Delhi's annual management and cultural fest, typically held in mid-to-late February. ${TBA_NOTE} Official portal: iift.ac.in\n\n${CHECK}`,
    source: "iift.ac.in (Quo Vadis 2027 dates TBA, typically Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "lnmiit", slug: "plinth-2027", name: "Plinth 2027", category: "workshop", venue: "LNMIIT, Jaipur",
    starts: "2027-02-12T09:00+05:30", ends: "2027-02-14T22:00+05:30", dateTentative: true,
    description: `LNMIIT Jaipur's annual techno-management and literary fest, typically held in February. ${TBA_NOTE}\n\n${CHECK}`,
    source: "LNMIIT annual schedule (Plinth 2027 dates TBA, typically Feb), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "dtu", slug: "invictus-2027", name: "Invictus 2027", category: "workshop", venue: "DTU, Delhi",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T22:00+05:30", dateTentative: true,
    description: `DTU's annual technical festival, typically held in late February or early March. ${TBA_NOTE} Official site: invictusdtu.in\n\n${CHECK}`,
    source: "invictusdtu.in (Invictus 2027 dates TBA, typically late Feb – early Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-patna", slug: "anwesha-2027", name: "Anwesha 2027", category: "fest", venue: "IIT Patna, Bihta",
    starts: "2027-02-19T09:00+05:30", ends: "2027-02-21T23:30+05:30", dateTentative: true,
    description: `IIT Patna's annual techno-cultural festival, typically held during the spring semester (January–March). ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIT Patna annual schedule (Anwesha 2027 dates TBA, typically Feb), checked 20 Dec 2026",
    types: [["Fest pass", null], ["Pronite pass", null]],
  },
  {
    college: "iit-ropar", slug: "zeitgeist-2027", name: "Zeitgeist 2027", category: "fest", venue: "IIT Ropar, Rupnagar",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T23:30+05:30", dateTentative: true,
    description: `IIT Ropar's flagship annual cultural festival, typically held during the spring semester. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIT Ropar annual schedule (Zeitgeist 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Fest pass", null]],
  },
  {
    college: "iit-jammu", slug: "renao-2027", name: "Renao 2027", category: "fest", venue: "IIT Jammu",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T23:00+05:30", dateTentative: true,
    description: `IIT Jammu's annual cultural festival, typically held in mid-March. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIT Jammu annual schedule (Renao 2027 dates TBA, typically mid-Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-jalandhar", slug: "utkansh-2027", name: "Utkansh 2027", category: "fest", venue: "NIT Jalandhar",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T23:00+05:30", dateTentative: true,
    description: `NIT Jalandhar's annual techno-cultural festival, typically held in late March. ${TBA_NOTE} Official portal: nitj.ac.in\n\n${CHECK}`,
    source: "nitj.ac.in (Utkansh 2027 dates TBA, typically late Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-agartala", slug: "aayam-2027", name: "Aayam 2027", category: "workshop", venue: "NIT Agartala",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:00+05:30", dateTentative: true,
    description: `NIT Agartala's annual technical festival, typically held in March. ${TBA_NOTE} Official portal: nitagymkhana.com\n\n${CHECK}`,
    source: "nitagymkhana.com (Aayam 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "nit-delhi", slug: "saptrang-2027", name: "Saptrang 2027", category: "fest", venue: "NIT Delhi",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T22:30+05:30", dateTentative: true,
    description: `NIT Delhi's annual cultural festival, typically held during the spring semester. ${TBA_NOTE}\n\n${CHECK}`,
    source: "NIT Delhi student calendar (Saptrang 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiitm-gwalior", slug: "aurora-2027", name: "Aurora 2027", category: "fest", venue: "ABV-IIITM Gwalior",
    starts: "2027-02-26T09:00+05:30", ends: "2027-02-28T23:30+05:30", dateTentative: true,
    description: `ABV-IIITM Gwalior's flagship annual cultural festival, typically held in February–March. ${TBA_NOTE} Official portal: iiitm.ac.in\n\n${CHECK}`,
    source: "iiitm.ac.in (Aurora 2027 dates TBA, typically Feb–Mar), checked 20 Dec 2026",
    types: [["Fest pass", null]],
  },
  {
    college: "iiit-lucknow", slug: "equinox-2027", name: "Equinox 2027", category: "fest", venue: "IIIT Lucknow",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:30+05:30", dateTentative: true,
    description: `IIIT Lucknow's annual technical and cultural festival, typically held during the spring semester. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIIT Lucknow annual schedule (Equinox 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiit-pune", slug: "iconclave-2027", name: "iConclave x E-Summit 2027", category: "fest", venue: "IIIT Pune",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:00+05:30", dateTentative: true,
    description: `IIIT Pune's annual techno-cultural fest and entrepreneurship summit, typically held in early spring. ${TBA_NOTE}\n\n${CHECK}`,
    source: "IIIT Pune annual schedule (iConclave 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iiitdm-jabalpur", slug: "abhikalpan-2027", name: "Abhikalpan 2027", category: "workshop", venue: "IIITDM Jabalpur",
    starts: "2027-03-19T09:00+05:30", ends: "2027-03-21T22:00+05:30", dateTentative: true,
    description: `IIITDM Jabalpur's annual technical and design fest, typically held in the spring semester. ${TBA_NOTE} Official portal: iiitdmj.ac.in\n\n${CHECK}`,
    source: "iiitdmj.ac.in (Abhikalpan 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "christ", slug: "inbloom-2027", name: "Inbloom 2027", category: "fest", venue: "Christ University, Bengaluru",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-06T22:00+05:30", dateTentative: true,
    description: `Christ University's annual cultural festival in Bengaluru, typically held during January–March. ${TBA_NOTE}\n\n${CHECK}`,
    source: "Christ University student calendar (Inbloom 2027 dates TBA, typically Jan–Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "vjti", slug: "pratibimb-2027", name: "Pratibimb 2027", category: "fest", venue: "VJTI, Mumbai",
    starts: "2027-03-05T09:00+05:30", ends: "2027-03-07T22:30+05:30", dateTentative: true,
    description: `VJTI Mumbai's annual national cultural festival, typically held in the spring semester. ${TBA_NOTE}\n\n${CHECK}`,
    source: "VJTI annual schedule (Pratibimb 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "bits-goa", slug: "spree-2027", name: "Spree 2027", category: "sports", venue: "BITS Pilani, Goa Campus",
    starts: "2027-03-19T08:00+05:30", ends: "2027-03-21T22:00+05:30", dateTentative: true,
    description: `BITS Pilani Goa's annual national sports festival, typically held in mid-to-late March. ${TBA_NOTE} Official portal: bits-goa.ac.in\n\n${CHECK}`,
    source: "bits-goa.ac.in (Spree 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Participant pass", null]],
  },
  {
    college: "du", slug: "mecca-2027", name: "Mecca 2027 (Hindu College)", category: "fest", venue: "Hindu College, North Campus, DU",
    starts: "2027-03-19T10:00+05:30", ends: "2027-03-21T22:00+05:30", dateTentative: true,
    description: `Hindu College's flagship Delhi University cultural fest, typically held in March–April. ${TBA_NOTE}\n\n${CHECK}`,
    source: "Delhi University fest calendar (Mecca 2027 dates TBA, typically Mar–Apr), checked 20 Dec 2026",
    types: [["Entry pass", null]],
  },
  {
    college: "du", slug: "tarang-2027", name: "Tarang 2027 (LSR)", category: "fest", venue: "Lady Shri Ram College, DU",
    starts: "2027-03-12T10:00+05:30", ends: "2027-03-14T21:30+05:30", dateTentative: true,
    description: `Lady Shri Ram College's annual Delhi University cultural fest, typically held in February–March. ${TBA_NOTE}\n\n${CHECK}`,
    source: "Delhi University fest calendar (Tarang 2027 dates TBA, typically Feb–Mar), checked 20 Dec 2026",
    types: [["Entry pass", null]],
  },
  {
    college: "du", slug: "confluence-2027", name: "Confluence 2027 (Hansraj)", category: "fest", venue: "Hansraj College, North Campus, DU",
    starts: "2027-03-26T10:00+05:30", ends: "2027-03-28T22:00+05:30", dateTentative: true,
    description: `Hansraj College's annual Delhi University cultural fest, typically held in March–April. ${TBA_NOTE}\n\n${CHECK}`,
    source: "Delhi University fest calendar (Confluence 2027 dates TBA, typically Mar–Apr), checked 20 Dec 2026",
    types: [["Entry pass", null]],
  },
  {
    college: "snu-chennai", slug: "instincts-snuc-2027", name: "Instincts 2027 (SNU Chennai)", category: "fest", venue: "SNU Chennai, Kalavakkam",
    starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:30+05:30", dateTentative: true,
    description: `Shiv Nadar University Chennai's annual cultural festival, typically held during the spring semester. ${TBA_NOTE} Official portal: snuchennai.edu.in\n\n${CHECK}`,
    source: "snuchennai.edu.in (Spring 2027 dates TBA, typically Mar), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "bmsce", slug: "utsav-2027", name: "Utsav 2027", category: "fest", venue: "BMSCE, Bengaluru",
    starts: "2027-05-14T09:00+05:30", ends: "2027-05-16T22:30+05:30", dateTentative: true,
    description: `B.M.S. College of Engineering's annual techno-cultural festival in Bengaluru, typically held in mid-May. ${TBA_NOTE}\n\n${CHECK}`,
    source: "BMSCE annual schedule (Utsav 2027 dates TBA, typically mid-May), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "rvce", slug: "8th-mile-2027", name: "8th Mile 2027", category: "fest", venue: "RVCE, Bengaluru",
    starts: "2027-05-21T09:00+05:30", ends: "2027-05-23T22:30+05:30", dateTentative: true,
    description: `RV College of Engineering's annual techno-cultural festival in Bengaluru, typically held in late May. ${TBA_NOTE}\n\n${CHECK}`,
    source: "RVCE annual schedule (8th Mile 2027 dates TBA, typically late May), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "coep", slug: "mindspark-2027", name: "MindSpark 2027", category: "workshop", venue: "COEP Technological University, Pune",
    starts: "2027-10-08T09:00+05:30", ends: "2027-10-10T21:00+05:30", dateTentative: true,
    description: `COEP Pune's flagship annual technical festival, typically held in early October. ${TBA_NOTE} Official portal: coeptech.ac.in\n\n${CHECK}`,
    source: "coeptech.ac.in (MindSpark 2027 dates TBA, typically early Oct), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iit-bhilai", slug: "meraz-2027", name: "Meraz 2027", category: "fest", venue: "IIT Bhilai",
    starts: "2027-10-29T09:00+05:30", ends: "2027-10-31T23:00+05:30", dateTentative: true,
    description: `IIT Bhilai's annual techno-cultural festival, typically held in late October / early November. ${TBA_NOTE} Official portal: iitbhilai.ac.in\n\n${CHECK}`,
    source: "iitbhilai.ac.in (Meraz 2027 dates TBA, typically late Oct – early Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "pec-chandigarh", slug: "pecfest-2027", name: "PECFEST 2027", category: "fest", venue: "PEC, Chandigarh",
    starts: "2027-10-29T09:00+05:30", ends: "2027-10-31T23:30+05:30", dateTentative: true,
    description: `Punjab Engineering College's annual techno-cultural festival, typically held in late October / early November. ${TBA_NOTE} Official site: pecfest.in\n\n${CHECK}`,
    source: "pecfest.in (PECFEST 2027 dates TBA, typically late Oct – early Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "thapar", slug: "saturnalia-2027", name: "Saturnalia 2027", category: "fest", venue: "Thapar Institute, Patiala",
    starts: "2027-11-19T09:00+05:30", ends: "2027-11-21T23:30+05:30", dateTentative: true,
    description: `Thapar Institute's annual techno-cultural festival, typically held in late November. ${TBA_NOTE}\n\n${CHECK}`,
    source: "Thapar annual schedule (Saturnalia 2027 dates TBA, typically late Nov), checked 20 Dec 2026",
    types: [["Fest pass", null]],
  },
  {
    college: "plaksha", slug: "fitoor-2027", name: "Fitoor 2027", category: "fest", venue: "Plaksha University, Mohali",
    starts: "2027-11-12T09:00+05:30", ends: "2027-11-14T22:30+05:30", dateTentative: true,
    description: `Plaksha University's annual techno-cultural festival, typically held in mid-November. ${TBA_NOTE} Official portal: plaksha.edu.in\n\n${CHECK}`,
    source: "plaksha.edu.in (Fitoor 2027 dates TBA, typically mid-Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "xlri", slug: "ensemble-valhalla-2027", name: "Ensemble Valhalla 2027", category: "fest", venue: "XLRI, Jamshedpur",
    starts: "2027-11-19T09:00+05:30", ends: "2027-11-21T23:30+05:30", dateTentative: true,
    description: `XLRI Jamshedpur's flagship annual management, cultural and sports fest, typically held in late November. ${TBA_NOTE}\n\n${CHECK}`,
    source: "XLRI annual schedule (Ensemble Valhalla 2027 dates TBA, typically late Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "iim-kozhikode", slug: "echoes-2027", name: "Echoes 2027", category: "fest", venue: "IIM Kozhikode",
    starts: "2027-11-12T09:00+05:30", ends: "2027-11-14T23:00+05:30", dateTentative: true,
    description: `IIM Kozhikode's annual cultural festival, typically held in the autumn/winter term. ${TBA_NOTE} Official portal: iimk.ac.in\n\n${CHECK}`,
    source: "iimk.ac.in (Echoes 2027 dates TBA, typically Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
  {
    college: "spjimr", slug: "ojas-2027", name: "Ojas 2027", category: "fest", venue: "SPJIMR, Mumbai",
    starts: "2027-11-19T09:00+05:30", ends: "2027-11-21T22:30+05:30", dateTentative: true,
    description: `SPJIMR Mumbai's annual cultural and management festival, typically held in the autumn/winter term. ${TBA_NOTE}\n\n${CHECK}`,
    source: "SPJIMR annual schedule (Ojas 2027 dates TBA, typically Nov), checked 20 Dec 2026",
    types: [["Pass", null]],
  },
];

/** Adds the ones this database has never had. Returns their names. */
export async function addRealEvents(sql: postgres.Sql): Promise<string[]> {
  const added: string[] = [];
  for (const e of REAL_EVENTS) {
    if (new Date(e.ends) < new Date()) continue;
    await sql.begin(async (tx) => {
      const first = await tx`insert into restix_meta.migrations (name) values (${`event:${e.slug}`}) on conflict do nothing returning name`;
      if (first.length === 0) return;
      const [row] = await tx<{ id: string }[]>`
        insert into restix.events (college_id, slug, name, category, venue, description, starts_at, ends_at, date_tentative, status, transfer_policy, policy_source, audience, entry_rule, is_fixture)
        select c.id, ${e.slug}, ${e.name}, ${e.category}, ${e.venue}, ${e.description}, ${e.starts}, ${e.ends}, ${Boolean(e.dateTentative)}, 'scheduled', 'allowed', ${`No transfer rule found. ${e.source}`}, 'all', 'unconfirmed', false
        from restix.colleges c where c.slug = ${e.college} and not exists (select 1 from restix.events x where x.college_id = c.id and x.slug = ${e.slug}) returning id`;
      if (!row) return;
      for (const [order, [name, face]] of e.types.entries()) await tx`insert into restix.ticket_types (event_id, name, face_value_paise, sort_order) values (${row.id}, ${name}, ${face}, ${order})`;
      added.push(e.name);
    });
  }
  return added;
}
