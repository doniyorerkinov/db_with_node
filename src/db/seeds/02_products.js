const { faker } = require('@faker-js/faker');
const { query, batchInsert } = require('../connection');

const BRAND_NAMES = [
  'Apple','Samsung','Dell','HP','Lenovo','Asus','Acer','MSI','Razer','Microsoft',
  'LG','Sony','Toshiba','Panasonic','Huawei','Xiaomi','OnePlus','Google','Intel','AMD',
  'Nvidia','Corsair','Kingston','Western Digital','Seagate','SanDisk','Crucial','G.Skill',
  'Logitech','SteelSeries','HyperX','Alienware','EVGA','Gigabyte','ASRock','ZOTAC',
  'Thermaltake','Noctua','be quiet!','Cooler Master','Antec','Fractal Design','NZXT',
  'Belkin','Anker','Ugreen','TP-Link','Netgear','Asus ROG','Sapphire','XFX',
  'BenQ','AOC','ViewSonic','ASUS ProArt','Philips','Iiyama','Eizo',
  'Jabra','Plantronics','Sennheiser','Audio-Technica','Blue Microphones','Elgato',
  'Wacom','Huion','XP-Pen','Brother','Epson','Canon','HP Ink',
  'APC','CyberPower','Tripp Lite','Eaton','Vertiv',
];

const CATEGORY_TREE = [
  { name: 'Laptops', slug: 'laptops', children: [
    { name: 'Gaming Laptops', slug: 'gaming-laptops' },
    { name: 'Business Laptops', slug: 'business-laptops' },
    { name: 'Ultrabooks', slug: 'ultrabooks' },
    { name: 'Workstation Laptops', slug: 'workstation-laptops' },
    { name: 'Chromebooks', slug: 'chromebooks' },
  ]},
  { name: 'Desktops', slug: 'desktops', children: [
    { name: 'Gaming Desktops', slug: 'gaming-desktops' },
    { name: 'All-in-One PCs', slug: 'all-in-one' },
    { name: 'Mini PCs', slug: 'mini-pcs' },
    { name: 'Workstations', slug: 'workstations' },
  ]},
  { name: 'Components', slug: 'components', children: [
    { name: 'CPUs / Processors', slug: 'cpus' },
    { name: 'GPUs / Graphics Cards', slug: 'gpus' },
    { name: 'Motherboards', slug: 'motherboards' },
    { name: 'RAM / Memory', slug: 'ram' },
    { name: 'Storage / SSDs', slug: 'storage' },
    { name: 'Power Supplies', slug: 'power-supplies' },
    { name: 'PC Cases', slug: 'pc-cases' },
    { name: 'CPU Coolers', slug: 'cpu-coolers' },
  ]},
  { name: 'Monitors', slug: 'monitors', children: [
    { name: 'Gaming Monitors', slug: 'gaming-monitors' },
    { name: 'Office Monitors', slug: 'office-monitors' },
    { name: 'Professional Monitors', slug: 'professional-monitors' },
    { name: 'Curved Monitors', slug: 'curved-monitors' },
    { name: 'Ultra-Wide Monitors', slug: 'ultrawide-monitors' },
  ]},
  { name: 'Peripherals', slug: 'peripherals', children: [
    { name: 'Keyboards', slug: 'keyboards' },
    { name: 'Mice', slug: 'mice' },
    { name: 'Headsets', slug: 'headsets' },
    { name: 'Webcams', slug: 'webcams' },
    { name: 'Speakers', slug: 'speakers' },
    { name: 'Microphones', slug: 'microphones' },
    { name: 'Mousepads', slug: 'mousepads' },
    { name: 'Controllers', slug: 'controllers' },
  ]},
  { name: 'Networking', slug: 'networking', children: [
    { name: 'Routers', slug: 'routers' },
    { name: 'Switches', slug: 'switches' },
    { name: 'Network Adapters', slug: 'network-adapters' },
    { name: 'Access Points', slug: 'access-points' },
    { name: 'Modems', slug: 'modems' },
    { name: 'Cables & Connectors', slug: 'cables' },
  ]},
  { name: 'Storage & Drives', slug: 'storage-drives', children: [
    { name: 'External SSDs', slug: 'external-ssds' },
    { name: 'External HDDs', slug: 'external-hdds' },
    { name: 'USB Flash Drives', slug: 'usb-flash' },
    { name: 'NAS Devices', slug: 'nas' },
    { name: 'Memory Cards', slug: 'memory-cards' },
  ]},
  { name: 'Printers & Scanners', slug: 'printers', children: [
    { name: 'Laser Printers', slug: 'laser-printers' },
    { name: 'Inkjet Printers', slug: 'inkjet-printers' },
    { name: '3D Printers', slug: '3d-printers' },
    { name: 'Scanners', slug: 'scanners' },
    { name: 'Ink & Toner', slug: 'ink-toner' },
  ]},
  { name: 'Mobile & Tablets', slug: 'mobile-tablets', children: [
    { name: 'Tablets', slug: 'tablets' },
    { name: 'Smartphones', slug: 'smartphones' },
    { name: 'Phone Cases', slug: 'phone-cases' },
    { name: 'Screen Protectors', slug: 'screen-protectors' },
    { name: 'Chargers & Cables', slug: 'chargers-cables' },
  ]},
  { name: 'Power & UPS', slug: 'power-ups', children: [
    { name: 'UPS Systems', slug: 'ups' },
    { name: 'Power Strips', slug: 'power-strips' },
    { name: 'Surge Protectors', slug: 'surge-protectors' },
  ]},
  { name: 'Software', slug: 'software', children: [
    { name: 'Operating Systems', slug: 'os' },
    { name: 'Office & Productivity', slug: 'office' },
    { name: 'Security & Antivirus', slug: 'security-software' },
    { name: 'Design & Creative', slug: 'design-software' },
  ]},
  { name: 'Accessories', slug: 'accessories', children: [
    { name: 'Laptop Bags & Cases', slug: 'laptop-bags' },
    { name: 'Docking Stations', slug: 'docking-stations' },
    { name: 'USB Hubs', slug: 'usb-hubs' },
    { name: 'Stands & Mounts', slug: 'stands-mounts' },
    { name: 'Cooling Pads', slug: 'cooling-pads' },
    { name: 'Screen Cleaners', slug: 'screen-cleaners' },
  ]},
];

