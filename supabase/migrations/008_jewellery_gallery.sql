begin;

delete from public.store_media
where store_id = '00000000-0000-4000-8000-000000000001';

insert into public.store_media (
  store_id, slot, title_en, title_mr, alt_en, alt_mr, caption_en, caption_mr,
  desktop_path, mobile_path, desktop_width, desktop_height, mobile_width, mobile_height, sort_order
) values
(
  '00000000-0000-4000-8000-000000000001',
  'hero',
  'Heritage gold mangalsutra & jhumkas',
  'पारंपरिक सुवर्ण मंगळसूत्र व झुमके',
  'Traditional gold mangalsutra with ornate pendant and jhumka earrings in dark brocade saree',
  'काळ्या जरतारी साडीवर नक्षीदार सुवर्ण मंगळसूत्र आणि झुमके',
  'Signature Maharashtrian craftsmanship from Nagare Saraf & Sons.',
  'नागरे सराफ अँड सन्सची पारंपरिक सुवर्ण कलाकुसर.',
  'brand-media/hero-mangalsutra-dark.webp',
  'brand-media/hero-mangalsutra-dark-mobile.webp',
  1440, 810, 800, 640, 1
),
(
  '00000000-0000-4000-8000-000000000001',
  'hero',
  'Bridal Paithani mangalsutra & bangles',
  'सुवर्ण मंगळसूत्र आणि नक्षीदार पाटल्या',
  'Ornate black-beaded gold mangalsutra, temple pendant, jhumkas and gold bangle on ivory silk',
  'रेशमी साडीवर नक्षीदार मंगळसूत्र, झुमके आणि सोन्याची पाटली',
  'Timeless bridal and festive gold designs.',
  'सण-समारंभ आणि वधू अलंकारांचे देखणे सुवर्ण कलेक्शन.',
  'brand-media/hero-mangalsutra-warm.webp',
  'brand-media/hero-mangalsutra-warm-mobile.webp',
  1440, 810, 800, 640, 2
),
(
  '00000000-0000-4000-8000-000000000001',
  'showcase',
  'Daily-wear mangalsutra tray',
  'रोजच्या वापरातील नाजूक मंगळसूत्रे',
  'Four delicate gold and black-bead mangalsutra necklaces arranged on a velvet tray',
  'मखमली ट्रेमध्ये मांडलेली चार नाजूक सोन्याची मंगळसूत्रे',
  'Delicate everyday mangalsutra designs.',
  'दैनिक वापरासाठी हलकी व मोहक मंगळसूत्र डिझाइन्स.',
  'brand-media/collection-tray.webp',
  'brand-media/collection-tray.webp',
  960, 640, 960, 640, 3
),
(
  '00000000-0000-4000-8000-000000000001',
  'showcase',
  'Festive ruby-emerald pendant set',
  'माणिक-पाचू जडित पेंडंट व कानातले',
  'Gold mangalsutra featuring a traditional paisley pendant accented with red and green stones and matching earrings',
  'लाल आणि हिरव्या खड्यांचे पारंपरिक पेंडंट व जुळणारे कानातले',
  'Intricate stonework paired with matching drops.',
  'नाजूक खड्यांची कलाकुसर व जुळणारे कानातले.',
  'brand-media/collection-pendant.webp',
  'brand-media/collection-pendant.webp',
  960, 640, 960, 640, 4
),
(
  '00000000-0000-4000-8000-000000000001',
  'showcase',
  'Layered bridal haar & long mangalsutra',
  'सुवर्ण हार व लांब मंगळसूत्र संच',
  'Layered traditional gold necklace paired with a long ornate mangalsutra and jhumkas',
  'पारंपरिक सुवर्ण नेकलेस, लांब मंगळसूत्र आणि झुमक्यांचा संच',
  'Classic wedding heirloom pairing.',
  'लग्नसराईसाठी पारंपरिक आणि राजेशाही अलंकार संच.',
  'brand-media/collection-bridal.webp',
  'brand-media/collection-bridal.webp',
  960, 640, 960, 640, 5
),
(
  '00000000-0000-4000-8000-000000000001',
  'showcase',
  'Three-strand gold necklace & ring',
  'तीन पदरी सोन्याचा हार व अंगठी',
  'Three-strand beaded gold necklace with sun-medallion pendant and statement square ring',
  'सूर्य-नक्षी पेंडंटसह तीन पदरी सोन्याचा हार आणि अंगठी',
  'Detailed gold beadwork and medallion craft.',
  'मण्यांची सुबक गुंफण आणि सूर्य-नक्षीचे पदक.',
  'brand-media/collection-haar.webp',
  'brand-media/collection-haar.webp',
  960, 640, 960, 640, 6
);

commit;
