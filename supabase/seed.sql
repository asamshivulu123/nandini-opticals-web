-- Initial configuration seed for Nandini Opticals
-- Strictly no fake products, no fake prices, no fake customer reviews, and no invented business details.

-- Default Eyewear Categories
INSERT INTO public.categories (name, name_te, slug, description, description_te, sort_order, is_active)
VALUES
  ('Men''s Frames', 'పురుషుల ఫ్రేమ్స్', 'mens-frames', 'Refined optical frames crafted for everyday comfort and confidence.', 'రోజువారీ సౌకర్యం మరియు ఆత్మవిశ్వాసం కోసం రూపొందించిన పురుషుల కళ్ళద్దాల ఫ్రేమ్స్.', 1, TRUE),
  ('Women''s Frames', 'మహిళల ఫ్రేమ్స్', 'womens-frames', 'Graceful silhouettes combining lightweight comfort with modern elegance.', 'తేలికపాటి సౌకర్యం మరియు ఆధునిక అందాన్ని కలిపే మహిళల ఫ్రేమ్స్.', 2, TRUE),
  ('Kids'' Frames', 'పిల్లల ఫ్రేమ్స్', 'kids-frames', 'Durable, flexible eyewear designed for active young eyes.', 'పిల్లల చురుకైన కళ్ళకు అనువైన మన్నికైన మరియు సౌకర్యవంతమైన ఫ్రేమ్స్.', 3, TRUE),
  ('Sunglasses', 'సన్ గ్లాసెస్', 'sunglasses', 'UV-protective eyewear tailored for bright outdoor clarity.', 'ఎండలో స్పష్టమైన చూపు మరియు UV రక్షణ కోసం సన్ గ్లాసెస్.', 4, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Default Lens Options (Admin configurable pricing & ranges)
INSERT INTO public.lens_options (name, name_te, slug, description, description_te, features, compatible_usages, additional_price, sort_order, is_active)
VALUES
  (
    'BlueCut Lens',
    'బ్లూకట్ లెన్స్',
    'bluecut-lens',
    'Filters harmful high-energy blue light from digital screens, laptops, and LED lighting while reducing glare and eye strain.',
    'డిజిటల్ స్క్రీన్లు మరియు LED లైట్ల నుండి వచ్చే హానికరమైన బ్లూ లైట్‌ను ఫిల్టర్ చేసి కళ్ళ ఒత్తిడిని తగ్గిస్తుంది.',
    '["Blue light filter", "Anti-glare finish", "Everyday screen comfort"]'::jsonb,
    ARRAY['distance_vision', 'zero_power'],
    0, 1, TRUE
  ),
  (
    'Photochromic BlueCut Lens',
    'ఫోటోక్రోమిక్ బ్లూకట్ లెన్స్',
    'photochromic-bluecut-lens',
    'Light-adaptive lenses that stay clear indoors with blue-light protection and automatically darken into sun protection outdoors.',
    'ఇంట్లో స్పష్టంగా ఉండి బ్లూ లైట్ రక్షణ ఇస్తూ, ఎండలోకి వెళ్ళినప్పుడు స్వయంచాలకంగా సన్ ప్రొటెక్షన్‌గా మారతాయి.',
    '["Auto sunlight darkening", "Blue light filter", "100% UV protection"]'::jsonb,
    ARRAY['distance_vision', 'zero_power'],
    0, 2, TRUE
  ),
  (
    'Photochromic BlueCut Gold Coated Lens',
    'ఫోటోక్రోమిక్ బ్లూకట్ గోల్డ్ కోటెడ్ లెన్స్',
    'photochromic-bluecut-gold-coated-lens',
    'Premium photochromic blue-cut lenses with a specialized gold anti-reflective coating for sharper contrast, scratch resistance, and easy cleaning.',
    'మెరుగైన స్పష్టత, గీతల నిరోధకత మరియు గోల్డ్ యాంటీ-రిఫ్లెక్టివ్ కోటింగ్‌తో కూడిన ప్రీమియం ఫోటోక్రోమిక్ బ్లూకట్ లెన్స్.',
    '["Gold anti-reflective coat", "Indoor-to-outdoor tint", "Blue light & UV shield"]'::jsonb,
    ARRAY['distance_vision', 'zero_power'],
    0, 3, TRUE
  ),
  (
    'Night Drive Optimax Photochromic BlueCut',
    'నైట్ డ్రైవ్ ఆప్టిమాక్స్ ఫోటోక్రోమిక్ బ్లూకట్',
    'night-drive-optimax-photochromic-bluecut',
    'Engineered to reduce harsh oncoming headlight glare during night driving while blocking digital blue light and tinting automatically in daylight.',
    'రాత్రి డ్రైవింగ్‌లో ఎదురుగా వచ్చే హెడ్‌లైట్ కాంతిని తగ్గించి, పగటిపూట ఎండలో ఆటోమేటిక్‌గా టింట్ అయ్యే బ్లూకట్ లెన్స్.',
    '["Night headlight glare cut", "Photochromic sunlight tint", "Blue-cut clarity"]'::jsonb,
    ARRAY['distance_vision', 'zero_power'],
    0, 4, TRUE
  ),
  (
    'BlueCut Progressive',
    'బ్లూకట్ ప్రోగ్రెసివ్',
    'bluecut-progressive',
    'Seamless multifocal lenses for distance, intermediate, and reading vision with zero visible lines and built-in digital blue-light protection.',
    'దూరం, మధ్యమ మరియు దగ్గరి చూపు కోసం లైన్ లేని మల్టీఫోకల్ మరియు బ్లూ-లైట్ రక్షణతో కూడిన ప్రోగ్రెసివ్ లెన్స్.',
    '["Distance, intermediate & near", "No visible line", "Blue light protection"]'::jsonb,
    ARRAY['progressive_lenses'],
    2500, 5, TRUE
  ),
  (
    'Photochromic BlueCut Digital Progressive',
    'ఫోటోక్రోమిక్ బ్లూకట్ డిజిటల్ ప్రోగ్రెసివ్',
    'photochromic-bluecut-digital-progressive',
    'HD digital progressive lenses offering wide, smooth transitions across all viewing zones with blue-light filtering and automatic outdoor darkening.',
    'అన్ని దూరాలలో స్పష్టమైన చూపు, బ్లూ-లైట్ ఫిల్టర్ మరియు ఎండలో ఆటోమేటిక్ టింట్ ఇచ్చే HD డిజిటల్ ప్రోగ్రెసివ్ లెన్స్.',
    '["HD digital progressive optics", "Auto sunlight darkening", "Blue light & UV shield"]'::jsonb,
    ARRAY['progressive_lenses'],
    2500, 6, TRUE
  )
ON CONFLICT (slug) DO NOTHING;

-- Default Lens Coatings (Admin configurable pricing)
INSERT INTO public.lens_coatings (name, name_te, slug, description, description_te, additional_price, sort_order, is_active)
VALUES
  ('Anti-Reflective Coating', 'యాంటీ-రిఫ్లెక్టివ్ కోటింగ్', 'anti-reflective-coating', 'Cuts distracting reflections and improves lens transparency.', 'ప్రతిబింబాలను తగ్గించి స్పష్టమైన చూపును అందిస్తుంది.', 0, 1, TRUE),
  ('Scratch-Resistant Coating', 'స్క్రాచ్-రెసిస్టెంట్ కోటింగ్', 'scratch-resistant-coating', 'Protective hard coat to help guard against everyday surface scratches.', 'రోజువారీ గీతల నుండి లెన్స్‌ను రక్షించే హార్డ్ కోటింగ్.', 0, 2, TRUE),
  ('UV Protection', 'UV రక్షణ కోటింగ్', 'uv-protection', 'Helps shield eyes from harmful ultraviolet rays.', 'హానికరమైన అతినీలలోహిత కిరణాల నుండి కళ్ళను రక్షిస్తుంది.', 0, 3, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Default Eye Test Appointment Slots (Configurable by Admin)
INSERT INTO public.appointment_slots (slot_label, start_time, end_time, max_bookings, sort_order, is_active)
VALUES
  ('10:00 AM - 11:00 AM', '10:00', '11:00', 2, 1, TRUE),
  ('11:00 AM - 12:00 PM', '11:00', '12:00', 2, 2, TRUE),
  ('12:00 PM - 01:00 PM', '12:00', '13:00', 2, 3, TRUE),
  ('02:30 PM - 03:30 PM', '14:30', '15:30', 2, 4, TRUE),
  ('03:30 PM - 04:30 PM', '15:30', '16:30', 2, 5, TRUE),
  ('04:30 PM - 05:30 PM', '16:30', '17:30', 2, 6, TRUE),
  ('05:30 PM - 06:30 PM', '17:30', '18:30', 2, 7, TRUE),
  ('06:30 PM - 07:30 PM', '18:30', '19:30', 2, 8, TRUE)
ON CONFLICT DO NOTHING;

-- Default Site Settings (Configurable placeholders where store-specific details are not yet set)
INSERT INTO public.site_settings (key, value)
VALUES
  (
    'business',
    '{
      "storeName": "Nandini Opticals",
      "tagline": "Since 2001",
      "positioning": "25+ Years of Excellence in Eye Care",
      "city": "Sircilla",
      "state": "Telangana",
      "country": "India",
      "whatsappNumber": "+91 8142772048",
      "whatsappDigits": "918142772048",
      "phoneNumber": "+91 8142772048",
      "email": "Configure store email in Admin Settings",
      "address": "Sircilla, Telangana, India (Configure full street address in Admin Settings)",
      "timings": "Configure store timings in Admin Settings",
      "instagramUrl": "",
      "googleMapsUrl": "",
      "googleMapsEmbedUrl": "",
      "footerDescription": "Serving Sircilla with precision eyewear, personalized lenses, and attentive eye care since 2001."
    }'::jsonb
  ),
  (
    'announcement',
    '{
      "enabled": true,
      "text": "Since 2001 | 25+ Years of Trusted Eye Care in Sircilla",
      "textTe": "2001 నుండి | సిరిసిల్లలో 25+ సంవత్సరాల నమ్మకమైన కంటి సంరక్షణ"
    }'::jsonb
  ),
  (
    'festival_banner',
    '{
      "enabled": false,
      "title": "",
      "titleTe": "",
      "description": "",
      "descriptionTe": "",
      "ctaLabel": "Explore Frames",
      "ctaLink": "/products"
    }'::jsonb
  ),
  (
    'explore_reels',
    '{
      "items": []
    }'::jsonb
  ),
  (
    'policies',
    '{
      "privacyPolicy": "Nandini Opticals respects your privacy. Customer contact details and prescription files are stored securely and used solely to process your orders, verify payments via Razorpay, and provide optical & in-store service.",
      "termsConditions": "All orders placed on this website are confirmed upon successful online payment via Razorpay and fulfilled by Nandini Opticals, Sircilla. Stock availability, lens specifications, and delivery details are recorded immediately in your account and our store dashboard."
    }'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

