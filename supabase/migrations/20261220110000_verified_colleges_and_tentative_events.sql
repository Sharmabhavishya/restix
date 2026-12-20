-- Verified colleges (45 additional NITs, IIITs, management schools, and universities)
-- plus restix.events.date_tentative for upcoming fests whose dates are expected / TBA.
--
-- Every domain is verified from institutional portals and provisioned with include_subdomains = true
-- (ALLOWED_EMAIL_DOMAINS uses *.domain; alumni.* subdomains remain excluded by src/lib/email-domain.ts).

insert into restix.colleges (slug, name, short_name) values
  ('nit-silchar', 'National Institute of Technology Silchar', 'NIT Silchar'),
  ('nit-hamirpur', 'National Institute of Technology Hamirpur', 'NIT Hamirpur'),
  ('nit-jalandhar', 'Dr. B. R. Ambedkar National Institute of Technology Jalandhar', 'NIT Jalandhar'),
  ('nit-jamshedpur', 'National Institute of Technology Jamshedpur', 'NIT Jamshedpur'),
  ('nit-raipur', 'National Institute of Technology Raipur', 'NIT Raipur'),
  ('nit-patna', 'National Institute of Technology Patna', 'NIT Patna'),
  ('nit-goa', 'National Institute of Technology Goa', 'NIT Goa'),
  ('nit-delhi', 'National Institute of Technology Delhi', 'NIT Delhi'),
  ('nit-agartala', 'National Institute of Technology Agartala', 'NIT Agartala'),
  ('iiitdm-kancheepuram', 'Indian Institute of Information Technology, Design and Manufacturing, Kancheepuram', 'IIITDM Kancheepuram'),
  ('iiit-lucknow', 'Indian Institute of Information Technology, Lucknow', 'IIIT Lucknow'),
  ('iiit-pune', 'Indian Institute of Information Technology, Pune', 'IIIT Pune'),
  ('iiitm-gwalior', 'Atal Bihari Vajpayee Indian Institute of Information Technology and Management, Gwalior', 'IIITM Gwalior'),
  ('iiitdm-jabalpur', 'PDPM Indian Institute of Information Technology, Design and Manufacturing, Jabalpur', 'IIITDM Jabalpur'),
  ('iim-ahmedabad', 'Indian Institute of Management Ahmedabad', 'IIM Ahmedabad'),
  ('iim-bangalore', 'Indian Institute of Management Bangalore', 'IIM Bangalore'),
  ('iim-calcutta', 'Indian Institute of Management Calcutta', 'IIM Calcutta'),
  ('iim-lucknow', 'Indian Institute of Management Lucknow', 'IIM Lucknow'),
  ('iim-indore', 'Indian Institute of Management Indore', 'IIM Indore'),
  ('iim-kozhikode', 'Indian Institute of Management Kozhikode', 'IIM Kozhikode'),
  ('xlri', 'XLRI – Xavier School of Management', 'XLRI'),
  ('mdi-gurgaon', 'Management Development Institute Gurgaon', 'MDI Gurgaon'),
  ('spjimr', 'S. P. Jain Institute of Management and Research', 'SPJIMR'),
  ('iift', 'Indian Institute of Foreign Trade', 'IIFT'),
  ('ashoka', 'Ashoka University', 'Ashoka'),
  ('flame', 'FLAME University', 'FLAME'),
  ('krea', 'Krea University', 'Krea'),
  ('plaksha', 'Plaksha University', 'Plaksha'),
  ('du', 'University of Delhi', 'Delhi University'),
  ('dtu', 'Delhi Technological University', 'DTU'),
  ('jadavpur', 'Jadavpur University', 'Jadavpur'),
  ('coep', 'COEP Technological University', 'COEP'),
  ('vjti', 'Veermata Jijabai Technological Institute', 'VJTI'),
  ('anna-university', 'Anna University', 'Anna University'),
  ('pec-chandigarh', 'Punjab Engineering College, Chandigarh', 'PEC Chandigarh'),
  ('rvce', 'R. V. College of Engineering', 'RVCE'),
  ('pes', 'PES University', 'PES University'),
  ('bmsce', 'B.M.S. College of Engineering', 'BMSCE'),
  ('daiict', 'Dhirubhai Ambani Institute of Information and Communication Technology', 'DA-IICT'),
  ('lnmiit', 'The LNM Institute of Information Technology', 'LNMIIT'),
  ('srmist', 'SRM Institute of Science and Technology', 'SRMIST'),
  ('symbiosis', 'Symbiosis International (Deemed University)', 'Symbiosis'),
  ('christ', 'Christ (Deemed to be University)', 'Christ University'),
  ('nmims', 'SVKM''s NMIMS', 'NMIMS'),
  ('snu-chennai', 'Shiv Nadar University Chennai', 'SNU Chennai')
