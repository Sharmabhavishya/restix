-- More colleges: every IIT and the three BITS Pilani campuses in India.
--
-- 1. A domain can now cover its subdomains too (include_subdomains). Student addresses at these
--    institutes are on the institute domain or under it (smail.iitm.ac.in, kgpian.iitkgp.ac.in,
--    department and programme subdomains), and only the institute can create those. Whether a
--    domain may sign in at all is still decided by ALLOWED_EMAIL_DOMAINS (src/lib/email-domain.ts),
--    where a family is written as *.iitm.ac.in; this table only says which college it belongs to.
--    The longest matching domain wins.
-- 2. The colleges. Each domain was checked on 14 Dec 2026: the website on it is the institute
--    own site, and it has its own mail servers. IIT BHU students sign in on itbhu.ac.in and also
--    have iitbhu.ac.in (official CCIS email guidelines). Each BITS campus has its own domain, so
--    each campus is its own college (Dubai and WILP addresses are not included).
-- 3. Event web addresses (/e/<slug>) are public and carry no college, so a slug must now be unique
--    across all colleges, not only within one.

alter table restix.college_email_domains
  add column if not exists include_subdomains boolean not null default false;

insert into restix.colleges (slug, name, short_name) values
  ('iit-bombay', 'Indian Institute of Technology Bombay', 'IIT Bombay'),
  ('iit-delhi', 'Indian Institute of Technology Delhi', 'IIT Delhi'),
  ('iit-madras', 'Indian Institute of Technology Madras', 'IIT Madras'),
  ('iit-kanpur', 'Indian Institute of Technology Kanpur', 'IIT Kanpur'),
  ('iit-kharagpur', 'Indian Institute of Technology Kharagpur', 'IIT Kharagpur'),
  ('iit-roorkee', 'Indian Institute of Technology Roorkee', 'IIT Roorkee'),
  ('iit-guwahati', 'Indian Institute of Technology Guwahati', 'IIT Guwahati'),
  ('iit-hyderabad', 'Indian Institute of Technology Hyderabad', 'IIT Hyderabad'),
  ('iit-bhu', 'Indian Institute of Technology (BHU) Varanasi', 'IIT BHU'),
  ('iit-dhanbad', 'Indian Institute of Technology (ISM) Dhanbad', 'IIT Dhanbad'),
  ('iit-indore', 'Indian Institute of Technology Indore', 'IIT Indore'),
  ('iit-ropar', 'Indian Institute of Technology Ropar', 'IIT Ropar'),
  ('iit-bhubaneswar', 'Indian Institute of Technology Bhubaneswar', 'IIT Bhubaneswar'),
  ('iit-gandhinagar', 'Indian Institute of Technology Gandhinagar', 'IIT Gandhinagar'),
  ('iit-jodhpur', 'Indian Institute of Technology Jodhpur', 'IIT Jodhpur'),
  ('iit-patna', 'Indian Institute of Technology Patna', 'IIT Patna'),
  ('iit-mandi', 'Indian Institute of Technology Mandi', 'IIT Mandi'),
  ('iit-tirupati', 'Indian Institute of Technology Tirupati', 'IIT Tirupati'),
  ('iit-palakkad', 'Indian Institute of Technology Palakkad', 'IIT Palakkad'),
  ('iit-dharwad', 'Indian Institute of Technology Dharwad', 'IIT Dharwad'),
  ('iit-bhilai', 'Indian Institute of Technology Bhilai', 'IIT Bhilai'),
  ('iit-jammu', 'Indian Institute of Technology Jammu', 'IIT Jammu'),
  ('iit-goa', 'Indian Institute of Technology Goa', 'IIT Goa'),
  ('bits-pilani', 'BITS Pilani, Pilani Campus', 'BITS Pilani'),
  ('bits-goa', 'BITS Pilani, K K Birla Goa Campus', 'BITS Goa'),
  ('bits-hyderabad', 'BITS Pilani, Hyderabad Campus', 'BITS Hyderabad')
on conflict (slug) do nothing;

insert into restix.college_email_domains (domain, college_id, include_subdomains)
select d.domain, c.id, true
from (values
  ('iitb.ac.in', 'iit-bombay'),
  ('iitd.ac.in', 'iit-delhi'),
  ('iitm.ac.in', 'iit-madras'),
  ('iitk.ac.in', 'iit-kanpur'),
  ('iitkgp.ac.in', 'iit-kharagpur'),
  ('iitr.ac.in', 'iit-roorkee'),
  ('iitg.ac.in', 'iit-guwahati'),
  ('iith.ac.in', 'iit-hyderabad'),
  ('iitbhu.ac.in', 'iit-bhu'),
  ('itbhu.ac.in', 'iit-bhu'),
  ('iitism.ac.in', 'iit-dhanbad'),
  ('iiti.ac.in', 'iit-indore'),
  ('iitrpr.ac.in', 'iit-ropar'),
  ('iitbbs.ac.in', 'iit-bhubaneswar'),
  ('iitgn.ac.in', 'iit-gandhinagar'),
  ('iitj.ac.in', 'iit-jodhpur'),
  ('iitp.ac.in', 'iit-patna'),
  ('iitmandi.ac.in', 'iit-mandi'),
  ('iittp.ac.in', 'iit-tirupati'),
  ('iitpkd.ac.in', 'iit-palakkad'),
  ('iitdh.ac.in', 'iit-dharwad'),
  ('iitbhilai.ac.in', 'iit-bhilai'),
  ('iitjammu.ac.in', 'iit-jammu'),
  ('iitgoa.ac.in', 'iit-goa'),
  ('pilani.bits-pilani.ac.in', 'bits-pilani'),
  ('goa.bits-pilani.ac.in', 'bits-goa'),
  ('hyderabad.bits-pilani.ac.in', 'bits-hyderabad')
) as d(domain, slug)
join restix.colleges c on c.slug = d.slug
on conflict (domain) do nothing;

create unique index if not exists events_slug_unique on restix.events (slug);
