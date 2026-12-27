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

-- Default Lens Options (Prices set to 0 as configurable placeholders for Admin)
INSERT INTO public.lens_options (name, name_te, slug, description, description_te, features, compatible_usages, additional_price, sort_order, is_active)
VALUES
  (
    'Standard Single Vision',
    'స్టాండర్డ్ సింగిల్ విజన్',
    'standard-single-vision',
    'Clear everyday optical lenses for distance or reading power.',
    'దూరం లేదా చదువు కోసం స్పష్టమైన రోజువారీ ఆప్టికల్ లెన్స్.',
    '["Optical clarity", "Lightweight CR-39 material", "Custom prescription support"]'::jsonb,
    ARRAY['distance_vision', 'reading_glasses', 'zero_power', 'store_eye_test'],
    0, 1, TRUE
  ),
  (
    'Blue Light Filtering',
    'బ్లూ లైట్ ఫిల్టరింగ్',
    'blue-light-filtering',
    'Reduces digital screen glare and filters high-energy blue light.',
    'డిజిటల్ స్క్రీన్ ఒత్తిడిని తగ్గించి బ్లూ లైట్ నుండి రక్షణ ఇస్తుంది.',
    '["Digital screen protection", "Anti-glare finish", "Available with or without power"]'::jsonb,
    ARRAY['distance_vision', 'computer_glasses', 'blue_light_filter', 'zero_power', 'store_eye_test'],
    0, 2, TRUE
  ),
  (
    'Progressive',
    'ప్రోగ్రెసివ్ లెన్స్',
    'progressive',
    'Smooth multi-distance transition without visible bifocal lines.',
    'దూరం, మధ్యమ మరియు దగ్గరి చూపు కోసం లైన్ లేని మల్టీఫోకల్ లెన్స్.',
    '["Distance, intermediate & near zones", "No visible line", "Natural visual transition"]'::jsonb,
    ARRAY['progressive_lenses', 'store_eye_test'],
    0, 3, TRUE
  ),
  (
    'Photochromic',
    'ఫోటోక్రోమిక్ లెన్స్',
    'photochromic',
    'Adapts automatically from clear indoors to tinted outdoors in sunlight.',
    'ఇంట్లో స్పష్టంగా ఉండి, ఎండలోకి వెళ్ళినప్పుడు స్వయంచాలకంగా సన్ గ్లాస్‌లా మారతాయి.',
    '["Indoor-to-outdoor tint", "100% UV protection", "All-day convenience"]'::jsonb,
    ARRAY['distance_vision', 'reading_glasses', 'progressive_lenses', 'zero_power', 'store_eye_test'],
    0, 4, TRUE
  ),
  (
    'Anti-Reflective',
    'యాంటీ-రిఫ్లెక్టివ్ లెన్స్',
    'anti-reflective',
    'Minimizes reflections during night driving and bright indoor lighting.',
    'రాత్రి డ్రైవింగ్ మరియు ప్రకాశవంతమైన లైట్లలో ప్రతిబింబాలను తగ్గిస్తుంది.',
    '["Reduced night glare", "Crisp contrast", "Easy-to-clean surface"]'::jsonb,
    ARRAY['distance_vision', 'reading_glasses', 'computer_glasses', 'progressive_lenses', 'store_eye_test'],
    0, 5, TRUE
  ),
  (
    'Thin and Lightweight',
    'థిన్ మరియు లైట్‌వెయిట్ లెన్స్',
    'thin-and-lightweight',
    'High-index lenses designed for higher prescriptions with sleek edges.',
    'ఎక్కువ పవర్ ఉన్నవారికి సన్నని అంచులతో తేలికపాటి హై-ఇండెక్స్ లెన్స్.',
    '["High-index slim profile", "Comfortable all-day wear", "Ideal for higher powers"]'::jsonb,
    ARRAY['distance_vision', 'reading_glasses', 'progressive_lenses', 'store_eye_test'],
    0, 6, TRUE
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
      "tagline": "Since 2000",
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
      "footerDescription": "Serving Sircilla with precision eyewear, personalized lenses, and attentive eye care since 2000."
    }'::jsonb
  ),
  (
    'announcement',
    '{
      "enabled": true,
      "text": "Since 2000 | 25+ Years of Trusted Eye Care in Sircilla",
      "textTe": "2000 నుండి | సిరిసిల్లలో 25+ సంవత్సరాల నమ్మకమైన కంటి సంరక్షణ"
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
      "privacyPolicy": "Nandini Opticals respects your privacy. Customer contact details and prescription files are stored securely and used solely to prepare and verify your optical order via WhatsApp and in-store service.",
      "termsConditions": "All orders submitted through this website are enquiries confirmed manually by Nandini Opticals over WhatsApp (+91 8142772048). Prices, lens compatibility, and stock availability are verified by our store team prior to confirmation."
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
      "badge": "Since 2000",
      "primaryCta": "Explore Frames",
      "secondaryCta": "Book Eye Test",
      "heroImageUrl": ""
    }'::jsonb,
    TRUE,
    1
  ),
  (
    'about',
    'Serving Sircilla Since 2000',
    '2000 నుండి సిరిసిల్లకు సేవలు',
    '25+ Years of Excellence in Personalized Eye Care',
    'వ్యక్తిగత కంటి సంరక్షణలో 25+ సంవత్సరాల అనుభవం',
    '{
      "story": "Established in 2000 in Sircilla, Telangana, Nandini Opticals has dedicated over 25 years to helping individuals and families see clearly and comfortably. We combine attentive personal guidance, curated eyewear collections, and careful prescription fitting so every customer receives frames and lenses suited to their daily life.",
      "storyTe": "2000లో తెలంగాణలోని సిరిసిల్లలో స్థాపించబడిన నందిని ఆప్టికల్స్, 25 సంవత్సరాలకు పైగా కుటుంబాలకు స్పష్టమైన మరియు సౌకర్యవంతమైన చూపును అందించడానికి అంకితమై ఉంది.",
      "mission": "To deliver accurate lens fitting, durable eyewear, and honest optical guidance for every generation in Sircilla.",
      "commitment": "Every frame and prescription is reviewed personally by our store team before confirmation on WhatsApp.",
      "storeImageUrl": "",
      "teamImageUrl": "",
      "timeline": [
        {"year": "2000", "title": "Founded in Sircilla", "description": "Nandini Opticals opened its doors to serve local families with dependable optical care."},
        {"year": "2010s", "title": "Expanding Eyewear & Lens Options", "description": "Introduced modern lightweight frames, progressive lenses, and protective coatings."},
        {"year": "Today", "title": "25+ Years & Digital Ordering", "description": "Continuing our in-store precision with seamless online frame browsing and direct WhatsApp ordering."}
      ]
    }'::jsonb,
    TRUE,
    2
  )
ON CONFLICT (section_key) DO NOTHING;
