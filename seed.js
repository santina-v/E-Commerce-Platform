require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

const slugify = (str) =>
  str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

function runSeed() {
  console.log('Seeding ShopSphere database...');

  const reset = db.transaction(() => {
    // Clear in reverse dependency order to respect foreign keys
    db.exec(`
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM reviews;
      DELETE FROM cart_items;
      DELETE FROM wishlist;
      DELETE FROM addresses;
      DELETE FROM coupons;
      DELETE FROM products;
      DELETE FROM categories;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);

    // 1. Seed Users
    const adminHash = bcrypt.hashSync('Admin@123', 10);
    const customerHash = bcrypt.hashSync('Customer@123', 10);

    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)'
    );
    const adminId = insertUser.run('ShopSphere Admin', 'admin@shopsphere.com', adminHash, '9876543210', 'admin').lastInsertRowid;
    const alexId = insertUser.run('Alex Morgan', 'alex@shopsphere.com', customerHash, '9876500001', 'customer').lastInsertRowid;
    const priyaId = insertUser.run('Priya Nair', 'priya@shopsphere.com', customerHash, '9876500002', 'customer').lastInsertRowid;
    const samId = insertUser.run('Sam Verma', 'sam@shopsphere.com', customerHash, '9876500003', 'customer').lastInsertRowid;

    // 2. Seed Categories (10 top-level + subcategories)
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, parent_id, image, description) VALUES (?, ?, ?, ?, ?)'
    );

    const topCats = [
      ['Electronics', 'electronics', null, '', 'Laptops, audio, cameras & accessories'],
      ['Mobiles', 'mobiles', null, '', 'Smartphones, cases & fast chargers'],
      ['Fashion', 'fashion', null, '', 'Apparel, footwear & everyday style'],
      ['Home & Kitchen', 'home-kitchen', null, '', 'Cookware, decor & storage essentials'],
      ['Books', 'books', null, '', 'Fiction, tech, business & self-growth'],
      ['Beauty', 'beauty', null, '', 'Skincare, grooming & personal care'],
      ['Sports', 'sports', null, '', 'Fitness gear, outdoor & activewear'],
      ['Toys', 'toys', null, '', 'STEM kits, board games & puzzles'],
      ['Grocery', 'grocery', null, '', 'Pantry staples, coffee, tea & snacks'],
      ['Appliances', 'appliances', null, '', 'Air purifiers, coffee makers & vacuums'],
    ];

    const catIds = {};
    for (const c of topCats) {
      catIds[c[1]] = insertCat.run(...c).lastInsertRowid;
    }

    const subCats = [
      ['Laptops & Monitors', 'laptops-monitors', catIds['electronics'], '', 'Workstations, ultrabooks & displays'],
      ['Audio & Headphones', 'audio-headphones', catIds['electronics'], '', 'Wireless earbuds, ANC headphones & speakers'],
      ['Smartphones', 'smartphones', catIds['mobiles'], '', '5G flagship & mid-range phones'],
      ['Mobile Accessories', 'mobile-accessories', catIds['mobiles'], '', 'GaN chargers, powerbanks & cases'],
      ['Men & Women Apparel', 'apparel', catIds['fashion'], '', 'Tees, denim, jackets & kurtas'],
      ['Footwear & Bags', 'footwear-bags', catIds['fashion'], '', 'Sneakers, backpacks & everyday totes'],
    ];

    for (const sc of subCats) {
      catIds[sc[1]] = insertCat.run(...sc).lastInsertRowid;
    }

    // 3. Seed 85+ Realistic Products across all 10 categories
    const catalog = [
      // Electronics - Laptops & Monitors
      ['VoltBook Pro 14 Ultrabook', 'VoltTech', 'laptops-monitors', 64999, 79999, 14, 1, 142, { Processor: 'Octa-Core 4.6GHz', RAM: '16GB LPDDR5', Storage: '512GB NVMe SSD', Display: '14-inch 2.8K IPS' }],
      ['AeroView 27 4K IPS Monitor', 'LumenDisplay', 'laptops-monitors', 23999, 29999, 22, 1, 88, { Resolution: '3840x2160 4K', Panel: 'IPS 99% sRGB', RefreshRate: '75Hz', Ports: 'USB-C 65W, HDMI 2.0' }],
      ['ZenPad M11 Productivity Tablet', 'VoltTech', 'laptops-monitors', 21499, 26999, 19, 0, 64, { Screen: '11-inch 120Hz', Storage: '128GB', Battery: '8000mAh', Stylus: 'Supported' }],
      ['KeyCraft TKL Mechanical Keyboard', 'KeyCraft', 'electronics', 3499, 4999, 35, 1, 230, { Switches: 'Tactile Brown Hot-Swap', Layout: '87-Key TKL', Backlight: 'Per-Key RGB', Connectivity: 'Wired + Bluetooth 5.1' }],
      ['GlidePro Ergonomic Wireless Mouse', 'KeyCraft', 'electronics', 1499, 2299, 48, 0, 310, { DPI: '800-4000 Adjustable', Sensor: 'Optical', Battery: '60 Days USB-C', Weight: '82g' }],
      ['DockMaster 8-in-1 USB-C Hub', 'Portify', 'electronics', 2199, 3499, 40, 1, 195, { Output: '4K@60Hz HDMI', PowerDelivery: '100W Pass-Through', Ethernet: '1Gbps RJ45', CardReader: 'SD + MicroSD' }],
      ['PulseCam 4K Streaming Webcam', 'OptiLens', 'electronics', 4299, 5999, 25, 0, 77, { Resolution: '4K 30fps / 1080p 60fps', Mic: 'Dual Noise-Canceling', Mount: 'Clip + Tripod', Privacy: 'Built-in Shutter' }],
      ['VaultDrive 1TB Portable SSD', 'DataVault', 'electronics', 6999, 9499, 30, 1, 165, { Capacity: '1TB NVMe', Speed: '1050 MB/s Read', Interface: 'USB 3.2 Gen 2', Durability: 'IP55 Water Resistant' }],
      // Audio & Headphones
      ['SoundWave ANC Over-Ear Headphones', 'SoundWave', 'audio-headphones', 5999, 8999, 28, 1, 275, { ANC: 'Hybrid 42dB', Battery: '50 Hours', Driver: '40mm Dynamic', Charging: 'USB-C Fast Charge' }],
      ['SonicBuds Air TWS Earbuds', 'SoundWave', 'audio-headphones', 1999, 3499, 60, 1, 412, { Playtime: '36 Hours Total', WaterRating: 'IPX5', Latency: '50ms Low Latency', Bluetooth: 'v5.3' }],
      ['BoomBox Mini 20W Bluetooth Speaker', 'AcousticLab', 'audio-headphones', 2799, 3999, 32, 0, 140, { Output: '20W Stereo', Waterproof: 'IP67', Battery: '18 Hours', Pairing: 'TWS Dual Link' }],
      ['StudioMic USB Condenser', 'AcousticLab', 'audio-headphones', 3899, 5499, 18, 0, 52, { Pattern: 'Cardioid', SampleRate: '192kHz/24-bit', Stand: 'Weighted Desk Stand', Mute: 'Tap-to-Mute LED' }],

      // Mobiles
      ['NovaPhone X1 5G (128GB)', 'NovaMobile', 'smartphones', 29999, 35999, 20, 1, 184, { Display: '6.67-inch AMOLED 120Hz', Camera: '50MP OIS + 12MP Ultrawide', Battery: '5000mAh 67W', Storage: '128GB UFS 3.1' }],
      ['NovaPhone Lite 5G (128GB)', 'NovaMobile', 'smartphones', 16999, 20999, 34, 1, 260, { Display: '6.5-inch FHD+ 90Hz', Camera: '50MP Dual AI', Battery: '5000mAh 33W', RAM: '6GB' }],
      ['PixelEdge Pro 5G (256GB)', 'PixelEdge', 'smartphones', 48999, 56999, 12, 0, 95, { Display: '6.7-inch LTPO OLED', Camera: '50MP Triple Pro', Battery: '4850mAh', WaterRating: 'IP68' }],
      ['ZenCall S4 5G (256GB)', 'ZenCall', 'smartphones', 23999, 27999, 25, 0, 130, { Display: '6.6-inch AMOLED', Processor: '4nm Octa-Core', Charging: '80W Flash', OS: 'Android 15' }],
      ['VoltCharge 65W GaN Dual Charger', 'Portify', 'mobile-accessories', 1699, 2499, 55, 1, 340, { Output: '65W PD 3.0 + PPS', Ports: '2x USB-C, 1x USB-A', Technology: 'GaN III Compact', Cable: '1.5m Braided Included' }],
      ['PowerCore 20000mAh PD Powerbank', 'Portify', 'mobile-accessories', 2199, 3299, 44, 0, 290, { Capacity: '20000mAh', Output: '22.5W Fast Charge', Ports: '2x USB-A, 1x USB-C', Weight: '360g' }],
      ['ArmorShield MagSafe Matte Case', 'ShieldCase', 'mobile-accessories', 699, 1199, 80, 0, 410, { Material: 'Polycarbonate + TPU', Protection: '2m Drop Tested', Finish: 'Anti-Fingerprint Matte', MagSafe: 'Yes' }],
      ['CrystalGuard 9H Tempered Glass (2-Pack)', 'ShieldCase', 'mobile-accessories', 399, 799, 120, 1, 520, { Hardness: '9H', Kit: 'Easy Alignment Frame', Clarity: '99.9% HD', Pack: '2 Screens' }],

      // Fashion
      ['UrbanWeave Supima Cotton Crew Tee', 'UrbanWeave', 'apparel', 699, 1199, 75, 1, 480, { Fabric: '100% Supima Cotton 180GSM', Fit: 'Regular', Care: 'Machine Wash Cold', Neck: 'Ribbed Crew' }],
      ['UrbanWeave Stretch Chino Trousers', 'UrbanWeave', 'apparel', 1499, 2499, 50, 0, 215, { Fabric: '98% Cotton, 2% Elastane', Fit: 'Slim Tapered', Pockets: '4 Pockets', Closure: 'Zip & Button' }],
      ['NordicThread Quilted Bomber Jacket', 'NordicThread', 'apparel', 2699, 4499, 24, 1, 118, { Shell: 'Water-Repellent Nylon', Lining: 'Warm Fleece', Fit: 'Relaxed', Season: 'Autumn/Winter' }],
      ['LoomCraft Linen Blend Relaxed Shirt', 'LoomCraft', 'apparel', 1299, 1999, 42, 0, 176, { Fabric: '55% Linen, 45% Cotton', Collar: 'Mandarin', Sleeves: 'Full Roll-Up', Breathable: 'Yes' }],
      ['AetherWrap Handloom Cotton Kurta Set', 'AetherWrap', 'apparel', 1799, 2999, 36, 0, 198, { Fabric: 'Pure Cambric Cotton', Includes: 'Kurta + Palazzo', Print: 'Block Floral', Care: 'Gentle Wash' }],
      ['StrideMax CloudRun Sneakers', 'StrideMax', 'footwear-bags', 2499, 3999, 38, 1, 305, { Upper: 'Breathable Engineered Mesh', Sole: 'EVA Cushion Foam', Weight: '240g per shoe', Closure: 'Lace-Up' }],
      ['StrideMax Classic Canvas Low-Tops', 'StrideMax', 'footwear-bags', 1399, 2199, 45, 0, 220, { Upper: '12oz Organic Canvas', Outsole: 'Vulcanized Rubber', Insole: 'Memory Foam', Style: 'Casual' }],
      ['TrailPack 30L Laptop Backpack', 'TrailPack', 'footwear-bags', 1899, 2999, 40, 1, 264, { Capacity: '30 Liters', LaptopSleeve: 'Up to 16-inch', Material: 'Water-Resistant Polyester', Warranty: '2 Years' }],
      ['CraftHide RFID Leather Bi-Fold Wallet', 'CraftHide', 'footwear-bags', 899, 1599, 60, 0, 330, { Material: 'Full-Grain Leather', Slots: '8 Card + 2 Cash', Security: 'RFID Blocking', Packaging: 'Gift Box' }],

      // Home & Kitchen
      ['ChefCraft Tri-Ply Stainless Frypan 24cm', 'ChefCraft', 'home-kitchen', 1699, 2599, 34, 1, 210, { Diameter: '24 cm', Construction: 'Tri-Ply Clad', Compatibility: 'Gas & Induction', Handle: 'Cool-Touch Riveted' }],
      ['ChefCraft Cast Iron Dutch Oven 4.5L', 'ChefCraft', 'home-kitchen', 3499, 4999, 18, 0, 89, { Capacity: '4.5 Liters', Coating: 'Enamel Coated', OvenSafe: 'Up to 260C', Weight: '4.8 kg' }],
      ['PureGlass Borosilicate Storage Set (6-Pc)', 'PureGlass', 'home-kitchen', 1299, 1999, 45, 1, 285, { Material: 'Borosilicate Glass', Lids: 'Airtight Silicone Lock', MicrowaveSafe: 'Yes (without lid)', Pieces: '6 Containers' }],
      ['LoomHome 400TC Egyptian Cotton Bedsheet', 'LoomHome', 'home-kitchen', 1999, 3299, 30, 0, 175, { Size: 'King (108x108 in)', ThreadCount: '400 TC Sateen', Includes: '1 Sheet + 2 Pillow Covers', Material: '100% Cotton' }],
      ['WarmGlow Ceramic Table Lamp', 'WarmGlow', 'home-kitchen', 1499, 2299, 22, 0, 94, { Base: 'Matte Ceramic', Shade: 'Linen Drum', Bulb: 'E27 LED Included', Height: '38 cm' }],
      ['BrewRight 1000ml French Press', 'BrewRight', 'home-kitchen', 1199, 1799, 40, 1, 230, { Capacity: '1000 ml (8 Cups)', Filter: 'Dual Stainless Mesh', Carafe: 'Heat-Resistant Glass', Frame: '304 Steel' }],
      ['BambooCraft Rotating Spice Rack (12 Jars)', 'BambooCraft', 'home-kitchen', 1399, 2199, 28, 0, 112, { Material: 'Natural Bamboo + Glass', Jars: '12 x 100ml', Rotation: '360-Degree Base', Labels: 'Pre-Printed Included' }],
      ['AquaPure Vacuum Insulated Flask 1L', 'AquaPure', 'home-kitchen', 799, 1299, 65, 0, 390, { Capacity: '1000 ml', Retention: '24h Cold / 12h Hot', Steel: '18/8 Food Grade', BPAFree: 'Yes' }],

      // Books
      ['Designing Reliable Distributed Systems', 'TechPress', 'books', 699, 999, 50, 1, 240, { Pages: '468', Format: 'Paperback', Language: 'English', Edition: '2nd Edition' }],
      ['The Pragmatic Builder: Engineering Playbook', 'TechPress', 'books', 549, 799, 45, 0, 185, { Pages: '340', Format: 'Paperback', Language: 'English', ISBN: '978-1-9001-4421' }],
      ['Atoms of Habit & Focus', 'MindLeaf', 'books', 399, 599, 80, 1, 510, { Pages: '320', Format: 'Paperback', Genre: 'Self-Improvement', Language: 'English' }],
      ['Echoes of the Monsoon (Hardcover)', 'Riverstone', 'books', 499, 750, 35, 0, 122, { Pages: '384', Format: 'Hardcover', Genre: 'Literary Fiction', Language: 'English' }],
      ['Zero to Scale: Startup Finance Guide', 'VenturePub', 'books', 599, 899, 30, 0, 145, { Pages: '296', Format: 'Paperback', Genre: 'Business', Language: 'English' }],
      ['Illustrated Atlas of Space & Cosmos', 'Starlight', 'books', 899, 1399, 25, 1, 98, { Pages: '224', Format: 'Hardcover Full Color', Dimensions: '28 x 22 cm', AgeGroup: '12+ Years' }],
      ['Clean JavaScript Patterns', 'TechPress', 'books', 649, 949, 40, 0, 170, { Pages: '412', Format: 'Paperback', Language: 'English', Level: 'Intermediate-Advanced' }],
      ['Mindful Kitchen: 80 Everyday Recipes', 'HearthPub', 'books', 749, 1099, 28, 0, 108, { Pages: '256', Format: 'Hardcover', Photography: 'Full Color', Language: 'English' }],

      // Beauty
      ['GlowLab 10% Niacinamide Face Serum 30ml', 'GlowLab', 'beauty', 499, 699, 70, 1, 460, { Volume: '30 ml', KeyActive: '10% Niacinamide + 1% Zinc', SkinType: 'All Skin Types', FragranceFree: 'Yes' }],
      ['GlowLab Ceramide Barrier Moisturizer 50g', 'GlowLab', 'beauty', 549, 799, 55, 0, 310, { Weight: '50 g', KeyActives: '5 Ceramides + Hyaluronic Acid', Texture: 'Lightweight Gel-Cream', DermatologistTested: 'Yes' }],
      ['SunShield SPF 50+ PA++++ Matte Sunscreen', 'GlowLab', 'beauty', 449, 649, 85, 1, 540, { SPF: '50+ PA++++', WhiteCast: 'Zero White Cast', Volume: '50 ml', WaterResistant: '80 Minutes' }],
      ['Botanica Rosemary Hair Growth Oil 100ml', 'Botanica', 'beauty', 399, 599, 60, 0, 295, { Volume: '100 ml', Ingredients: 'Rosemary, Bhringraj, Argan', ParabenFree: 'Yes', CrueltyFree: 'Yes' }],
      ['VelvetMist Shea Body Butter 200g', 'VelvetMist', 'beauty', 479, 699, 40, 0, 165, { Weight: '200 g', Scent: 'Warm Vanilla & Almond', Hydration: '48 Hours', Vegan: 'Yes' }],
      ['TrimPro All-in-One Beard & Hair Trimmer', 'TrimPro', 'beauty', 1499, 2299, 32, 1, 275, { Runtime: '90 Minutes', Blades: 'Self-Sharpening Titanium', Washable: 'IPX6', LengthSettings: '20 (0.5mm-10mm)' }],
      ['SilkWave Ionic Hair Dryer 1800W', 'SilkWave', 'beauty', 1799, 2699, 26, 0, 148, { Power: '1800W', Modes: '3 Heat / 2 Speed + Cool Shot', Technology: 'Negative Ion', Nozzle: 'Concentrator Included' }],
      ['PureClay Kaolin Detox Face Mask 100g', 'Botanica', 'beauty', 349, 549, 48, 0, 190, { Weight: '100 g', KeyIngredient: 'French Kaolin Clay', Benefit: 'Pore Clarifying', ShelfLife: '24 Months' }],

      // Sports
      ['FlexMat 6mm TPE Non-Slip Yoga Mat', 'FlexFit', 'sports', 999, 1599, 50, 1, 320, { Thickness: '6 mm', Material: 'Eco-Friendly TPE', Dimensions: '183 x 61 cm', Extras: 'Carry Strap Included' }],
      ['IronGrip Adjustable Dumbbell Set (20kg)', 'IronGrip', 'sports', 2999, 4499, 20, 0, 115, { TotalWeight: '20 kg (Pair)', Plates: 'Rubber Coated', Rod: 'Knurled Chrome', Conversion: 'Dumbbell to Barbell' }],
      ['FlexFit Resistance Bands Set (5 Levels)', 'FlexFit', 'sports', 699, 1199, 65, 1, 380, { Resistance: '10 lbs to 50 lbs', Material: 'Natural Latex', Accessories: 'Door Anchor + Handles', Bag: 'Mesh Pouch' }],
      ['AeroStrike Carbon Badminton Racket', 'AeroStrike', 'sports', 1599, 2499, 28, 0, 142, { Weight: '82g (4U)', Frame: 'Full Carbon Graphite', Tension: 'Up to 30 lbs', Cover: 'Full Zip Cover' }],
      ['TrailBlaze Hydration Cycling Backpack 12L', 'TrailPack', 'sports', 1899, 2799, 24, 0, 88, { Capacity: '12L + 2L Bladder', Weight: '420g', BackPanel: 'Ventilated Mesh', Reflective: 'Yes' }],
      ['ProBounce FIFA-Size 5 Football', 'AeroStrike', 'sports', 899, 1399, 45, 0, 210, { Size: 'Size 5 Official', Panels: '32 Thermally Bonded', Bladder: 'Butyl Air-Lock', Surface: 'Grass & Turf' }],
      ['PulseTrack Smart Fitness Band', 'VoltTech', 'sports', 2299, 3499, 35, 1, 290, { Display: '1.47-inch AMOLED', Battery: '14 Days', WaterRating: '5 ATM', Sensors: 'HR, SpO2, Sleep' }],
      ['SwiftSkip Weighted Speed Jump Rope', 'FlexFit', 'sports', 449, 799, 70, 0, 250, { Bearings: '360-Degree Ball Bearings', Cable: '3m Adjustable Steel', Handles: 'Memory Foam Grip', Weight: '280g' }],

      // Toys
      ['RoboBuild 12-in-1 Solar STEM Kit', 'BrightMinds', 'toys', 1199, 1799, 35, 1, 205, { AgeGroup: '8-14 Years', Pieces: '190 Parts', Power: 'Solar Panel (No Batteries)', Learning: 'Robotics & Mechanics' }],
      ['MagTiles 64-Piece Magnetic Building Set', 'BrightMinds', 'toys', 1899, 2699, 26, 0, 165, { Pieces: '64 Translucent Tiles', Material: 'Food-Grade ABS', AgeGroup: '3+ Years', Safety: 'Ultrasonically Welded' }],
      ['Catan-Style Strategy Board Game: Settlers', 'TableTopia', 'toys', 1499, 2199, 30, 1, 178, { Players: '3-4 Players', Playtime: '60-90 Minutes', AgeGroup: '10+ Years', Replayability: 'Modular Hex Board' }],
      ['SpeedCube 3x3 Magnetic Stickerless', 'BrainTwist', 'toys', 499, 799, 60, 0, 340, { Type: '3x3x3 Magnetic', Surface: 'Frosted Stickerless', Tension: 'Dual-Adjust Core', Weight: '78g' }],
      ['SkyGlider RC Stunt Drone with Altitude Hold', 'SkyGlider', 'toys', 2499, 3699, 22, 0, 110, { FlightTime: '18 Mins (2 Batteries)', Range: '80 Meters', Features: '360 Flip, One-Key Return', AgeGroup: '12+ Years' }],
      ['ArtBox 145-Piece Deluxe Drawing Kit', 'CraftJoy', 'toys', 999, 1599, 40, 0, 230, { Contents: 'Pastels, Acrylics, Colored Pencils', Case: 'Aluminum Carry Case', AgeGroup: '6+ Years', NonToxic: 'Yes' }],
      ['DinoDig Fossil Excavation Kit', 'BrightMinds', 'toys', 599, 899, 45, 0, 155, { Includes: '3 Fossil Blocks + Tools', AgeGroup: '6-12 Years', Guide: 'Illustrated Fact Booklet', MessMat: 'Included' }],
      ['WordCraft Family Crossword Board Game', 'TableTopia', 'toys', 699, 999, 38, 0, 192, { Players: '2-4 Players', Tiles: '100 Wooden Letter Tiles', AgeGroup: '8+ Years', Board: 'Foldable Travel Board' }],

      // Grocery
      ['RoastMaster Single-Origin Arabica Coffee 500g', 'RoastMaster', 'grocery', 599, 799, 60, 1, 410, { Roast: 'Medium-Dark Whole Bean', Origin: 'Chikmagalur Estate', Weight: '500 g', Notes: 'Dark Chocolate & Hazelnut' }],
      ['Himalayan Raw Multiflora Honey 500g', 'PureHarvest', 'grocery', 399, 549, 75, 0, 320, { Weight: '500 g', Purity: '100% Unprocessed Raw', Packaging: 'Glass Jar', LabTested: 'NMR Tested' }],
      ['GoldenLeaf Darjeeling First Flush Tea 200g', 'GoldenLeaf', 'grocery', 499, 699, 45, 0, 195, { Weight: '200 g Loose Leaf', Flush: 'Spring First Flush', Origin: 'Darjeeling', Caffeine: 'Medium' }],
      ['NutriCrunch California Almonds 500g', 'PureHarvest', 'grocery', 479, 649, 80, 1, 480, { Weight: '500 g', Grade: 'Nonpareil Whole', Pack: 'Resealable Zip Pouch', Preservatives: 'None' }],
      ['OliveGold Extra Virgin Olive Oil 1L', 'OliveGold', 'grocery', 1099, 1499, 40, 0, 210, { Volume: '1 Liter', Extraction: 'First Cold Press', Acidity: '< 0.4%', Bottle: 'Dark UV-Protected Glass' }],
      ['OatWise Rolled Oats High-Protein 1kg', 'PureHarvest', 'grocery', 279, 379, 90, 0, 350, { Weight: '1 kg', Protein: '14g per 100g', Gluten: 'Naturally Gluten-Free', Sugar: 'Zero Added Sugar' }],
      ['CocoaBliss 70% Dark Chocolate Bar (Pack of 3)', 'CocoaBliss', 'grocery', 399, 549, 65, 0, 275, { Cocoa: '70% Single-Origin', Pack: '3 x 80g Bars', Vegan: 'Yes', Sweetener: 'Organic Cane Sugar' }],
      ['SpiceRoute Organic Cold-Pressed Coconut Oil 500ml', 'PureHarvest', 'grocery', 349, 479, 55, 0, 230, { Volume: '500 ml', Process: 'Wood-Pressed', Jar: 'Glass Jar', Edible: 'Yes (Cooking & Hair)' }],

      // Appliances
      ['PureAir H13 HEPA Air Purifier', 'PureAir', 'appliances', 7999, 10999, 18, 1, 160, { Coverage: 'Up to 400 sq.ft', Filter: 'True HEPA H13 + Carbon', Noise: '22dB Sleep Mode', CADR: '320 m3/h' }],
      ['CrispFry Digital Air Fryer 4.5L', 'ChefCraft', 'appliances', 4499, 6499, 25, 1, 290, { Capacity: '4.5 Liters', Power: '1500W', Presets: '8 One-Touch Presets', Basket: 'Non-Stick Dishwasher Safe' }],
      ['BrewMaster Espresso & Cappuccino Maker', 'BrewRight', 'appliances', 8999, 12499, 14, 0, 118, { Pressure: '15-Bar Italian Pump', Frother: 'Steam Wand', Tank: '1.5L Removable', Power: '1350W' }],
      ['CleanSweep Cordless Stick Vacuum', 'PureAir', 'appliances', 9499, 13499, 16, 0, 95, { Suction: '24000 Pa Brushless', Runtime: '45 Minutes', Filtration: '5-Stage Cyclonic', Weight: '2.1 kg' }],
      ['BoilFast 1.5L Double-Wall Electric Kettle', 'ChefCraft', 'appliances', 1299, 1899, 50, 1, 430, { Capacity: '1.5 Liters', Interior: '304 Stainless Steel', Safety: 'Auto Shut-Off & Boil-Dry', Power: '1500W' }],
      ['SteamGlide 2200W Ceramic Steam Iron', 'HomeEase', 'appliances', 1699, 2499, 32, 0, 185, { Power: '2200W', Soleplate: 'Anti-Drip Ceramic', SteamBoost: '140g/min', Tank: '300 ml' }],
      ['NutriBlend 750W High-Speed Mixer Grinder', 'ChefCraft', 'appliances', 3299, 4699, 28, 0, 240, { Motor: '750W Pure Copper', Jars: '3 Stainless Jars', Speeds: '3 Speed + Pulse', Warranty: '2 Years' }],
      ['MistBreeze Ultrasonic Cool Mist Humidifier 3L', 'PureAir', 'appliances', 1999, 2899, 30, 0, 132, { Tank: '3 Liters', Runtime: 'Up to 24 Hours', Noise: '< 28dB', Feature: 'Auto Shut-Off + Aroma Tray' }],
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        name, slug, brand, category_id, description, price, mrp,
        discount_percent, stock, rating_avg, rating_count, sold_count, is_deal, images, specs
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const productIds = [];
    catalog.forEach((item, idx) => {
      const [name, brand, catSlug, price, mrp, stock, isDeal, soldCount, specs] = item;
      const slug = slugify(name);
      const discount = Math.round(((mrp - price) / mrp) * 100);
      const localImage = `/images/products/${slug}.jpg`;
      const images = JSON.stringify([localImage]);
      const description = `${name} by ${brand} — engineered for everyday reliability and modern performance. Backed by ShopSphere's quality guarantee and fast doorstep delivery.`;
      const ratingAvg = Number((4.0 + ((idx * 7) % 10) / 10).toFixed(1));
      const ratingCount = 12 + ((idx * 13) % 90);

      const id = insertProduct.run(
        name,
        slug,
        brand,
        catIds[catSlug],
        description,
        price,
        mrp,
        discount,
        stock,
        ratingAvg,
        ratingCount,
        soldCount,
        isDeal,
        images,
        JSON.stringify(specs)
      ).lastInsertRowid;

      productIds.push({ id, name, price, image: localImage });
    });

    // 4. Seed Coupons
    const insertCoupon = db.prepare(`
      INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, is_active, expires_at)
      VALUES (?, ?, ?, ?, ?, 1, '2027-12-31 23:59:59')
    `);
    insertCoupon.run('WELCOME10', 'percent', 10, 500, 1000);
    insertCoupon.run('SPHERE20', 'percent', 20, 2000, 2500);
    insertCoupon.run('FLAT250', 'flat', 250, 1500, 250);
    insertCoupon.run('FESTIVE15', 'percent', 15, 1000, 1500);

    // 5. Seed Addresses for Alex
    const insertAddress = db.prepare(`
      INSERT INTO addresses (user_id, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAddress.run(alexId, 'Alex Morgan', '9876500001', '42 Horizon Residency, MG Road', 'Near Central Metro', 'Bengaluru', 'Karnataka', '560001', 'India', 1);
    insertAddress.run(alexId, 'Alex Morgan (Office)', '9876500001', 'Tower B, 5th Floor, TechPark', 'Outer Ring Road', 'Bengaluru', 'Karnataka', '560103', 'India', 0);

    // 6. Seed Sample Orders for Alex (so Orders page, Reviews eligibility, and Admin have real data)
    const insertOrder = db.prepare(`
      INSERT INTO orders (user_id, address_snapshot, subtotal, discount_amount, shipping_fee, total, coupon_code, payment_method, delivery_option, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const addrSnap = JSON.stringify({
      full_name: 'Alex Morgan',
      phone: '9876500001',
      line1: '42 Horizon Residency, MG Road',
      line2: 'Near Central Metro',
      city: 'Bengaluru',
      state: 'Karnataka',
      postal_code: '560001',
      country: 'India',
    });

    const p0 = productIds[0];
    const p8 = productIds[8];
    const order1Id = insertOrder.run(alexId, addrSnap, p8.price, 0, 0, p8.price, null, 'CARD', 'STANDARD', 'DELIVERED', '2026-11-10 14:20:00').lastInsertRowid;
    insertOrderItem.run(order1Id, p8.id, p8.name, p8.image, 1, p8.price);

    const order2Id = insertOrder.run(alexId, addrSnap, p0.price, 1000, 0, p0.price - 1000, 'WELCOME10', 'UPI', 'EXPRESS', 'SHIPPED', '2026-11-24 09:15:00').lastInsertRowid;
    insertOrderItem.run(order2Id, p0.id, p0.name, p0.image, 1, p0.price);

    // 7. Seed Sample Reviews & Recalculate for reviewed products
    const insertReview = db.prepare(`
      INSERT INTO reviews (product_id, user_id, rating, title, comment) VALUES (?, ?, ?, ?, ?)
    `);
    insertReview.run(p8.id, alexId, 5, 'Superb noise cancellation!', 'Used these on a 4-hour flight and daily commutes. Battery easily lasts all week.');
    insertReview.run(p8.id, priyaId, 4, 'Great comfort and sound', 'Very comfortable earcups and balanced bass. Carrying case is a nice touch.');
    insertReview.run(p0.id, samId, 5, 'Fast, light, and crisp display', 'Boots in seconds and the 2.8K screen makes coding a joy.');
    insertReview.run(productIds[12].id, priyaId, 5, 'Best mid-range 5G phone', 'Camera OIS is rock solid and 67W charging tops up in under 45 minutes.');

    // Keep demo admin + customer credentials logged clearly
    console.log(`Seeded ${topCats.length} top categories, ${subCats.length} subcategories, ${productIds.length} products.`);
    console.log('Demo Admin:    admin@shopsphere.com / Admin@123');
    console.log('Demo Customer: alex@shopsphere.com  / Customer@123');
    console.log(`Admin ID: ${adminId}, Customer ID: ${alexId}`);
  });

  reset();
}

runSeed();
