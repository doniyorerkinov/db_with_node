const { faker } = require('@faker-js/faker');
const { query, batchInsert } = require('../connection');

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randFloat(min, max, decimals = 2) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

async function seedCustomers() {
  console.log('  Seeding customer segments...');
  const segments = [
    { name: 'Retail', description: 'Regular retail customers', discount_pct: 0 },
    { name: 'VIP', description: 'High-value repeat customers', discount_pct: 5 },
    { name: 'B2B Small', description: 'Small business accounts', discount_pct: 3 },
    { name: 'B2B Enterprise', description: 'Large enterprise accounts', discount_pct: 10 },
    { name: 'Government', description: 'Government institutions', discount_pct: 8 },
    { name: 'Education', description: 'Schools and universities', discount_pct: 12 },
    { name: 'Reseller', description: 'Authorized resellers', discount_pct: 15 },
    { name: 'New Customer', description: 'First-time buyers', discount_pct: 0 },
    { name: 'Loyalty Gold', description: 'Gold tier loyalty', discount_pct: 7 },
    { name: 'Loyalty Platinum', description: 'Platinum tier loyalty', discount_pct: 10 },
  ];
  for (const seg of segments) {
    await query(
      `INSERT INTO customer_segments (name, description, discount_pct) VALUES ($1,$2,$3) ON CONFLICT (name) DO NOTHING`,
      [seg.name, seg.description, seg.discount_pct]
    );
  }
  const segRes = await query('SELECT id FROM customer_segments');
  const segIds = segRes.rows.map(r => r.id);

  console.log('  Seeding 237,500 customers...');
  const countryRes = await query('SELECT id FROM countries');
  const cityRes = await query('SELECT id FROM cities');
  const countryIds = countryRes.rows.map(r => r.id);
  const cityIds = cityRes.rows.map(r => r.id);

  const TOTAL = 237500;
  const BATCH = 5000;
  let inserted = 0;

  // Simulate 2 years of signups: Jan 2024 = 200/day, Dec 2025 = 350/day
  const startDate = new Date('2024-01-01');
  const endDate = new Date('2025-12-31');
  const totalDays = Math.ceil((endDate - startDate) / 86400000);
  const customerRows = [];

  for (let day = 0; day < totalDays; day++) {
    const progress = day / totalDays;
    const signupsToday = Math.floor(200 + progress * 150 + rand(0, 20));
    const currentDate = new Date(startDate.getTime() + day * 86400000);

    for (let i = 0; i < signupsToday; i++) {
      const isBusiness = Math.random() < 0.25;
      customerRows.push({
        segment_id: pick(segIds),
        first_name: faker.person.firstName(),
        last_name: faker.person.lastName(),
        email: faker.internet.email() + faker.string.alphanumeric(4),
        phone: faker.phone.number(),
        company_name: isBusiness ? faker.company.name() : null,
        tax_number: isBusiness ? faker.string.alphanumeric(11).toUpperCase() : null,
        birth_date: isBusiness ? null : faker.date.birthdate({ min: 18, max: 75, mode: 'age' }).toISOString().split('T')[0],
        gender: pick(['M', 'F', 'O', null]),
        is_business: isBusiness,
        email_verified: Math.random() < 0.85,
        created_at: currentDate.toISOString(),
      });

      if (customerRows.length >= BATCH) {
        await batchInsert('customers',
          ['segment_id','first_name','last_name','email','phone','company_name','tax_number','birth_date','gender','is_business','email_verified','created_at'],
          customerRows.splice(0, BATCH), BATCH
        );
        inserted += BATCH;
        if (inserted % 50000 === 0) console.log(`    Customers: ${inserted}/${TOTAL}`);
      }
    }
  }
  if (customerRows.length > 0) {
    await batchInsert('customers',
      ['segment_id','first_name','last_name','email','phone','company_name','tax_number','birth_date','gender','is_business','email_verified','created_at'],
      customerRows, customerRows.length
    );
  }

  console.log('  Seeding customer addresses...');
  const allCustomers = await query('SELECT id FROM customers');
  const custIds = allCustomers.rows.map(r => r.id);
  const LABELS = ['Home','Work','Other'];

  const addrRows = [];
  for (const cid of custIds) {
    const numAddr = rand(1, 3);
    for (let i = 0; i < numAddr; i++) {
      addrRows.push({
        customer_id: cid,
        label: pick(LABELS),
        full_name: faker.person.fullName(),
        phone: faker.phone.number(),
        address_line1: faker.location.streetAddress(),
        address_line2: Math.random() < 0.3 ? faker.location.secondaryAddress() : null,
        city_id: pick(cityIds),
        postal_code: faker.location.zipCode(),
        country_id: pick(countryIds),
        is_default: i === 0,
      });
      if (addrRows.length >= 10000) {
        await batchInsert('customer_addresses',
          ['customer_id','label','full_name','phone','address_line1','address_line2','city_id','postal_code','country_id','is_default'],
          addrRows.splice(0, 10000), 10000
        );
      }
    }
  }
  if (addrRows.length > 0) {
    await batchInsert('customer_addresses',
      ['customer_id','label','full_name','phone','address_line1','address_line2','city_id','postal_code','country_id','is_default'],
      addrRows, addrRows.length
    );
  }
  console.log('  Customers done.');
}