-- Default Homepage Sections
INSERT INTO public.homepage_sections (section_key, title, title_te, subtitle, subtitle_te, content, is_enabled, sort_order)
VALUES
  (
    'hero',
    '25 Years of Trusted Eye Care',
    '25 సంవత్సరాల నమ్మకమైన కంటి సంరక్షణ',
    'Discover premium frames, personalized lenses and trusted eye care at Nandini Opticals, Sircilla.',
    'సిరిసిల్లలోని నందిని ఆప్టికల్స్‌లో నాణ్యమైన ఫ్రేమ్స్, వ్యక్తిగత లెన్సులు మరియు నమ్మకమైన కంటి సంరక్షణను పొందండి.',
    '{
      "badge": "Since 2001",
      "primaryCta": "Explore Frames",
      "secondaryCta": "Book Eye Test",
      "heroImageUrl": ""
    }'::jsonb,
    TRUE,
    1
  ),
  (
    'about',
    'Serving Sircilla Since 2001',
    '2001 నుండి సిరిసిల్లకు సేవలు',
    '25+ Years of Excellence in Personalized Eye Care',
    'వ్యక్తిగత కంటి సంరక్షణలో 25+ సంవత్సరాల అనుభవం',
    '{
      "story": "Established in 2001 in Sircilla, Telangana, Nandini Opticals has dedicated over 25 years to helping individuals and families see clearly and comfortably. We combine attentive personal guidance, curated eyewear collections, and careful prescription fitting so every customer receives frames and lenses suited to their daily life.",
      "storyTe": "2001లో తెలంగాణలోని సిరిసిల్లలో స్థాపించబడిన నందిని ఆప్టికల్స్, 25 సంవత్సరాలకు పైగా కుటుంబాలకు స్పష్టమైన మరియు సౌకర్యవంతమైన చూపును అందించడానికి అంకితమై ఉంది.",
      "mission": "To deliver accurate lens fitting, durable eyewear, and honest optical guidance for every generation in Sircilla.",
      "commitment": "Every frame and prescription is crafted with care, instant stock verification, and dedicated support from our Sircilla store.",
      "storeImageUrl": "",
      "teamImageUrl": "",
      "timeline": [
        {"year": "2001", "title": "Founded in Sircilla", "description": "Nandini Opticals opened its doors to serve local families with dependable optical care."},
        {"year": "2010s", "title": "Expanding Eyewear & Lens Options", "description": "Introduced modern lightweight frames, progressive lenses, and protective coatings."},
        {"year": "Today", "title": "25+ Years & Digital Ordering", "description": "Continuing our in-store precision with seamless online frame browsing, custom lens fitting, and secure Razorpay checkout."}
      ]
    }'::jsonb,
    TRUE,
    2
  )
ON CONFLICT (section_key) DO NOTHING;
