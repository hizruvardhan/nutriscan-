function makeDish(id, name, portion, prompt, calories, protein, carbs, fat, fiber, sugar, sodium, items) {
  return {
    id,
    name,
    portion,
    prompt,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    sodium,
    items: items || [
      { food_name: name, portion, calories, protein, carbs, fat, fiber, sugar, sodium }
    ]
  };
}

const DISHES = [
  makeDish(
    1, 'Avocado Toast', '2 slices (220 g)',
    'a photo of sliced avocado spread on toasted bread, avocado toast',
    380, 10, 36, 22, 10, 4, 420,
    [
      { food_name: 'Whole Grain Toast', portion: '2 slices', calories: 160, protein: 8, carbs: 28, fat: 2, fiber: 4, sugar: 3, sodium: 320 },
      { food_name: 'Mashed Avocado', portion: '1 medium (130 g)', calories: 208, protein: 2, carbs: 8, fat: 19, fiber: 6, sugar: 1, sodium: 9 },
      { food_name: 'Seasoning & Olive Oil Drizzle', portion: '1 tsp', calories: 12, protein: 0, carbs: 0, fat: 1, fiber: 0, sugar: 0, sodium: 91 }
    ]
  ),
  makeDish(
    2, 'Chicken Breast with 100g Rice', '250 g (150g chicken + 100g rice)',
    'a photo of grilled or boiled chicken breast served with plain white rice',
    378, 49, 28, 6, 0.4, 0.1, 115,
    [
      { food_name: 'Grilled Chicken Breast', portion: '150 g cooked', calories: 248, protein: 46.5, carbs: 0, fat: 5.4, fiber: 0, sugar: 0, sodium: 111 },
      { food_name: 'Steamed White Rice', portion: '100 g cooked', calories: 130, protein: 2.5, carbs: 28, fat: 0.6, fiber: 0.4, sugar: 0.1, sodium: 4 }
    ]
  ),
  makeDish(
    3, 'Fried Rice', '1 plate (280 g)',
    'a photo of fried rice with vegetables, egg, or soy sauce in a bowl or plate',
    450, 12, 64, 16, 4, 3, 880,
    [
      { food_name: 'Stir-Fried Rice & Vegetables', portion: '240 g', calories: 380, protein: 7, carbs: 63, fat: 11, fiber: 4, sugar: 2.8, sodium: 810 },
      { food_name: 'Scrambled Egg', portion: '1 large', calories: 70, protein: 5, carbs: 1, fat: 5, fiber: 0, sugar: 0.2, sodium: 70 }
    ]
  ),
  makeDish(
    4, 'Soya Chunks', '1 bowl (150 g cooked)',
    'a photo of soya chunks, soy nuggets, nutri soya curry or boiled soya chunks',
    210, 26, 17, 4, 7, 2, 340,
    [
      { food_name: 'Boiled/Spiced Soya Chunks', portion: '50 g dry (~150 g cooked)', calories: 172, protein: 26, carbs: 16.5, fat: 0.3, fiber: 6.5, sugar: 2, sodium: 20 },
      { food_name: 'Cooking Oil & Mild Spices', portion: '1 tsp oil', calories: 38, protein: 0, carbs: 0.5, fat: 3.7, fiber: 0.5, sugar: 0, sodium: 320 }
    ]
  ),

  makeDish(5, 'Plain Grilled Chicken Breast', '150 g cooked', 'a photo of a plain grilled or pan-seared chicken breast', 248, 46.5, 0, 5.4, 0, 0, 111),
  makeDish(6, 'Boiled Eggs (2)', '2 large (100 g)', 'a photo of hard boiled eggs sliced or whole on a plate', 155, 13, 1.1, 11, 0, 1.1, 124),
  makeDish(7, 'Scrambled Eggs', '3 large (150 g)', 'a photo of fluffy scrambled eggs on a plate', 250, 18, 2, 18, 0, 1.5, 290),
  makeDish(8, 'Omelette', '2-egg veggie omelette (160 g)', 'a photo of a cooked egg omelette with vegetables', 220, 15, 4, 16, 1, 2, 320),
  makeDish(9, 'Egg Whites (4)', '4 large whites (132 g)', 'a photo of cooked white egg whites without yolk', 68, 14.4, 1, 0.2, 0, 0.9, 220),
  makeDish(10, 'Grilled Salmon', '150 g fillet', 'a photo of a grilled or baked pink salmon fillet', 312, 31, 0, 20, 0, 0, 90),
  makeDish(11, 'Steak (Sirloin)', '170 g cooked', 'a photo of a sliced grilled beef steak', 340, 44, 0, 17, 0, 0, 100),
  makeDish(12, 'Tuna Salad', '1 bowl (180 g)', 'a photo of tuna fish salad with mayonnaise and greens', 280, 28, 4, 16, 1.5, 1.5, 480),
  makeDish(13, 'Grilled Fish with Veggies', '220 g', 'a photo of white grilled fish fillet with steamed vegetables', 290, 36, 10, 11, 3.5, 4, 210),
  makeDish(14, 'Chicken Salad Bowl', '1 large bowl (300 g)', 'a photo of a grilled chicken salad with lettuce, tomato, and cucumber', 340, 38, 14, 14, 4.5, 5, 420),
  makeDish(15, 'Turkey Wrap', '1 wrap (210 g)', 'a photo of a sliced turkey tortilla wrap with lettuce', 360, 27, 34, 12, 4, 3, 760),
  makeDish(16, 'Whey Protein Shake', '1 glass (350 ml)', 'a photo of a protein shake smoothie in a shaker bottle or glass', 160, 25, 6, 3, 1, 3, 140),
  makeDish(17, 'Greek Yogurt Bowl', '200 g', 'a photo of thick white Greek yogurt in a bowl with berries or granola', 220, 20, 18, 7, 2.5, 12, 85),
  makeDish(18, 'Cottage Cheese (Paneer Cubes)', '100 g', 'a photo of fresh white paneer cottage cheese cubes', 265, 18, 3.5, 20, 0, 1, 22),
  makeDish(19, 'Tofu Stir Fry', '1 bowl (220 g)', 'a photo of cubed tofu stir fried with broccoli and peppers', 270, 20, 16, 14, 4.5, 5, 540),
  makeDish(20, 'Grilled Prawns / Shrimp', '150 g', 'a photo of cooked grilled shrimp or prawns', 148, 31, 1.5, 2, 0, 0, 420),
  makeDish(21, 'Chicken Breast with Broccoli', '250 g', 'a photo of chicken breast served with steamed green broccoli', 290, 49, 8, 6, 3.5, 2, 145),
  makeDish(22, 'Chicken Breast with Sweet Potato', '300 g', 'a photo of grilled chicken breast with roasted sweet potato', 390, 49, 32, 6.5, 4.5, 7, 155),
  makeDish(23, 'Egg Bhurji', '1 bowl (150 g)', 'a photo of Indian spiced scrambled eggs egg bhurji', 240, 16, 6, 17, 1.5, 3, 390),
  makeDish(24, 'Boiled Chickpeas (Chana)', '1 bowl (160 g)', 'a photo of boiled chickpeas or spiced chana salad', 264, 14, 44, 4, 12, 8, 120),

  makeDish(25, 'Dal Tadka', '1 bowl (220 g)', 'a photo of yellow Indian lentil dal tadka in a bowl', 240, 12, 32, 7, 8, 3, 460),
  makeDish(26, 'Dal Makhani', '1 bowl (220 g)', 'a photo of creamy dark brown dal makhani in a bowl', 330, 12, 34, 16, 9, 4, 590),
  makeDish(27, 'Rajma Chawal', '1 plate (320 g)', 'a photo of red kidney bean curry rajma served with white rice', 430, 15, 68, 9, 11, 4, 540),
  makeDish(28, 'Chole (Chickpea Curry)', '1 bowl (220 g)', 'a photo of Indian chickpea curry chole masala', 295, 11, 42, 9, 10, 6, 580),
  makeDish(29, 'Paneer Butter Masala', '1 bowl (220 g)', 'a photo of orange creamy paneer butter masala curry', 390, 15, 16, 29, 2.5, 7, 680),
  makeDish(30, 'Palak Paneer', '1 bowl (220 g)', 'a photo of green spinach curry with paneer cubes palak paneer', 310, 16, 12, 22, 4, 3, 560),
  makeDish(31, 'Kadai Paneer', '1 bowl (220 g)', 'a photo of paneer curry cooked with bell peppers kadai paneer', 340, 15, 14, 25, 3, 5, 610),
  makeDish(32, 'Butter Chicken', '1 bowl (220 g)', 'a photo of creamy orange butter chicken curry', 385, 28, 14, 24, 2, 6, 650),
  makeDish(33, 'Chicken Curry', '1 bowl (220 g)', 'a photo of homestyle Indian chicken curry with gravy', 295, 27, 10, 16, 2, 3, 590),
  makeDish(34, 'Chicken Biryani', '1 plate (320 g)', 'a photo of Indian chicken biryani spiced rice with chicken pieces', 520, 26, 62, 18, 3, 4, 820),
  makeDish(35, 'Veg Biryani', '1 plate (300 g)', 'a photo of vegetable biryani spiced rice', 410, 10, 66, 12, 5, 4, 680),
  makeDish(36, 'Tandoori Chicken', '2 pieces (200 g)', 'a photo of red roasted tandoori chicken pieces', 310, 42, 5, 13, 1, 2, 620),
  makeDish(37, 'Chicken Tikka', '6 pieces (180 g)', 'a photo of grilled boneless chicken tikka skewers or pieces', 290, 38, 6, 12, 1, 2, 560),
  makeDish(38, 'Roti / Chapati (2)', '2 whole wheat rotis (80 g)', 'a photo of flat round Indian whole wheat roti chapati', 210, 7, 38, 3, 5, 1, 180),
  makeDish(39, 'Butter Naan', '1 large naan (100 g)', 'a photo of baked Indian flatbread naan with butter', 310, 9, 48, 9, 2, 3, 460),
  makeDish(40, 'Aloo Paratha', '1 stuffed paratha (140 g)', 'a photo of golden pan-fried Indian stuffed aloo paratha flatbread', 320, 7, 46, 12, 4.5, 2, 490),
  makeDish(41, 'Plain Paratha', '1 paratha (90 g)', 'a photo of flaky pan-fried Indian wheat paratha', 260, 6, 34, 11, 3.5, 1, 280),
  makeDish(42, 'Masala Dosa', '1 large dosa (180 g)', 'a photo of a crispy rolled South Indian masala dosa crepe', 310, 7, 48, 10, 4, 2, 540),
  makeDish(43, 'Idli Sambar (3)', '3 idlis + sambar (250 g)', 'a photo of white steamed round South Indian idli rice cakes with sambar', 260, 9, 48, 3, 5, 3, 520),
  makeDish(44, 'Poha', '1 plate (180 g)', 'a photo of yellow flattened rice poha with peanuts and herbs', 270, 6, 44, 8, 3, 2, 390),
  makeDish(45, 'Upma', '1 bowl (180 g)', 'a photo of South Indian semolina upma breakfast dish', 260, 6, 40, 8, 3, 2, 420),
  makeDish(46, 'Khichdi', '1 bowl (250 g)', 'a photo of yellow Indian rice and lentil khichdi porridge', 280, 10, 46, 6, 5, 1, 340),
  makeDish(47, 'Pulao', '1 plate (250 g)', 'a photo of vegetable rice pulao with peas and carrots', 340, 7, 56, 9, 3.5, 2, 480),
  makeDish(48, 'Samosa (2)', '2 pieces (140 g)', 'a photo of crispy triangular fried Indian samosas', 410, 8, 48, 21, 5, 3, 620),

  makeDish(49, 'Oatmeal Bowl', '1 bowl (260 g)', 'a photo of warm cooked oatmeal porridge in a bowl', 260, 9, 45, 5, 7, 8, 85),
  makeDish(50, 'Overnight Oats', '1 jar (260 g)', 'a photo of overnight oats in a glass jar with berries or chia', 310, 12, 46, 8, 8, 12, 95),
  makeDish(51, 'Pancakes (2)', '2 pancakes with syrup (180 g)', 'a photo of a stack of fluffy golden pancakes with syrup', 390, 9, 64, 11, 2, 22, 480),
  makeDish(52, 'Waffle', '1 waffle (140 g)', 'a photo of a Belgian waffle with syrup or berries', 350, 8, 52, 12, 2, 16, 440),
  makeDish(53, 'French Toast', '2 slices (180 g)', 'a photo of golden French toast slices with syrup', 380, 12, 50, 15, 2.5, 18, 420),
  makeDish(54, 'Peanut Butter Toast', '2 slices (130 g)', 'a photo of toast spread with creamy peanut butter', 360, 14, 34, 19, 5, 6, 380),
  makeDish(55, 'Breakfast Burrito', '1 burrito (250 g)', 'a photo of a wrapped breakfast burrito with eggs and cheese', 470, 22, 46, 22, 5, 3, 920),
  makeDish(56, 'Cereal with Milk', '1 bowl (260 g)', 'a photo of breakfast cereal with white milk in a bowl', 280, 9, 48, 6, 4, 16, 290),
  makeDish(57, 'Chia Pudding', '1 glass (200 g)', 'a photo of chia seed pudding in a jar or glass', 240, 8, 22, 13, 10, 8, 70),
  makeDish(58, 'Smoothie Bowl', '1 bowl (300 g)', 'a photo of a colorful acai or berry smoothie bowl topped with fruit', 340, 9, 58, 8, 9, 28, 65),
  makeDish(59, 'Bagel with Cream Cheese', '1 bagel (140 g)', 'a photo of a sliced round bagel spread with cream cheese', 370, 12, 54, 12, 2.5, 6, 540),
  makeDish(60, 'Croissant', '1 croissant (70 g)', 'a photo of a flaky golden crescent butter croissant', 280, 6, 32, 14, 1.5, 6, 290),
  makeDish(61, 'Besan Chilla (2)', '2 gram flour pancakes (140 g)', 'a photo of golden Indian chickpea flour besan chilla pancakes', 260, 13, 30, 9, 6, 3, 380),
  makeDish(62, 'Moong Dal Chilla (2)', '2 lentil crepes (140 g)', 'a photo of green or yellow moong dal chilla lentil pancakes', 250, 14, 32, 7, 7, 2, 340),

  makeDish(63, 'Steamed White Rice', '1 bowl (180 g)', 'a photo of a bowl of plain cooked white steamed rice', 234, 4.5, 50, 0.5, 0.7, 0.2, 5),
  makeDish(64, 'Brown Rice', '1 bowl (180 g)', 'a photo of a bowl of cooked brown rice grains', 216, 5, 45, 1.8, 3.5, 0.7, 10),
  makeDish(65, 'Spaghetti Pasta', '1 plate (260 g)', 'a photo of spaghetti pasta with red tomato sauce', 410, 14, 68, 9, 4.5, 8, 520),
  makeDish(66, 'Alfredo Pasta', '1 plate (280 g)', 'a photo of creamy white Alfredo pasta fettuccine', 560, 20, 56, 28, 3, 4, 780),
  makeDish(67, 'Pizza (2 slices)', '2 slices (220 g)', 'a photo of cheesy pizza slices with tomato sauce', 560, 22, 66, 22, 4, 7, 1180),
  makeDish(68, 'Beef Burger', '1 burger (220 g)', 'a photo of a cheeseburger or beef burger in a bun', 520, 28, 42, 26, 2.5, 8, 940),
  makeDish(69, 'Chicken Burger', '1 burger (210 g)', 'a photo of a crispy or grilled chicken burger in a bun', 460, 26, 44, 20, 2.5, 7, 860),
  makeDish(70, 'Club Sandwich', '1 sandwich (220 g)', 'a photo of a layered toasted club sandwich cut in triangles', 440, 24, 40, 20, 3.5, 5, 880),
  makeDish(71, 'French Fries', '1 medium serving (120 g)', 'a photo of golden crispy fried potato french fries', 365, 4, 48, 17, 4, 0.5, 320),
  makeDish(72, 'Burrito Bowl', '1 bowl (380 g)', 'a photo of a Mexican burrito bowl with rice, beans, corn, and salsa', 540, 28, 62, 18, 11, 5, 920),
  makeDish(73, 'Tacos (2)', '2 tacos (180 g)', 'a photo of two stuffed Mexican tacos with meat and salsa', 380, 20, 36, 17, 5, 3, 640),
  makeDish(74, 'Sushi Rolls (8 pcs)', '8 pieces (220 g)', 'a photo of sliced Japanese sushi rolls on a plate', 350, 14, 54, 8, 3, 7, 680),
  makeDish(75, 'Ramen Noodle Soup', '1 bowl (420 g)', 'a photo of Japanese ramen noodle soup with egg and broth', 490, 21, 62, 17, 3.5, 5, 1380),
  makeDish(76, 'Stir-Fry Noodles (Chow Mein)', '1 plate (260 g)', 'a photo of stir fried chow mein noodles with vegetables', 420, 12, 58, 15, 4.5, 5, 890),
  makeDish(77, 'Shawarma Wrap', '1 wrap (250 g)', 'a photo of a wrapped chicken shawarma or gyro pita wrap', 480, 29, 44, 21, 3.5, 4, 920),
  makeDish(78, 'Falafel Plate', '4 falafels + hummus (220 g)', 'a photo of crispy brown falafel balls with hummus and pita', 430, 15, 46, 21, 9, 4, 620),
  makeDish(79, 'Quinoa Salad Bowl', '1 bowl (250 g)', 'a photo of a quinoa grain salad bowl with vegetables', 330, 12, 42, 12, 6, 4, 310),
  makeDish(80, 'Caesar Salad', '1 bowl (220 g)', 'a photo of romaine lettuce Caesar salad with croutons and parmesan', 310, 12, 16, 22, 3, 2.5, 640),

  makeDish(81, 'Banana', '1 medium (118 g)', 'a photo of a yellow peeled or unpeeled banana', 105, 1.3, 27, 0.4, 3.1, 14, 1),
  makeDish(82, 'Apple', '1 medium (182 g)', 'a photo of a red or green fresh apple fruit', 95, 0.5, 25, 0.3, 4.4, 19, 2),
  makeDish(83, 'Mixed Fruit Bowl', '1 bowl (200 g)', 'a photo of a colorful bowl of chopped fresh mixed fruits', 125, 1.5, 31, 0.5, 4.5, 22, 5),
  makeDish(84, 'Almonds (Handful)', '30 g', 'a photo of a small handful or bowl of raw or roasted almonds', 174, 6.4, 6.5, 15, 3.8, 1.3, 1),
  makeDish(85, 'Peanut Butter (2 tbsp)', '32 g', 'a photo of a spoonful or jar of creamy peanut butter', 188, 8, 6.3, 16, 1.9, 3.4, 147),
  makeDish(86, 'Protein Bar', '1 bar (60 g)', 'a photo of a chewy chocolate protein energy bar', 220, 20, 22, 7, 5, 5, 190),
  makeDish(87, 'Hummus & Veggies', '1 plate (160 g)', 'a photo of creamy hummus dip with carrot and cucumber sticks', 210, 7, 22, 11, 6, 4, 340),
  makeDish(88, 'Roasted Makhana (Fox Nuts)', '30 g bowl', 'a photo of white popped roasted lotus seeds makhana in a bowl', 110, 3, 22, 1, 2.5, 0.5, 95),
  makeDish(89, 'Popcorn', '1 bowl (40 g)', 'a photo of a bowl of fluffy popped popcorn', 180, 3.5, 24, 8, 4.5, 0.3, 240),
  makeDish(90, 'Mashed Potatoes', '1 bowl (180 g)', 'a photo of creamy mashed potatoes in a bowl', 215, 4, 31, 8.5, 2.5, 2, 480),
  makeDish(91, 'Steamed Broccoli', '1 bowl (150 g)', 'a photo of green steamed broccoli florets in a bowl', 52, 4.2, 10.5, 0.6, 4.5, 2.5, 50),
  makeDish(92, 'Green Garden Salad', '1 bowl (180 g)', 'a photo of fresh green salad with lettuce, cucumber, and tomatoes', 90, 2.5, 10, 4.5, 3.5, 4, 140),
  makeDish(93, 'Tomato Soup', '1 bowl (250 ml)', 'a photo of smooth red tomato soup in a bowl', 140, 3, 20, 5, 3, 12, 620),
  makeDish(94, 'Sweet Corn Cup', '1 cup (140 g)', 'a photo of steamed yellow sweet corn kernels in a cup or bowl', 135, 4.5, 27, 2, 3.5, 6, 120),

  makeDish(95, 'Chocolate Cake Slice', '1 slice (100 g)', 'a photo of a slice of rich dark chocolate cake', 390, 5, 52, 19, 3, 34, 280),
  makeDish(96, 'Ice Cream Scoop', '2 scoops (130 g)', 'a photo of scoops of creamy ice cream in a cone or bowl', 270, 4.5, 32, 14, 1, 26, 95),
  makeDish(97, 'Donut', '1 glazed donut (70 g)', 'a photo of a round sweet glazed or frosted donut', 280, 4, 34, 15, 1, 16, 260),
  makeDish(98, 'Black Coffee', '1 cup (240 ml)', 'a photo of a cup of dark black coffee', 5, 0.3, 0, 0, 0, 0, 5),
  makeDish(99, 'Cappuccino / Latte', '1 cup (240 ml)', 'a photo of a latte or cappuccino coffee with milk foam art', 120, 6, 10, 6, 0, 9, 95),
  makeDish(100, 'Mango Lassi / Smoothie', '1 glass (300 ml)', 'a photo of a yellow mango smoothie or mango lassi in a glass', 240, 6, 44, 5, 2, 36, 75)
];

module.exports = { DISHES };