async function seedSalesSetup() {
  console.log('  Seeding sales channels...');
  const channels = [
    { code: 'WEB', name: 'Website', channel_type: 'ONLINE' },
    { code: 'APP', name: 'Mobile App', channel_type: 'ONLINE' },
    { code: 'STORE_1', name: 'Store - Downtown', channel_type: 'STORE' },
    { code: 'STORE_2', name: 'Store - Mall', channel_type: 'STORE' },
    { code: 'STORE_3', name: 'Store - Airport', channel_type: 'STORE' },
    { code: 'B2B', name: 'B2B Direct', channel_type: 'B2B' },
    { code: 'AMZN', name: 'Amazon Marketplace', channel_type: 'MARKETPLACE' },
    { code: 'EBAY', name: 'eBay', channel_type: 'MARKETPLACE' },
    { code: 'PHONE', name: 'Phone Sales', channel_type: 'PHONE' },
    { code: 'EDU', name: 'Education Portal', channel_type: 'B2B' },
  ];
  for (const c of channels) {
    await query(
      `INSERT INTO sales_channels (code, name, channel_type) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING`,
      [c.code, c.name, c.channel_type]
    );
  }

  console.log('  Seeding price lists...');
  const currRes = await query("SELECT id FROM currencies WHERE code='USD'");
  const usdId = currRes.rows[0].id;
  const priceLists = [
    { name: 'Retail USD', is_default: true, valid_to: null },                 // open-ended (current)
    { name: 'Wholesale USD', is_default: false, valid_to: null },             // open-ended
    { name: 'B2B Partner USD', is_default: false, valid_to: null },           // open-ended
    { name: 'Education Discount', is_default: false, valid_to: '2025-08-31' }, // back-to-school contract
    { name: 'Government Pricing', is_default: false, valid_to: '2025-12-31' }, // annual contract
  ];
  for (const pl of priceLists) {
    await query(
      `INSERT INTO price_lists (name, currency_id, is_default, valid_from, valid_to) VALUES ($1,$2,$3,'2024-01-01',$4) ON CONFLICT (name) DO NOTHING`,
      [pl.name, usdId, pl.is_default, pl.valid_to]
    );
  }

  console.log('  Seeding price list items (500k rows)...');
  const plRes = await query('SELECT id FROM price_lists');
  const plIds = plRes.rows.map(r => r.id);
  const varRes = await query('SELECT id, price_modifier FROM product_variants');
  const variants = varRes.rows;
  const prodRes = await query('SELECT id, base_price FROM products');
  const prodPriceMap = Object.fromEntries(prodRes.rows.map(r => [r.id, parseFloat(r.base_price)]));
  const varToProd = await query('SELECT id, product_id FROM product_variants');
  const varProdMap = Object.fromEntries(varToProd.rows.map(r => [r.id, r.product_id]));

  const plItemRows = [];
  for (const plId of plIds) {
    const multiplier = plId === plIds[0] ? 1.0 : plId === plIds[1] ? 0.85 : plId === plIds[2] ? 0.80 : plId === plIds[3] ? 0.75 : 0.78;
    for (const v of variants) {
      const baseProd = prodPriceMap[varProdMap[v.id]] || 100;
      const price = Math.max(1, parseFloat(((baseProd + parseFloat(v.price_modifier || 0)) * multiplier).toFixed(2)));
      plItemRows.push({ price_list_id: plId, variant_id: v.id, price, min_qty: 1 });
      if (plItemRows.length >= 10000) {
        await batchInsert('price_list_items', ['price_list_id','variant_id','price','min_qty'], plItemRows.splice(0, 10000), 10000);
      }
    }
  }
  if (plItemRows.length > 0) {
    await batchInsert('price_list_items', ['price_list_id','variant_id','price','min_qty'], plItemRows, plItemRows.length);
  }

  console.log('  Seeding discounts...');
  const discTypes = ['PERCENT','FIXED','FREE_SHIPPING'];
  const discRows = [];
  for (let i = 0; i < 4000; i++) {
    const type = pick(discTypes);
    const start = faker.date.between({ from: '2024-01-01', to: '2025-12-01' });
    const end = new Date(start.getTime() + rand(7, 90) * 86400000);
    discRows.push({
      code: Math.random() < 0.7 ? `DISC${faker.string.alphanumeric(8).toUpperCase()}` : null,
      name: faker.commerce.productAdjective() + ' ' + pick(['Sale','Deal','Promo','Offer','Event']),
      discount_type: type,
      value: type === 'PERCENT' ? rand(5, 30) : type === 'FIXED' ? rand(10, 200) : 1,
      min_order_amount: Math.random() < 0.5 ? rand(50, 500) : null,
      max_uses: Math.random() < 0.6 ? rand(100, 10000) : null,
      is_active: Math.random() < 0.7,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
    });
  }
  await batchInsert('discounts', ['code','name','discount_type','value','min_order_amount','max_uses','is_active','starts_at','ends_at'], discRows, 1000);
  console.log('  Sales setup done.');
}

