const { faker } = require('@faker-js/faker');
const { query, batchInsert } = require('../connection');

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

async function seedWarehouses() {
  console.log('  Seeding warehouses...');
  const citiesRes = await query('SELECT id FROM cities LIMIT 100');
  const cityIds = citiesRes.rows.map(r => r.id);

  const warehouseNames = [
    'East Coast Hub','West Coast DC','Midwest Fulfillment','South Distribution',
    'North Regional','Tech Valley WH','Pacific Center','Atlantic Hub',
    'Central Logistics','Metro East','Metro West','Industrial Park DC',
    'Airport Express WH','Harbor Logistics','Mountain Distribution',
    'Southeast Hub','Northwest Center','Gulf Coast DC','Heartland WH','Border Crossing DC',
  ];

  const zoneTypes = ['RECEIVING','STORAGE','PICKING','SHIPPING','RETURNS'];

  for (let i = 0; i < 20; i++) {
    const wRes = await query(
      `INSERT INTO warehouses (code, name, city_id, address, phone, email, manager_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [
        `WH-${String(i+1).padStart(3,'0')}`,
        warehouseNames[i],
        pick(cityIds),
        faker.location.streetAddress(),
        faker.phone.number(),
        faker.internet.email(),
        faker.person.fullName(),
      ]
    );
    const whId = wRes.rows[0].id;

    for (const zt of zoneTypes) {
      const zRes = await query(
        `INSERT INTO warehouse_zones (warehouse_id, code, name, zone_type) VALUES ($1,$2,$3,$4) RETURNING id`,
        [whId, `${zt.slice(0,3)}-${String(i+1).padStart(2,'0')}`, `${zt} Zone ${i+1}`, zt]
      );
      const zoneId = zRes.rows[0].id;

      const locRows = [];
      const locsPerZone = zt === 'STORAGE' ? 200 : 50;
      for (let a = 0; a < locsPerZone; a++) {
        locRows.push({
          zone_id: zoneId,
          code: `${String.fromCharCode(65 + Math.floor(a/50))}-${String(a%50+1).padStart(2,'0')}`,
          aisle: String.fromCharCode(65 + Math.floor(a/50)),
          row_num: (a % 10) + 1,
          col_num: Math.floor(a / 10) + 1,
          level_num: rand(1, 4),
          max_weight: rand(50, 500),
        });
      }
      await batchInsert('warehouse_locations', ['zone_id','code','aisle','row_num','col_num','level_num','max_weight'], locRows, 500);
    }
  }
  console.log('  Warehouses + zones + locations done.');
}

async function seedSuppliers() {
  console.log('  Seeding suppliers...');
  const countriesRes = await query('SELECT id FROM countries');
  const cityRes = await query('SELECT id FROM cities');
  const currRes = await query('SELECT id FROM currencies');
  const countryIds = countriesRes.rows.map(r => r.id);
  const cityIds = cityRes.rows.map(r => r.id);
  const currIds = currRes.rows.map(r => r.id);

  const supplierRows = [];
  for (let i = 0; i < 500; i++) {
    supplierRows.push({
      code: `SUP-${String(i+1).padStart(5,'0')}`,
      name: faker.company.name(),
      country_id: pick(countryIds),
      city_id: pick(cityIds),
      address: faker.location.streetAddress(),
      phone: faker.phone.number(),
      email: faker.internet.email(),
      website: faker.internet.url(),
      payment_terms: pick([15, 30, 45, 60, 90]),
      currency_id: pick(currIds),
      tax_number: faker.string.alphanumeric(12).toUpperCase(),
      rating: rand(1, 5),
    });
  }
  await batchInsert('suppliers',
    ['code','name','country_id','city_id','address','phone','email','website','payment_terms','currency_id','tax_number','rating'],
    supplierRows
  );

  const suppRes = await query('SELECT id FROM suppliers');
  const supplierIds = suppRes.rows.map(r => r.id);

  console.log('  Seeding supplier contacts...');
  const contactRows = [];
  for (const sid of supplierIds) {
    const n = rand(1, 4);
    for (let i = 0; i < n; i++) {
      contactRows.push({
        supplier_id: sid,
        name: faker.person.fullName(),
        position: faker.person.jobTitle(),
        phone: faker.phone.number(),
        email: faker.internet.email(),
        is_primary: i === 0,
      });
    }
  }
  await batchInsert('supplier_contacts', ['supplier_id','name','position','phone','email','is_primary'], contactRows, 5000);

  console.log('  Seeding supplier_products...');
  const variantsRes = await query('SELECT id FROM product_variants ORDER BY random() LIMIT 40000');
  const variantIds = variantsRes.rows.map(r => r.id);

  const spRows = [];
  const seen = new Set();
  for (let i = 0; i < 100000; i++) {
    const sid = pick(supplierIds);
    const vid = pick(variantIds);
    const key = `${sid}-${vid}`;
    if (seen.has(key)) continue;
    seen.add(key);
    spRows.push({
      supplier_id: sid,
      variant_id: vid,
      supplier_sku: faker.string.alphanumeric(10).toUpperCase(),
      unit_cost: parseFloat((Math.random() * 1500 + 5).toFixed(2)),
      min_order_qty: pick([1, 5, 10, 25, 50]),
      lead_time_days: rand(3, 60),
      is_preferred: Math.random() < 0.2,
    });
  }
  await batchInsert('supplier_products',
    ['supplier_id','variant_id','supplier_sku','unit_cost','min_order_qty','lead_time_days','is_preferred'],
    spRows, 5000
  );
  console.log('  Suppliers done.');
}

async function seedPurchaseOrders() {
  console.log('  Seeding purchase orders...');
  const suppRes = await query('SELECT id FROM suppliers');
  const whRes = await query('SELECT id FROM warehouses');
  const currRes = await query("SELECT id FROM currencies WHERE code='USD'");
  const supplierIds = suppRes.rows.map(r => r.id);
  const whIds = whRes.rows.map(r => r.id);
  const currId = currRes.rows[0].id;

  const variantRes = await query('SELECT id FROM product_variants ORDER BY random() LIMIT 10000');
  const variantIds = variantRes.rows.map(r => r.id);

  const STATUSES = ['RECEIVED','RECEIVED','RECEIVED','RECEIVED','PARTIAL','CONFIRMED','CANCELLED'];

  // 2 years: Jan 2024 - Dec 2025, ~100/week = ~10,400 total
  const startDate = new Date('2024-01-01');
  const endDate = new Date('2025-12-31');
  let poCount = 0;
  let poNumber = 1;

  const PO_BATCH = 500;
  const poRows = [];

  let d = new Date(startDate);
  while (d <= endDate) {
    const ordersThisDay = rand(3, 7); // ~100/week
    for (let i = 0; i < ordersThisDay; i++) {
      const status = pick(STATUSES);
      const orderedAt = new Date(d);
      orderedAt.setHours(rand(7, 18), rand(0, 59));
      poRows.push({
        po_number: `PO-${String(poNumber++).padStart(8,'0')}`,
        supplier_id: pick(supplierIds),
        warehouse_id: pick(whIds),
        currency_id: currId,
        status,
        total_amount: parseFloat((Math.random() * 50000 + 1000).toFixed(2)),
        tax_amount: parseFloat((Math.random() * 5000).toFixed(2)),
        expected_date: new Date(d.getTime() + rand(7,30) * 86400000).toISOString().split('T')[0],
        ordered_at: orderedAt.toISOString(),
      });
    }
    d.setDate(d.getDate() + 1);
    if (poRows.length >= PO_BATCH) {
      await batchInsert('purchase_orders',
        ['po_number','supplier_id','warehouse_id','currency_id','status','total_amount','tax_amount','expected_date','ordered_at'],
        poRows.splice(0, PO_BATCH), PO_BATCH
      );
    }
  }
  if (poRows.length > 0) {
    await batchInsert('purchase_orders',
      ['po_number','supplier_id','warehouse_id','currency_id','status','total_amount','tax_amount','expected_date','ordered_at'],
      poRows, poRows.length
    );
  }

  console.log(`  ${poNumber - 1} POs created. Seeding PO items...`);
  const allPOs = await query('SELECT id FROM purchase_orders');
  const poIds = allPOs.rows.map(r => r.id);

  const poItemRows = [];
  for (const poId of poIds) {
    const numItems = rand(5, 30);
    for (let i = 0; i < numItems; i++) {
      poItemRows.push({
        po_id: poId,
        variant_id: pick(variantIds),
        qty_ordered: rand(5, 200),
        qty_received: 0,
        unit_cost: parseFloat((Math.random() * 800 + 5).toFixed(2)),
      });
      if (poItemRows.length >= 10000) {
        await batchInsert('purchase_order_items',
          ['po_id','variant_id','qty_ordered','qty_received','unit_cost'],
          poItemRows.splice(0, 10000), 10000
        );
      }
    }
  }
  if (poItemRows.length > 0) {
    await batchInsert('purchase_order_items',
      ['po_id','variant_id','qty_ordered','qty_received','unit_cost'],
      poItemRows, poItemRows.length
    );
  }

  console.log('  Seeding purchase receipts...');
  const receivedPOs = await query(`SELECT id FROM purchase_orders WHERE status IN ('RECEIVED','PARTIAL')`);
  const receivedPoIds = receivedPOs.rows.map(r => r.id);
  const locRes = await query('SELECT id FROM warehouse_locations LIMIT 5000');
  const locIds = locRes.rows.map(r => r.id);

  let receiptNum = 1;
  const receiptRows = [];
  for (const poId of receivedPoIds) {
    receiptRows.push({
      receipt_number: `REC-${String(receiptNum++).padStart(8,'0')}`,
      po_id: poId,
      warehouse_id: pick(whIds),
      status: 'COMPLETE',
    });
    if (receiptRows.length >= 5000) {
      await batchInsert('purchase_receipts',
        ['receipt_number','po_id','warehouse_id','status'],
        receiptRows.splice(0, 5000), 5000
      );
    }
  }
  if (receiptRows.length > 0) {
    await batchInsert('purchase_receipts',
      ['receipt_number','po_id','warehouse_id','status'],
      receiptRows, receiptRows.length
    );
  }

  console.log('  Seeding receipt items...');
  const allReceipts = await query('SELECT id, po_id FROM purchase_receipts LIMIT 50000');
  const recItemRows = [];
  for (const rec of allReceipts.rows) {
    const poItems = await query('SELECT id, variant_id, qty_ordered FROM purchase_order_items WHERE po_id=$1 LIMIT 10', [rec.po_id]);
    for (const item of poItems.rows) {
      recItemRows.push({
        receipt_id: rec.id,
        po_item_id: item.id,
        variant_id: item.variant_id,
        location_id: pick(locIds),
        qty_received: item.qty_ordered,
        qty_rejected: 0,
      });
      if (recItemRows.length >= 10000) {
        await batchInsert('purchase_receipt_items',
          ['receipt_id','po_item_id','variant_id','location_id','qty_received','qty_rejected'],
          recItemRows.splice(0, 10000), 10000
        );
      }
    }
  }
  if (recItemRows.length > 0) {
    await batchInsert('purchase_receipt_items',
      ['receipt_id','po_item_id','variant_id','location_id','qty_received','qty_rejected'],
      recItemRows, recItemRows.length
    );
  }
  console.log('  Purchase orders + receipts done.');
}

module.exports = { seedWarehouses, seedSuppliers, seedPurchaseOrders };