const ATTRIBUTES = [
  { name: 'CPU Model', code: 'cpu_model', data_type: 'string', unit: null },
  { name: 'CPU Cores', code: 'cpu_cores', data_type: 'number', unit: 'cores' },
  { name: 'CPU Speed (GHz)', code: 'cpu_speed_ghz', data_type: 'number', unit: 'GHz' },
  { name: 'RAM (GB)', code: 'ram_gb', data_type: 'number', unit: 'GB' },
  { name: 'Storage (GB)', code: 'storage_gb', data_type: 'number', unit: 'GB' },
  { name: 'Storage Type', code: 'storage_type', data_type: 'string', unit: null },
  { name: 'Screen Size (inch)', code: 'screen_size', data_type: 'number', unit: 'inch' },
  { name: 'Screen Resolution', code: 'screen_resolution', data_type: 'string', unit: null },
  { name: 'Refresh Rate (Hz)', code: 'refresh_rate_hz', data_type: 'number', unit: 'Hz' },
  { name: 'GPU Model', code: 'gpu_model', data_type: 'string', unit: null },
  { name: 'VRAM (GB)', code: 'vram_gb', data_type: 'number', unit: 'GB' },
  { name: 'Battery (Wh)', code: 'battery_wh', data_type: 'number', unit: 'Wh' },
  { name: 'Weight (kg)', code: 'weight_kg', data_type: 'number', unit: 'kg' },
  { name: 'OS', code: 'os', data_type: 'string', unit: null },
  { name: 'Connectivity', code: 'connectivity', data_type: 'string', unit: null },
  { name: 'USB Ports', code: 'usb_ports', data_type: 'number', unit: null },
  { name: 'Interface', code: 'interface', data_type: 'string', unit: null },
  { name: 'Form Factor', code: 'form_factor', data_type: 'string', unit: null },
  { name: 'Wattage (W)', code: 'wattage_w', data_type: 'number', unit: 'W' },
  { name: 'RPM', code: 'rpm', data_type: 'number', unit: 'RPM' },
  { name: 'Read Speed (MB/s)', code: 'read_speed', data_type: 'number', unit: 'MB/s' },
  { name: 'Write Speed (MB/s)', code: 'write_speed', data_type: 'number', unit: 'MB/s' },
  { name: 'Wireless Standard', code: 'wireless_std', data_type: 'string', unit: null },
  { name: 'Backlit Keyboard', code: 'backlit_keyboard', data_type: 'boolean', unit: null },
  { name: 'Touchscreen', code: 'touchscreen', data_type: 'boolean', unit: null },
  { name: 'Fingerprint Reader', code: 'fingerprint', data_type: 'boolean', unit: null },
  { name: 'Panel Type', code: 'panel_type', data_type: 'string', unit: null },
  { name: 'Response Time (ms)', code: 'response_time_ms', data_type: 'number', unit: 'ms' },
  { name: 'Max Wattage (W)', code: 'max_wattage', data_type: 'number', unit: 'W' },
  { name: 'Efficiency Rating', code: 'efficiency_rating', data_type: 'string', unit: null },
];

