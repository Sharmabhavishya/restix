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
  category: "fest";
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
