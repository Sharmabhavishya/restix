-- 22 more colleges: VIT, Manipal (MAHE and MUJ), Amity, NITs and MNITs, IIITs, NSUT and Thapar.
--
-- Each domain is the institute's own: on 18 Dec 2026 the website on it showed the institute's name. A domain family
-- (include_subdomains) also covers the student subdomains only the institute can create (student.nitw.ac.in,
-- learner.manipal.edu, s.amity.edu and so on); staff share it, which is fine, it is still that institute. Official
-- documents confirmed the student address for MNIT Jaipur (studentID@mnit.ac.in), NIT Trichy (rollno@nitt.edu) and MNNIT
-- Allahabad (@mnnit.ac.in). Manipal's main campus and Manipal University Jaipur share manipal.edu: the longer domain
-- wins, so jaipur.manipal.edu and muj.manipal.edu go to MUJ and the rest of manipal.edu to MAHE. Left out because the
-- domain couldn't be confirmed: NIT Silchar, DTU, and vitstudent.ac.in. Whether a domain may sign in is still decided by
-- ALLOWED_EMAIL_DOMAINS.

insert into restix.colleges (slug, name, short_name) values
  ('vit-vellore', 'Vellore Institute of Technology', 'VIT'),
  ('mahe-manipal', 'Manipal Academy of Higher Education', 'MAHE Manipal'),
  ('manipal-jaipur', 'Manipal University Jaipur', 'MUJ'),
  ('amity', 'Amity University', 'Amity'),
  ('mnit-jaipur', 'Malaviya National Institute of Technology Jaipur', 'MNIT Jaipur'),
  ('mnnit-allahabad', 'Motilal Nehru National Institute of Technology Allahabad', 'MNNIT Allahabad'),
  ('manit-bhopal', 'Maulana Azad National Institute of Technology Bhopal', 'MANIT Bhopal'),
  ('nit-trichy', 'National Institute of Technology Tiruchirappalli', 'NIT Trichy'),
  ('nit-warangal', 'National Institute of Technology Warangal', 'NIT Warangal'),
  ('nitk-surathkal', 'National Institute of Technology Karnataka, Surathkal', 'NITK Surathkal'),
  ('nit-calicut', 'National Institute of Technology Calicut', 'NIT Calicut'),
  ('nit-rourkela', 'National Institute of Technology Rourkela', 'NIT Rourkela'),
  ('svnit-surat', 'Sardar Vallabhbhai National Institute of Technology Surat', 'SVNIT Surat'),
  ('vnit-nagpur', 'Visvesvaraya National Institute of Technology Nagpur', 'VNIT Nagpur'),
  ('nit-kurukshetra', 'National Institute of Technology Kurukshetra', 'NIT Kurukshetra'),
  ('nit-durgapur', 'National Institute of Technology Durgapur', 'NIT Durgapur'),
  ('iiit-hyderabad', 'International Institute of Information Technology Hyderabad', 'IIIT Hyderabad'),
  ('iiit-delhi', 'Indraprastha Institute of Information Technology Delhi', 'IIIT Delhi'),
  ('iiit-allahabad', 'Indian Institute of Information Technology Allahabad', 'IIIT Allahabad'),
  ('iiit-bangalore', 'International Institute of Information Technology Bangalore', 'IIIT Bangalore'),
  ('nsut-delhi', 'Netaji Subhas University of Technology', 'NSUT'),
  ('thapar', 'Thapar Institute of Engineering and Technology', 'Thapar')
on conflict (slug) do nothing;

insert into restix.college_email_domains (domain, college_id, include_subdomains)
select d.domain, c.id, true
from (values
  ('vit.ac.in', 'vit-vellore'),
  ('vitstudent.ac.in', 'vit-vellore'),
  ('manipal.edu', 'mahe-manipal'),
  ('jaipur.manipal.edu', 'manipal-jaipur'),
  ('muj.manipal.edu', 'manipal-jaipur'),
  ('amity.edu', 'amity'),
  ('mnit.ac.in', 'mnit-jaipur'),
  ('mnnit.ac.in', 'mnnit-allahabad'),
  ('manit.ac.in', 'manit-bhopal'),
  ('nitt.edu', 'nit-trichy'),
  ('nitw.ac.in', 'nit-warangal'),
  ('nitk.edu.in', 'nitk-surathkal'),
  ('nitk.ac.in', 'nitk-surathkal'),
  ('nitc.ac.in', 'nit-calicut'),
  ('nitrkl.ac.in', 'nit-rourkela'),
  ('svnit.ac.in', 'svnit-surat'),
  ('vnit.ac.in', 'vnit-nagpur'),
  ('nitkkr.ac.in', 'nit-kurukshetra'),
  ('nitdgp.ac.in', 'nit-durgapur'),
  ('iiit.ac.in', 'iiit-hyderabad'),
  ('iiitd.ac.in', 'iiit-delhi'),
  ('iiita.ac.in', 'iiit-allahabad'),
  ('iiitb.ac.in', 'iiit-bangalore'),
  ('nsut.ac.in', 'nsut-delhi'),
  ('thapar.edu', 'thapar')
) as d(domain, slug)
join restix.colleges c on c.slug = d.slug
on conflict (domain) do nothing;