function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seedProducts() {
  console.log('  Seeding brands...');
  for (const name of BRAND_NAMES) {
    await query(
      `INSERT INTO brands (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING`,
      [name, slugify(name)]
    );
  }
  const brandsRes = await query('SELECT id FROM brands');
  const brandIds = brandsRes.rows.map(r => r.id);

  console.log('  Seeding product categories...');
  const catMap = {};
  for (const root of CATEGORY_TREE) {
    const r = await query(
      `INSERT INTO product_categories (name, slug, level, sort_order) VALUES ($1,$2,0,$3) ON CONFLICT (slug) DO NOTHING RETURNING id`,
      [root.name, root.slug, CATEGORY_TREE.indexOf(root)]
    );
    const rootId = r.rows[0]?.id ?? (await query('SELECT id FROM product_categories WHERE slug=$1', [root.slug])).rows[0].id;
    catMap[root.slug] = rootId;
    for (const child of (root.children || [])) {
      const cr = await query(
        `INSERT INTO product_categories (parent_id, name, slug, level, sort_order) VALUES ($1,$2,$3,1,$4) ON CONFLICT (slug) DO NOTHING RETURNING id`,
        [rootId, child.name, child.slug, (root.children || []).indexOf(child)]
      );
      const childId = cr.rows[0]?.id ?? (await query('SELECT id FROM product_categories WHERE slug=$1', [child.slug])).rows[0].id;
      catMap[child.slug] = childId;
    }
  }
  const leafCatIds = Object.values(catMap);

  console.log('  Seeding product attributes...');
  for (const a of ATTRIBUTES) {
    await query(
      `INSERT INTO product_attributes (name, code, data_type, unit) VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
      [a.name, a.code, a.data_type, a.unit]
    );
  }
  const attrRes = await query('SELECT id, code, data_type FROM product_attributes');
  const attrs = attrRes.rows;

  const uomRes = await query("SELECT id FROM units_of_measure WHERE code='PCS'");
  const uomId = uomRes.rows[0].id;

  console.log('  Seeding 10,000 products + variants + images + attribute values...');
  const TOTAL_PRODUCTS = 10000;
  const BATCH = 200;

  for (let p = 0; p < TOTAL_PRODUCTS; p += BATCH) {
    const productBatch = Math.min(BATCH, TOTAL_PRODUCTS - p);
    const productRows = [];
    for (let i = 0; i < productBatch; i++) {
      const brand = pick(brandIds);
      const cat = pick(leafCatIds);
      const name = `${faker.commerce.productName()} ${faker.string.alphanumeric(4).toUpperCase()}`;
      let slug = slugify(name) + '-' + faker.string.alphanumeric(6);
      productRows.push({
        brand_id: brand,
        category_id: cat,
        uom_id: uomId,
        name,
        slug,
        description: faker.commerce.productDescription(),
        short_description: faker.lorem.sentence(),
        model_number: faker.string.alphanumeric(10).toUpperCase(),
        ean_code: faker.string.numeric(13),
        base_price: parseFloat((Math.random() * 2900 + 9.99).toFixed(2)),
        cost_price: parseFloat((Math.random() * 1800 + 5).toFixed(2)),
        weight_kg: parseFloat((Math.random() * 4 + 0.1).toFixed(3)),
        released_at: faker.date.between({ from: '2020-01-01', to: '2025-06-01' }).toISOString().split('T')[0],
      });
    }
    await batchInsert('products',
      ['brand_id','category_id','uom_id','name','slug','description','short_description','model_number','ean_code','base_price','cost_price','weight_kg','released_at'],
      productRows, productBatch
    );

    const insertedProducts = await query(
      `SELECT id, base_price FROM products ORDER BY id DESC LIMIT $1`,
      [productBatch]
    );
    const insertedIds = insertedProducts.rows.reverse();

    const variantRows = [];
    const imageRows = [];
    const attrValueRows = [];

    const COLORS = ['Space Gray','Silver','Black','White','Midnight Blue','Rose Gold','Red','Green','Gold','Graphite'];
    const STORAGES = [null, 128, 256, 512, 1024, 2048];
    const RAMS = [null, 4, 8, 16, 32, 64];

    for (const prod of insertedIds) {
      const numVariants = rand(1, 5);
      for (let v = 0; v < numVariants; v++) {
        const color = pick(COLORS);
        const storage = pick(STORAGES);
        const ram = pick(RAMS);
        const sku = `SKU-${faker.string.alphanumeric(12).toUpperCase()}`;
        const priceModifier = parseFloat((Math.random() * 300 - 50).toFixed(2));
        variantRows.push({
          product_id: prod.id,
          sku,
          name: `${color}${storage ? ` ${storage}GB` : ''}${ram ? ` ${ram}GB RAM` : ''}`,
          color,
          storage_gb: storage,
          ram_gb: ram,
          price_modifier: priceModifier,
          weight_kg: parseFloat((Math.random() * 4 + 0.1).toFixed(3)),
        });
      }
    }

    await batchInsert('product_variants',
      ['product_id','sku','name','color','storage_gb','ram_gb','price_modifier','weight_kg'],
      variantRows, 2000
    );

    const insertedVariants = await query(
      `SELECT id FROM product_variants ORDER BY id DESC LIMIT $1`,
      [variantRows.length]
    );
    const variantIds = insertedVariants.rows.map(r => r.id).reverse();

    for (const vid of variantIds) {
      const numImages = rand(2, 6);
      for (let i = 0; i < numImages; i++) {
        imageRows.push({
          variant_id: vid,
          url: `https://cdn.computer-store.com/products/${vid}/img_${i+1}.jpg`,
          alt_text: faker.commerce.productName(),
          sort_order: i,
          is_primary: i === 0,
        });
      }

      const shuffled = attrs.sort(() => 0.5 - Math.random()).slice(0, rand(4, 12));
      for (const attr of shuffled) {
        const row = { variant_id: vid, attribute_id: attr.id, value_text: null, value_number: null, value_bool: null };
        if (attr.data_type === 'string') row.value_text = faker.helpers.arrayElement(['Yes','Standard','High','Pro','Lite','Max','Ultra']);
        else if (attr.data_type === 'number') row.value_number = parseFloat((Math.random() * 1000).toFixed(2));
        else row.value_bool = Math.random() > 0.5;
        attrValueRows.push(row);
      }
    }

    await batchInsert('product_images', ['variant_id','url','alt_text','sort_order','is_primary'], imageRows, 5000);
    await batchInsert('product_attribute_values', ['variant_id','attribute_id','value_text','value_number','value_bool'], attrValueRows, 5000);

    if ((p + BATCH) % 1000 === 0 || p + BATCH >= TOTAL_PRODUCTS) {
      console.log(`    Products progress: ${Math.min(p + BATCH, TOTAL_PRODUCTS)}/${TOTAL_PRODUCTS}`);
    }
  }

  console.log('  Products seeded.');
}

module.exports = { seedProducts };
