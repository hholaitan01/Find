-- Sample providers: copy, timelines and reviews exactly as in the design.

update public.providers set
  about = 'We build furniture that lasts a lifetime. From a single chair to a full kitchen, every piece is measured, cut and finished in our Yaba workshop. Free measurement visits within Lagos Mainland.',
  background = '[
    {"year":"2006","title":"Apprenticeship","body":"Trained for 4 years under master carpenter Baba Femi in Oyingbo."},
    {"year":"2011","title":"Opened first workshop","body":"Started Kunle Woodworks with two benches and one apprentice."},
    {"year":"2017","title":"Hotel fit-out contract","body":"Built 60 room sets for a boutique hotel in Ikeja GRA."},
    {"year":"2023","title":"Team of 8","body":"Now training 4 apprentices of our own and delivering across Lagos."}
  ]'::jsonb
where slug = 'kunle-woodworks';

update public.providers set
  about = 'I sew for weddings, owambes and everyday wear. Alterations done while you wait.',
  background = '[
    {"year":"2011","title":"Own studio in Yaba","body":"Serving brides and families for over a decade."}
  ]'::jsonb
where slug = 'stitch-by-funke';

update public.providers set
  about = 'Generator down? We come to you, 7 days a week. Specialists in Perkins, Mikano and Lister diesel sets from 5kVA to 500kVA. Genuine parts only, with a 3-month warranty on all repairs.',
  background = '[
    {"year":"2012","title":"Trained at Mikano","body":"Certified technician programme, diesel generating sets."},
    {"year":"2015","title":"Went independent","body":"Started serving homes and small businesses in Surulere."},
    {"year":"2020","title":"Maintenance contracts","body":"Now maintaining sets for 3 hospitals and 20+ estates."}
  ]'::jsonb
where slug = 'emeka-power';

update public.providers set
  about = 'Burst pipe? Blocked toilet? We fix it today. Clear prices before we start, and we clean up after ourselves.',
  background = '[
    {"year":"2015","title":"Started FlowFix","body":"Serving homes and offices across the Mainland."}
  ]'::jsonb
where slug = 'flowfix-plumbing';

update public.providers set
  tagline = 'Got a deadline tomorrow? I design flyers, logos, menus and event banners fast without cutting corners.',
  about = 'Got a deadline tomorrow? I design flyers, logos, menus and event banners fast without cutting corners. Send me your idea on chat and get first drafts within 3 hours.',
  background = '[
    {"year":"2019","title":"BSc Fine & Applied Arts","body":"University of Lagos, graphics major."},
    {"year":"2020","title":"Agency designer","body":"2 years at a Lagos ad agency working on FMCG campaigns."},
    {"year":"2022","title":"Freelance full-time","body":"Serving churches, restaurants and startups across Nigeria."}
  ]'::jsonb
where slug = 'ada-designs';

update public.providers set
  about = 'COREN-registered electrician. Rewiring, fault finding, distribution boards, and solar/inverter systems sized for your home.',
  background = '[
    {"year":"2014","title":"HND Electrical Engineering","body":"Yaba College of Technology."},
    {"year":"2018","title":"Solar specialist","body":"Installed 150+ home solar systems since."}
  ]'::jsonb
where slug = 'brightwire';

-- Replace the sample reviews (only the seeded ones, which have no author account).
delete from public.reviews r
using public.providers p
where p.id = r.provider_id and p.owner_id is null and r.author_id is null;

insert into public.reviews (provider_id, author_name, rating, body, created_at)
select p.id, v.author, v.rating, v.body, v.at::timestamptz
from (values
  ('kunle-woodworks', 'Tunde B.', 5, 'Came to measure the same day I called. The wardrobe is beautiful and was finished before the date he promised.', '2026-08-14'),
  ('kunle-woodworks', 'Grace E.', 5, 'Honest pricing and very neat work. My kitchen looks brand new.', '2026-07-22'),
  ('kunle-woodworks', 'Bisi A.', 4, 'Great quality. Delivery was one day late but he called to explain.', '2026-06-10'),
  ('stitch-by-funke', 'Yemi O.', 5, 'Perfect fit first time.', '2026-08-03'),
  ('emeka-power', 'Musa K.', 5, 'Our gen packed up at 10pm. Emeka was there in 40 minutes and had it running before midnight. Lifesaver.', '2026-09-08'),
  ('emeka-power', 'Ifeoma N.', 5, 'Services our estate gen every month. Always on time, always explains what he did.', '2026-08-19'),
  ('emeka-power', 'Chidi N.', 4, 'Good work. Parts had to be ordered so it took two days.', '2026-07-02'),
  ('flowfix-plumbing', 'Halima S.', 5, 'Came within the hour and fixed a leak two other plumbers couldn’t find.', '2026-08-11'),
  ('ada-designs', 'Kemi F.', 5, 'Needed a programme flyer by morning. Ada sent three options in two hours. Brilliant.', '2026-09-12'),
  ('ada-designs', 'Pastor T.', 5, 'My new logo is perfect. She listened to everything I said.', '2026-08-05'),
  ('brightwire', 'Kemi D.', 5, 'Our inverter now runs the whole house. Very knowledgeable.', '2026-08-27')
) as v(slug, author, rating, body, at)
join public.providers p on p.slug = v.slug;

-- The listed totals stand for the full review history, not just the samples above.
update public.providers p set rating = v.rating, review_count = v.n
from (values
  ('kunle-woodworks', 4.9, 128), ('stitch-by-funke', 4.8, 57), ('emeka-power', 4.8, 211),
  ('flowfix-plumbing', 4.7, 88), ('ada-designs', 4.9, 96), ('brightwire', 4.8, 63)
) as v(slug, rating, n)
where p.slug = v.slug;