async function seedSalesOrders() {
  console.log('  Seeding 1,569,000 sales orders + items...');
  const custRes = await query('SELECT id, created_at FROM customers ORDER BY created_at');
  const customers = custRes.rows;
  const channelRes = await query('SELECT id FROM sales_channels');
  const channelIds = channelRes.rows.map(r => r.id);
  const whRes = await query('SELECT id FROM warehouses');
  const whIds = whRes.rows.map(r => r.id);
  const currRes = await query("SELECT id FROM currencies WHERE code='USD'");
  const currId = currRes.rows[0].id;
  const plRes = await query("SELECT id FROM price_lists WHERE is_default=true LIMIT 1");
  const plId = plRes.rows[0].id;
  const discRes = await query('SELECT id FROM discounts WHERE is_active=true LIMIT 200');
  const discIds = [null, ...discRes.rows.map(r => r.id)];
  const addrRes = await query('SELECT id, customer_id FROM customer_addresses');
  const addrByCust = {};
  for (const a of addrRes.rows) {
    if (!addrByCust[a.customer_id]) addrByCust[a.customer_id] = [];
    addrByCust[a.customer_id].push(a.id);
  }
  const varRes = await query('SELECT id FROM product_variants ORDER BY random() LIMIT 20000');
  const variantIds = varRes.rows.map(r => r.id);

  const startDate = new Date('2024-01-01');
  const endDate = new Date('2025-12-31');
  const totalDays = Math.ceil((endDate - startDate) / 86400000);

  const ORDER_STATUSES = ['DELIVERED','DELIVERED','DELIVERED','DELIVERED','SHIPPED','PROCESSING','CONFIRMED','CANCELLED','RETURNED'];

  let orderNumber = 1;
  let totalOrders = 0;
  const ORDER_BATCH = 1000;
  const orderRows = [];
  const orderItemRows = [];

  // Map customer signup dates for eligibility
  const custSignupMap = {};
  for (const c of customers) {
    custSignupMap[c.id] = new Date(c.created_at);
  }
  const custIdArr = customers.map(c => c.id);

  for (let day = 0; day < totalDays; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const progress = day / totalDays;
    const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;
    const isBlackFriday = currentDate.getMonth() === 10 && currentDate.getDate() >= 24 && currentDate.getDate() <= 30;
    const isXmas = currentDate.getMonth() === 11 && currentDate.getDate() >= 15;
    const isJanSlump = currentDate.getMonth() === 0 && currentDate.getDate() <= 15;

    let baseOrders = Math.floor(1500 + progress * 1300);
    if (isWeekend) baseOrders = Math.floor(baseOrders * 1.3);
    if (isBlackFriday) baseOrders = Math.floor(baseOrders * 2.8);
    if (isXmas) baseOrders = Math.floor(baseOrders * 1.5);
    if (isJanSlump) baseOrders = Math.floor(baseOrders * 0.6);
    baseOrders += rand(-50, 50);

    for (let i = 0; i < baseOrders; i++) {
      // Pick customer who has already signed up
      const maxCustIdx = Math.min(Math.floor((day / totalDays) * custIdArr.length) + 500, custIdArr.length - 1);
      const custId = custIdArr[rand(0, maxCustIdx)];
      const custAddrs = addrByCust[custId] || [null];
      const addrId = pick(custAddrs);
      const status = pick(ORDER_STATUSES);
      const orderedAt = new Date(currentDate);
      orderedAt.setHours(rand(6, 23), rand(0, 59), rand(0, 59));

      // Lifecycle timestamps derived from status (NULL until that stage is reached).
      const t0 = orderedAt.getTime();
      const past = (s) => ['CONFIRMED','PROCESSING','SHIPPED','DELIVERED','RETURNED'].includes(s);
      const confirmedAt = past(status) || (status === 'CANCELLED' && Math.random() < 0.5)
        ? new Date(t0 + rand(1, 12) * 3600000) : null;
      const shippedAt = ['SHIPPED','DELIVERED','RETURNED'].includes(status)
        ? new Date(t0 + rand(1, 3) * 86400000) : null;
      const deliveredAt = ['DELIVERED','RETURNED'].includes(status)
        ? new Date((shippedAt ? shippedAt.getTime() : t0) + rand(1, 7) * 86400000) : null;
      const cancelledAt = status === 'CANCELLED'
        ? new Date(t0 + rand(2, 48) * 3600000) : null;

      const subtotal = randFloat(20, 5000);
      const discAmt = Math.random() < 0.3 ? randFloat(0, subtotal * 0.3) : 0;
      const taxAmt = parseFloat(((subtotal - discAmt) * 0.085).toFixed(2));
      const shipAmt = Math.random() < 0.6 ? 0 : randFloat(5, 30);
      const total = parseFloat((subtotal - discAmt + taxAmt + shipAmt).toFixed(2));

      orderRows.push({
        order_number: `ORD-${String(orderNumber++).padStart(10,'0')}`,
        customer_id: custId,
        channel_id: pick(channelIds),
        price_list_id: plId,
        discount_id: pick(discIds),
        billing_address_id: addrId,
        shipping_address_id: addrId,
        warehouse_id: pick(whIds),
        currency_id: currId,
        status,
        subtotal,
        discount_amount: parseFloat(discAmt.toFixed(2)),
        tax_amount: taxAmt,
        shipping_amount: shipAmt,
        total_amount: total,
        notes: Math.random() < 0.12 ? pick(['Gift - no receipt please','Leave with neighbour','Call before delivery','Corporate purchase order','Repeat order','Priority handling requested']) : null,
        ordered_at: orderedAt.toISOString(),
        confirmed_at: confirmedAt ? confirmedAt.toISOString() : null,
        shipped_at: shippedAt ? shippedAt.toISOString() : null,
        delivered_at: deliveredAt ? deliveredAt.toISOString() : null,
        cancelled_at: cancelledAt ? cancelledAt.toISOString() : null,
      });

      if (orderRows.length >= ORDER_BATCH) {
        await batchInsert('sales_orders',
          ['order_number','customer_id','channel_id','price_list_id','discount_id','billing_address_id','shipping_address_id','warehouse_id','currency_id','status','subtotal','discount_amount','tax_amount','shipping_amount','total_amount','notes','ordered_at','confirmed_at','shipped_at','delivered_at','cancelled_at'],
          orderRows.splice(0, ORDER_BATCH), ORDER_BATCH
        );
        totalOrders += ORDER_BATCH;
        if (totalOrders % 100000 === 0) console.log(`    Orders: ${totalOrders}`);
      }
    }
  }
  if (orderRows.length > 0) {
    await batchInsert('sales_orders',
      ['order_number','customer_id','channel_id','price_list_id','discount_id','billing_address_id','shipping_address_id','warehouse_id','currency_id','status','subtotal','discount_amount','tax_amount','shipping_amount','total_amount','notes','ordered_at','confirmed_at','shipped_at','delivered_at','cancelled_at'],
      orderRows, orderRows.length
    );
    totalOrders += orderRows.length;
  }
  console.log(`  ${totalOrders} orders created. Seeding order items...`);

  // Seed items in chunks of 50k orders at a time
  const PAGE = 50000;
  let offset = 0;
  let totalItems = 0;
  while (true) {
    const ordersPage = await query(
      `SELECT id, subtotal FROM sales_orders ORDER BY id LIMIT $1 OFFSET $2`,
      [PAGE, offset]
    );
    if (ordersPage.rows.length === 0) break;

    for (const ord of ordersPage.rows) {
      const numItems = rand(1, 6);
      for (let i = 0; i < numItems; i++) {
        const unitPrice = randFloat(5, parseFloat(ord.subtotal) / numItems * 1.5);
        const qty = rand(1, 5);
        orderItemRows.push({
          order_id: ord.id,
          variant_id: pick(variantIds),
          qty,
          unit_price: unitPrice,
          discount_amount: Math.random() < 0.2 ? randFloat(0, unitPrice * qty * 0.2) : 0,
          tax_amount: parseFloat((unitPrice * qty * 0.085).toFixed(2)),
          notes: Math.random() < 0.12 ? pick(['Gift wrap requested','Leave at door','Fragile - handle with care','Customer requested expedite']) : null,
        });
      }
      if (orderItemRows.length >= 10000) {
        await batchInsert('sales_order_items',
          ['order_id','variant_id','qty','unit_price','discount_amount','tax_amount','notes'],
          orderItemRows.splice(0, 10000), 10000
        );
        totalItems += 10000;
        if (totalItems % 500000 === 0) console.log(`    Order items: ${totalItems}`);
      }
    }
    offset += PAGE;
  }
  if (orderItemRows.length > 0) {
    await batchInsert('sales_order_items',
      ['order_id','variant_id','qty','unit_price','discount_amount','tax_amount','notes'],
      orderItemRows, orderItemRows.length
    );
  }
  console.log(`  Order items done. Seeding returns...`);

  const returnableOrders = await query(
    `SELECT id, customer_id FROM sales_orders WHERE status IN ('DELIVERED','RETURNED') ORDER BY random() LIMIT 58000`
  );
  const RETURN_REASONS = ['DEFECTIVE','WRONG_ITEM','NOT_AS_DESCRIBED','CHANGED_MIND','DAMAGED_IN_TRANSIT','BETTER_PRICE_FOUND'];
  const returnRows = [];
  let retNum = 1;
  for (const ord of returnableOrders.rows) {
    if (Math.random() > 0.037) continue;
    const status = pick(['APPROVED','RECEIVED','REFUNDED','REQUESTED']);
    // Resolved (terminal) statuses get a resolved_at; open ones stay NULL.
    const resolvedAt = ['RECEIVED','REFUNDED','REJECTED'].includes(status)
      ? faker.date.between({ from: '2024-02-01', to: '2025-12-31' }).toISOString() : null;
    returnRows.push({
      return_number: `RET-${String(retNum++).padStart(8,'0')}`,
      order_id: ord.id,
      customer_id: ord.customer_id,
      status,
      reason: pick(RETURN_REASONS),
      total_refund: randFloat(10, 500),
      notes: Math.random() < 0.5 ? faker.lorem.sentence() : null,
      resolved_at: resolvedAt,
    });
    if (returnRows.length >= 2000) {
      await batchInsert('sales_returns',
        ['return_number','order_id','customer_id','status','reason','total_refund','notes','resolved_at'],
        returnRows.splice(0, 2000), 2000
      );
    }
  }
  if (returnRows.length > 0) {
    await batchInsert('sales_returns',
      ['return_number','order_id','customer_id','status','reason','total_refund','notes','resolved_at'],
      returnRows, returnRows.length
    );
  }

  const allReturns = await query('SELECT id, order_id FROM sales_returns');
  const retItemRows = [];
  for (const ret of allReturns.rows) {
    const items = await query('SELECT id, variant_id, unit_price FROM sales_order_items WHERE order_id=$1 LIMIT 3', [ret.order_id]);
    for (const item of items.rows) {
      const qtyRet = rand(1, 2);
      retItemRows.push({
        return_id: ret.id,
        order_item_id: item.id,
        variant_id: item.variant_id,
        qty_returned: qtyRet,
        condition: pick(['GOOD','GOOD','DAMAGED','UNSELLABLE']),
        refund_amount: parseFloat((parseFloat(item.unit_price) * qtyRet).toFixed(2)),
      });
    }
    if (retItemRows.length >= 5000) {
      await batchInsert('sales_return_items',
        ['return_id','order_item_id','variant_id','qty_returned','condition','refund_amount'],
        retItemRows.splice(0, 5000), 5000
      );
    }
  }
  if (retItemRows.length > 0) {
    await batchInsert('sales_return_items',
      ['return_id','order_item_id','variant_id','qty_returned','condition','refund_amount'],
      retItemRows, retItemRows.length
    );
  }
  console.log('  Sales orders, items, returns done.');
}

module.exports = { seedCustomers, seedSalesSetup, seedSalesOrders };
