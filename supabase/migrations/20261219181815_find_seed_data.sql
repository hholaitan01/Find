-- Seed categories and the six sample providers from the Find design.

insert into public.categories (slug, name, group_name, icon, sort) values
 ('carpenter','Carpenter','Trades & repairs','hammer',1),
 ('generator-repair','Generator repair','Trades & repairs','fuel',2),
 ('plumber','Plumber','Trades & repairs','wrench',3),
 ('electrician','Electrician','Trades & repairs','zap',4),
 ('ac-repair','AC repair','Trades & repairs','air-vent',5),
 ('painter','Painter','Trades & repairs','paint-roller',6),
 ('driver-for-the-day','Driver for the day','Transport','car',7),
 ('car-hire-driver','Car hire + driver','Transport','car-front',8),
 ('moving-haulage','Moving & haulage','Transport','truck',9),
 ('dispatch-rider','Dispatch rider','Transport','bike',10),
 ('graphic-design','Graphic design','Creative & digital','pen-tool',11),
 ('photography','Photography','Creative & digital','camera',12),
 ('websites-apps','Websites & apps','Creative & digital','code',13),
 ('video-editing','Video editing','Creative & digital','clapperboard',14),
 ('cleaning','Cleaning','Home services','spray-can',15),
 ('catering','Catering','Home services','chef-hat',16),
 ('laundry','Laundry','Home services','shirt',17),
 ('fumigation','Fumigation','Home services','bug',18),
 ('tailor','Tailor','Personal services','scissors',19),
 ('hair-makeup','Hair & makeup','Personal services','sparkles',20),
 ('event-planning','Event planning','Personal services','party-popper',21);

insert into public.providers (slug, business_name, category_slug, tagline, about, languages, years_experience, jobs_done, starting_price, rating, review_count, location, distance_m, available_now, takes_urgent, availability_note, reply_minutes, verified, background, profile_views) values
('kunle-woodworks','Kunle Woodworks','carpenter','We build furniture that lasts a lifetime.',
 'We build furniture that lasts a lifetime. From a single shelf to a full fitted kitchen, we measure, build and install — on time and with clear pricing.',
 'English, Yoruba',18,340,25000,4.9,128,'Yaba, Lagos',811,true,true,'Takes urgent, same-day jobs',12,true,
 '[{"year":"2006","title":"Apprenticeship","body":"Trained for 4 years under master carpenters in Oyingbo."},{"year":"2010","title":"Opened the workshop","body":"Started Kunle Woodworks in Yaba with two apprentices."},{"year":"2018","title":"Fitted interiors","body":"Expanded into wardrobes, kitchens and office fit-outs across Lagos."}]'::jsonb, 1204),
('stitch-by-funke','Funke Bello','tailor','I sew for weddings, owambes and everyday wear.',
 'I sew for weddings, owambes and everyday wear. Alterations, aso-ebi for groups and made-to-measure outfits — fittings at my studio or at your home.',
 'English, Yoruba',15,600,7000,4.8,57,'Yaba, Lagos',956,true,false,'Message to agree a time.',30,false,
 '[{"year":"2009","title":"Fashion school","body":"Trained in pattern cutting and finishing in Surulere."},{"year":"2011","title":"Own studio in Yaba","body":"Serving brides and families for over a decade."}]'::jsonb, 640),
('emeka-power','Emeka Power & Gen Services','generator-repair','Generator down? We come to you, 7 days a week.',
 'Generator down? We come to you, 7 days a week. Specialists in diesel and petrol generators, servicing, overhauls and changeover installation.',
 'English, Igbo, Pidgin',14,890,15000,4.8,211,'Surulere, Lagos',2100,true,true,'Takes urgent, same-day jobs',8,true,
 '[{"year":"2012","title":"Trained at Mikano","body":"Certified technician programme, diesel and gas generators."},{"year":"2016","title":"Emeka Power founded","body":"Mobile repair team covering Lagos Mainland and Island."}]'::jsonb, 2310),