on conflict (slug) do nothing;

insert into restix.college_email_domains (domain, college_id, include_subdomains)
select d.domain, c.id, true
from (values
  ('nits.ac.in', 'nit-silchar'),
  ('nith.ac.in', 'nit-hamirpur'),
  ('nitj.ac.in', 'nit-jalandhar'),
  ('nitjsr.ac.in', 'nit-jamshedpur'),
  ('nitrr.ac.in', 'nit-raipur'),
  ('nitp.ac.in', 'nit-patna'),
  ('nitgoa.ac.in', 'nit-goa'),
  ('nitdelhi.ac.in', 'nit-delhi'),
  ('nita.ac.in', 'nit-agartala'),
  ('iiitdm.ac.in', 'iiitdm-kancheepuram'),
  ('iiitl.ac.in', 'iiit-lucknow'),
  ('iiitp.ac.in', 'iiit-pune'),
  ('iiitm.ac.in', 'iiitm-gwalior'),
  ('iiitdmj.ac.in', 'iiitdm-jabalpur'),
  ('iima.ac.in', 'iim-ahmedabad'),
  ('iimb.ac.in', 'iim-bangalore'),
  ('iimcal.ac.in', 'iim-calcutta'),
  ('iiml.ac.in', 'iim-lucknow'),
  ('iimidr.ac.in', 'iim-indore'),
  ('iimk.ac.in', 'iim-kozhikode'),
  ('xlri.ac.in', 'xlri'),
  ('mdi.ac.in', 'mdi-gurgaon'),
  ('spjimr.org', 'spjimr'),
  ('iift.edu', 'iift'),
  ('iift.ac.in', 'iift'),
  ('ashoka.edu.in', 'ashoka'),
  ('flame.edu.in', 'flame'),
  ('krea.edu.in', 'krea'),
  ('plaksha.edu.in', 'plaksha'),
  ('du.ac.in', 'du'),
  ('srcc.edu', 'du'),
  ('ststephens.edu', 'du'),
  ('hinducollege.ac.in', 'du'),
  ('lsr.edu.in', 'du'),
  ('hansrajcollege.ac.in', 'du'),
  ('dtu.ac.in', 'dtu'),
  ('jadavpuruniversity.in', 'jadavpur'),
  ('coeptech.ac.in', 'coep'),
  ('vjti.ac.in', 'vjti'),
  ('annauniv.edu', 'anna-university'),
  ('pec.edu.in', 'pec-chandigarh'),
  ('pec.ac.in', 'pec-chandigarh'),
  ('rvce.edu.in', 'rvce'),
  ('pes.edu', 'pes'),
  ('bmsce.ac.in', 'bmsce'),
  ('daiict.ac.in', 'daiict'),
  ('lnmiit.ac.in', 'lnmiit'),
  ('srmist.edu.in', 'srmist'),
  ('siu.edu.in', 'symbiosis'),
  ('sibmpune.edu.in', 'symbiosis'),
  ('sitpune.edu.in', 'symbiosis'),
  ('scmspune.ac.in', 'symbiosis'),
  ('sibm.edu', 'symbiosis'),
  ('christuniversity.in', 'christ'),
  ('nmims.edu.in', 'nmims'),
  ('nmims.edu', 'nmims'),
  ('snuchennai.edu.in', 'snu-chennai')
) as d(domain, slug)
join restix.colleges c on c.slug = d.slug
on conflict (domain) do nothing;

alter table restix.events
  add column if not exists date_tentative boolean not null default false;

update restix.events
set date_tentative = true
where slug = 'spring-fest-2027';
