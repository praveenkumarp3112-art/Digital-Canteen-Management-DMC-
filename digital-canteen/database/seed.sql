-- ============================================================================
-- Digital Canteen Management System — Sample Categories & Menu Data (INR / ₹)
-- ============================================================================
-- NOTE ON DEMO USERS & SAMPLE ORDERS:
--   To avoid committing guessed or insecure password hashes, demo accounts
--   (Admin, Kitchen Staff, Student) with real bcrypt hashes AND sample
--   historical orders are inserted by running:
--       cd server && npm run seed
--   This SQL file can be loaded right after schema.sql to seed the catalog.
-- ============================================================================

USE digital_canteen;

INSERT INTO categories (name, slug, sort_order, is_active) VALUES
  ('Breakfast & South Indian', 'breakfast-south-indian', 1, 1),
  ('Snacks & Quick Bites',     'snacks-quick-bites',     2, 1),
  ('Meals & Rice Bowls',       'meals-rice-bowls',       3, 1),
  ('Sandwiches & Rolls',       'sandwiches-rolls',       4, 1),
  ('Beverages',                'beverages',              5, 1),
  ('Desserts',                 'desserts',               6, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  sort_order = VALUES(sort_order),
  is_active = VALUES(is_active);

-- Breakfast & South Indian
INSERT INTO menu_items (category_id, name, description, price, stock_qty, low_stock_threshold, is_available, is_veg, prep_time_mins)
VALUES
  ((SELECT id FROM categories WHERE slug = 'breakfast-south-indian'), 'Masala Dosa', 'Crispy golden dosa stuffed with spiced potato bhaji, served with sambar and coconut chutney.', 55.00, 24, 6, 1, 1, 10),
  ((SELECT id FROM categories WHERE slug = 'breakfast-south-indian'), 'Idli Sambar (2 pcs)', 'Soft steamed rice cakes served hot with lentil sambar and fresh chutney.', 35.00, 30, 8, 1, 1, 5),
  ((SELECT id FROM categories WHERE slug = 'breakfast-south-indian'), 'Medu Vada (2 pcs)', 'Crunchy urad dal fritters paired with chutney and piping hot sambar.', 40.00, 4, 6, 1, 1, 6),
  ((SELECT id FROM categories WHERE slug = 'breakfast-south-indian'), 'Poha', 'Flattened rice tossed with mustard seeds, peanuts, curry leaves, and lemon.', 30.00, 18, 5, 1, 1, 5),

-- Snacks & Quick Bites
  ((SELECT id FROM categories WHERE slug = 'snacks-quick-bites'), 'Samosa (2 pcs)', 'Flaky pastry filled with spiced potatoes and green peas, served with tamarind chutney.', 25.00, 40, 10, 1, 1, 3),
  ((SELECT id FROM categories WHERE slug = 'snacks-quick-bites'), 'Veg Puff', 'Oven-baked puff pastry with savory mixed-vegetable masala filling.', 20.00, 3, 8, 1, 1, 2),
  ((SELECT id FROM categories WHERE slug = 'snacks-quick-bites'), 'Vada Pav', 'Mumbai-style spiced potato fritter inside a soft buttered pav with garlic chutney.', 22.00, 28, 8, 1, 1, 4),
  ((SELECT id FROM categories WHERE slug = 'snacks-quick-bites'), 'Masala Maggi', 'Classic campus favorite noodles cooked with veggies and aromatic spices.', 40.00, 22, 6, 1, 1, 8),

-- Meals & Rice Bowls
  ((SELECT id FROM categories WHERE slug = 'meals-rice-bowls'), 'Veg Thali', 'Dal tadka, seasonal sabzi, 3 chapatis, jeera rice, salad, and pickle.', 90.00, 16, 5, 1, 1, 12),
  ((SELECT id FROM categories WHERE slug = 'meals-rice-bowls'), 'Rajma Chawal Bowl', 'Comforting red kidney bean curry served over steamed basmati rice.', 70.00, 15, 5, 1, 1, 8),
  ((SELECT id FROM categories WHERE slug = 'meals-rice-bowls'), 'Chicken Biryani', 'Fragrant spiced basmati rice layered with marinated chicken and raita.', 120.00, 10, 4, 1, 0, 12),
  ((SELECT id FROM categories WHERE slug = 'meals-rice-bowls'), 'Paneer Fried Rice', 'Wok-tossed rice with golden paneer cubes, bell peppers, and soy sauce.', 85.00, 0, 5, 1, 1, 10),

-- Sandwiches & Rolls
  ((SELECT id FROM categories WHERE slug = 'sandwiches-rolls'), 'Veg Grilled Sandwich', 'Toasted bread loaded with cucumber, tomato, potato, mint chutney, and cheese.', 50.00, 14, 5, 1, 1, 8),
  ((SELECT id FROM categories WHERE slug = 'sandwiches-rolls'), 'Paneer Tikka Roll', 'Char-grilled spiced paneer wrapped in a flaky paratha with onion rings.', 75.00, 12, 4, 1, 1, 10),
  ((SELECT id FROM categories WHERE slug = 'sandwiches-rolls'), 'Egg Roll', 'Double-egg layered paratha roll with crunchy onions and tangy masala.', 60.00, 18, 5, 1, 0, 8),

-- Beverages
  ((SELECT id FROM categories WHERE slug = 'beverages'), 'Cutting Chai', 'Hot spiced ginger-cardamom milk tea brewed fresh.', 15.00, 60, 15, 1, 1, 3),
  ((SELECT id FROM categories WHERE slug = 'beverages'), 'Cold Coffee', 'Chilled creamy espresso blend topped with cocoa dusting.', 45.00, 20, 6, 1, 1, 4),
  ((SELECT id FROM categories WHERE slug = 'beverages'), 'Fresh Lime Soda', 'Refreshing sweet-and-salt lime soda served ice cold.', 25.00, 25, 8, 1, 1, 3),

-- Desserts
  ((SELECT id FROM categories WHERE slug = 'desserts'), 'Gulab Jamun (2 pcs)', 'Warm soft khoya dumplings soaked in rose-cardamom sugar syrup.', 35.00, 4, 6, 1, 1, 2),
  ((SELECT id FROM categories WHERE slug = 'desserts'), 'Chocolate Brownie', 'Fudgy dark chocolate square served slightly warm.', 50.00, 12, 4, 1, 1, 3)
ON DUPLICATE KEY UPDATE
  description = VALUES(description),
  price = VALUES(price),
  low_stock_threshold = VALUES(low_stock_threshold),
  is_veg = VALUES(is_veg),
  prep_time_mins = VALUES(prep_time_mins);