('flowfix-plumbing','FlowFix Plumbing','plumber','Burst pipe? Blocked toilet? We fix it today.',
 'Burst pipe? Blocked toilet? We fix it today. Clear prices before we start, tidy work and a 30-day guarantee on repairs.',
 'English, Hausa, Pidgin',11,520,8000,4.7,88,'Surulere, Lagos',1400,true,true,'Takes urgent, same-day jobs',18,false,
 '[{"year":"2013","title":"Site plumber","body":"Worked on residential estates in Lekki and Ajah."},{"year":"2015","title":"Started FlowFix","body":"Serving homes and offices across the Mainland."}]'::jsonb, 980),
('ada-designs','Ada Okafor','graphic-design','Got a deadline tomorrow? I design flyers, logos and menus fast.',
 'Got a deadline tomorrow? I design flyers, logos, menus and social posts — quick turnaround, three options on the first draft and unlimited small edits.',
 'English, Igbo',7,410,10000,4.9,96,'Gbagada, Lagos',5200,true,true,'Takes urgent, same-day jobs',5,true,
 '[{"year":"2019","title":"BSc Fine & Applied Arts","body":"University of Lagos, graphic design major."},{"year":"2021","title":"Freelance studio","body":"Brand and print work for restaurants, churches and small businesses."}]'::jsonb, 1520),
('brightwire','BrightWire Electrical','electrician','COREN-registered electrician.',
 'COREN-registered electrician. Rewiring, fault finding, inverter and solar installation for homes and offices.',
 'English, Yoruba',10,230,12000,4.8,63,'Gbagada, Lagos',4900,false,false,'Books 1–2 days ahead',25,true,
 '[{"year":"2014","title":"HND Electrical Engineering","body":"Yaba College of Technology."},{"year":"2017","title":"BrightWire Electrical","body":"Residential and commercial installations across Lagos."}]'::jsonb, 870);

insert into public.provider_photos (provider_id, image, title, caption, sort)
select id, v.image, v.title, v.caption, 0 from public.providers p join (values
 ('kunle-woodworks','asset:woodwork','Built-in wardrobe, Lekki','Mahogany wardrobe with soft-close doors. Delivered in 9 days.'),
 ('stitch-by-funke','asset:tailor','Aso-ebi for 30 guests','Matching outfits delivered a week before the wedding.'),
 ('emeka-power','asset:generator','100kVA overhaul, Ikeja','Full engine overhaul for a bakery. Back running in 36 hours.'),
 ('flowfix-plumbing','asset:plumbing','Kitchen re-pipe, Yaba','Replaced old galvanised pipes with PPR. One day job.'),
 ('ada-designs','asset:design','Brand kit for a café','Logo, cards, menu and opening flyer — delivered in 2 days.'),
 ('brightwire','asset:electric','New distribution board','Full rewire of a 4-bed duplex in Magodo.')
) as v(slug,image,title,caption) on v.slug = p.slug;

-- seed one featured review per provider without disturbing the seeded aggregate rating
alter table public.reviews disable trigger reviews_refresh;
insert into public.reviews (provider_id, author_name, rating, body, created_at)
select id, v.author, 5, v.body, now() - interval '3 days' from public.providers p join (values
 ('kunle-woodworks','Bisi A.','Came to measure the same day I called. The wardrobe is solid and the finish is beautiful.'),
 ('stitch-by-funke','Yemi O.','Perfect fit first time.'),
 ('emeka-power','Chidi N.','Our gen packed up at 10pm. Emeka was there in 40 minutes and had it running by midnight.'),
 ('flowfix-plumbing','Halima S.','Came within the hour and fixed a leak two other plumbers could not find.'),
 ('ada-designs','Pastor T.','Needed a programme flyer by morning. Ada sent three options before 7am.'),
 ('brightwire','Kemi D.','Our inverter now runs the whole house. Very knowledgeable and tidy.')
) as v(slug,author,body) on v.slug = p.slug;
alter table public.reviews enable trigger reviews_refresh;
