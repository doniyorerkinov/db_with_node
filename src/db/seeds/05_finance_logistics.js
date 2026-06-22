const { faker } = require('@faker-js/faker');
const { query, batchInsert } = require('../connection');

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randFloat(min, max) { return parseFloat((Math.random() * (max - min) + min).toFixed(2)); }

async function seedFinance() {
  console.log('  Seeding payment methods...');
  const methods = [
    { code: 'VISA', name: 'Visa Card', method_type: 'CARD', fee_pct: 0.015 },
    { code: 'MASTERCARD', name: 'Mastercard', method_type: 'CARD', fee_pct: 0.015 },
    { code: 'AMEX', name: 'American Express', method_type: 'CARD', fee_pct: 0.025 },
    { code: 'PAYPAL', name: 'PayPal', method_type: 'WALLET', fee_pct: 0.029 },
    { code: 'APPLE_PAY', name: 'Apple Pay', method_type: 'WALLET', fee_pct: 0.015 },
    { code: 'GOOGLE_PAY', name: 'Google Pay', method_type: 'WALLET', fee_pct: 0.015 },
    { code: 'BANK_TRANSFER', name: 'Bank Transfer', method_type: 'BANK_TRANSFER', fee_pct: 0.005 },
    { code: 'CASH', name: 'Cash', method_type: 'CASH', fee_pct: 0 },
    { code: 'COD', name: 'Cash on Delivery', method_type: 'COD', fee_pct: 0.02 },
    { code: 'CRYPTO_BTC', name: 'Bitcoin', method_type: 'CRYPTO', fee_pct: 0.01 },
    { code: 'KLARNA', name: 'Klarna', method_type: 'WALLET', fee_pct: 0.035 },
    { code: 'AFTERPAY', name: 'Afterpay', method_type: 'WALLET', fee_pct: 0.04 },
    { code: 'WIRE', name: 'Wire Transfer', method_type: 'BANK_TRANSFER', fee_pct: 0.003 },
    { code: 'CHECK', name: 'Company Check', method_type: 'BANK_TRANSFER', fee_pct: 0 },
    { code: 'CREDIT_LINE', name: 'Credit Line', method_type: 'BANK_TRANSFER', fee_pct: 0 },
  ];
  for (const m of methods) {
    await query(
      `INSERT INTO payment_methods (code, name, method_type, fee_pct) VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
      [m.code, m.name, m.method_type, m.fee_pct]
    );
  }

  console.log('  Seeding chart of accounts...');
  const accountsData = [
    { code: '1000', name: 'Cash and Bank', account_type: 'ASSET', parent: null },
    { code: '1100', name: 'Accounts Receivable', account_type: 'ASSET', parent: '1000' },
    { code: '1200', name: 'Inventory', account_type: 'ASSET', parent: '1000' },
    { code: '1300', name: 'Prepaid Expenses', account_type: 'ASSET', parent: '1000' },
    { code: '2000', name: 'Accounts Payable', account_type: 'LIABILITY', parent: null },
    { code: '2100', name: 'Sales Tax Payable', account_type: 'LIABILITY', parent: '2000' },
    { code: '2200', name: 'Accrued Liabilities', account_type: 'LIABILITY', parent: '2000' },
    { code: '3000', name: 'Owner Equity', account_type: 'EQUITY', parent: null },
    { code: '3100', name: 'Retained Earnings', account_type: 'EQUITY', parent: '3000' },
    { code: '4000', name: 'Sales Revenue', account_type: 'REVENUE', parent: null },
    { code: '4100', name: 'Product Revenue', account_type: 'REVENUE', parent: '4000' },
    { code: '4200', name: 'Shipping Revenue', account_type: 'REVENUE', parent: '4000' },
    { code: '4300', name: 'Service Revenue', account_type: 'REVENUE', parent: '4000' },
    { code: '5000', name: 'Cost of Goods Sold', account_type: 'EXPENSE', parent: null },
    { code: '5100', name: 'Shipping Cost', account_type: 'EXPENSE', parent: '5000' },
    { code: '5200', name: 'Payment Processing Fees', account_type: 'EXPENSE', parent: '5000' },
    { code: '5300', name: 'Returns & Refunds', account_type: 'EXPENSE', parent: '5000' },
    { code: '6000', name: 'Operating Expenses', account_type: 'EXPENSE', parent: null },
    { code: '6100', name: 'Salaries', account_type: 'EXPENSE', parent: '6000' },
    { code: '6200', name: 'Rent', account_type: 'EXPENSE', parent: '6000' },
  ];
  const accCodeToId = {};
  for (const acc of accountsData) {
    const parentId = acc.parent ? accCodeToId[acc.parent] : null;
    const r = await query(
      `INSERT INTO accounts (code, name, account_type, parent_id) VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING RETURNING id`,
      [acc.code, acc.name, acc.account_type, parentId]
    );
    accCodeToId[acc.code] = r.rows[0]?.id ?? (await query('SELECT id FROM accounts WHERE code=$1', [acc.code])).rows[0].id;
  }

  const revenueAccId = accCodeToId['4100'];
  const arAccId = accCodeToId['1100'];
  const taxAccId = accCodeToId['2100'];
  const cashAccId = accCodeToId['1000'];
  const currRes = await query("SELECT id FROM currencies WHERE code='USD'");
  const currId = currRes.rows[0].id;
  const pmRes = await query('SELECT id FROM payment_methods');
  const pmIds = pmRes.rows.map(r => r.id);

  console.log('  Seeding payments + invoices (processing orders in batches)...');
  const PAGE = 30000;
  let offset = 0;
  let payCount = 0, invCount = 0;
  let payNum = 1, invNum = 1, txNum = 1;
  const PAY_STATUSES = ['CAPTURED','CAPTURED','CAPTURED','CAPTURED','AUTHORIZED','FAILED','REFUNDED'];

  while (true) {
    const ordersPage = await query(
      `SELECT id, customer_id, total_amount, subtotal, tax_amount, shipping_amount, ordered_at, status
       FROM sales_orders ORDER BY id LIMIT $1 OFFSET $2`,
      [PAGE, offset]
    );
    if (ordersPage.rows.length === 0) break;

    const payRows = [];
    const invRows = [];
    const finTxRows = [];

    for (const ord of ordersPage.rows) {
      const payStatus = ord.status === 'CANCELLED' ? 'FAILED' : pick(PAY_STATUSES);
      const paidAt = payStatus === 'CAPTURED' ? new Date(new Date(ord.ordered_at).getTime() + rand(0, 3600000)).toISOString() : null;

      // Gateway response JSON for electronic outcomes; null for failed/pending.
      const gatewayResponse = ['CAPTURED','AUTHORIZED','REFUNDED'].includes(payStatus)
        ? {
            auth_code: faker.string.alphanumeric(6).toUpperCase(),
            processor: pick(['stripe','adyen','braintree','paypal']),
            avs_result: pick(['Y','A','Z','N']),
            cvv_result: pick(['M','N','P']),
            risk_score: rand(0, 100),
          }
        : null;

      payRows.push({
        order_id: ord.id,
        payment_method_id: pick(pmIds),
        currency_id: currId,
        amount: ord.total_amount,
        status: payStatus,
        transaction_ref: faker.string.alphanumeric(24).toUpperCase(),
        gateway_response: gatewayResponse,
        paid_at: paidAt,
        created_at: ord.ordered_at,
      });

      const invStatus = ord.status === 'CANCELLED' ? 'VOID' : paidAt ? 'PAID' : 'ISSUED';
      const dueDate = new Date(new Date(ord.ordered_at).getTime() + 30 * 86400000).toISOString().split('T')[0];
      invRows.push({
        invoice_number: `INV-${String(invNum++).padStart(10,'0')}`,
        order_id: ord.id,
        customer_id: ord.customer_id,
        currency_id: currId,
        status: invStatus,
        subtotal: ord.subtotal,
        tax_amount: ord.tax_amount,
        total_amount: ord.total_amount,
        due_date: dueDate,
        issued_at: ord.ordered_at,
        paid_at: paidAt,
      });

      // Double-entry: Debit AR, Credit Revenue (+ tax). description names the posting.
      finTxRows.push(
        { account_id: arAccId, reference_type: 'invoice', reference_id: invNum - 1, entry_type: 'D', amount: ord.total_amount, currency_id: currId, description: `Accounts receivable for invoice INV-${String(invNum-1).padStart(10,'0')}`, posted_at: ord.ordered_at },
        { account_id: revenueAccId, reference_type: 'invoice', reference_id: invNum - 1, entry_type: 'C', amount: parseFloat(ord.subtotal), currency_id: currId, description: `Product revenue for invoice INV-${String(invNum-1).padStart(10,'0')}`, posted_at: ord.ordered_at },
        { account_id: taxAccId, reference_type: 'invoice', reference_id: invNum - 1, entry_type: 'C', amount: parseFloat(ord.tax_amount), currency_id: currId, description: `Sales tax payable for invoice INV-${String(invNum-1).padStart(10,'0')}`, posted_at: ord.ordered_at }
      );
      if (payStatus === 'CAPTURED') {
        finTxRows.push(
          { account_id: cashAccId, reference_type: 'payment', reference_id: payNum, entry_type: 'D', amount: ord.total_amount, currency_id: currId, description: `Cash received for order ${ord.id}`, posted_at: paidAt || ord.ordered_at },
          { account_id: arAccId, reference_type: 'payment', reference_id: payNum, entry_type: 'C', amount: ord.total_amount, currency_id: currId, description: `AR settlement for order ${ord.id}`, posted_at: paidAt || ord.ordered_at }
        );
      }
      payNum++;
    }

    await batchInsert('payments',
      ['order_id','payment_method_id','currency_id','amount','status','transaction_ref','gateway_response','paid_at','created_at'],
      payRows, payRows.length
    );
    await batchInsert('invoices',
      ['invoice_number','order_id','customer_id','currency_id','status','subtotal','tax_amount','total_amount','due_date','issued_at','paid_at'],
      invRows, invRows.length
    );
    await batchInsert('financial_transactions',
      ['account_id','reference_type','reference_id','entry_type','amount','currency_id','description','posted_at'],
      finTxRows, 10000
    );

    payCount += payRows.length;
    invCount += invRows.length;
    if (payCount % 300000 === 0) console.log(`    Payments: ${payCount}, Invoices: ${invCount}`);
    offset += PAGE;
  }

  console.log(`  ${payCount} payments, ${invCount} invoices done.`);
  console.log('  Seeding credit notes for returns...');
  const invRes = await query('SELECT id, order_id, customer_id FROM invoices LIMIT 1000000');
  const invByOrder = Object.fromEntries(invRes.rows.map(r => [r.order_id, { id: r.id, custId: r.customer_id }]));
  const returnsRes = await query('SELECT id, order_id, total_refund FROM sales_returns');
  const creditRows = [];
  let creditNum = 1;
  for (const ret of returnsRes.rows) {
    const inv = invByOrder[ret.order_id];
    if (!inv) continue;
    creditRows.push({
      credit_number: `CRN-${String(creditNum++).padStart(8,'0')}`,
      invoice_id: inv.id,
      return_id: ret.id,
      customer_id: inv.custId,
      amount: ret.total_refund,
      reason: 'Return refund',
      status: 'ISSUED',
    });
    if (creditRows.length >= 5000) {
      await batchInsert('credit_notes', ['credit_number','invoice_id','return_id','customer_id','amount','reason','status'], creditRows.splice(0, 5000), 5000);
    }
  }
  if (creditRows.length > 0) {
    await batchInsert('credit_notes', ['credit_number','invoice_id','return_id','customer_id','amount','reason','status'], creditRows, creditRows.length);
  }
  console.log('  Finance done.');
}

async function seedLogistics() {
  console.log('  Seeding carriers + shipping methods...');
  const carriers = [
    'FedEx','UPS','DHL','USPS','Amazon Logistics','OnTrac','LaserShip',
    'Purolator','Canada Post','Royal Mail','DPD','Hermes','GLS','TNT','DB Schenker',
    'Maersk','SF Express','J&T Express','Ninja Van','Aramex',
    'Blue Dart','Ekart','Delhivery','XpressBees','Shadowfax',
    'Australia Post','Sendle','CouriersPlease','StarTrack',
    'Yodel','Evri','Parcelforce','DX Delivery',
  ];
  for (const name of carriers) {
    const domain = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    await query(
      `INSERT INTO carriers (code, name, website, phone) VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
      [name.toUpperCase().replace(/\s+/g,'_').substring(0,20), name, `https://www.${domain}.com`, faker.phone.number()]
    );
  }
  const carrierRes = await query('SELECT id FROM carriers');
  const carrierIds = carrierRes.rows.map(r => r.id);

  const methodTypes = ['STANDARD','EXPRESS','OVERNIGHT','ECONOMY','SAME_DAY','FREIGHT'];
  for (let i = 0; i < 50; i++) {
    const carrierId = pick(carrierIds);
    const type = pick(methodTypes);
    await query(
      `INSERT INTO shipping_methods (carrier_id, code, name, delivery_days_min, delivery_days_max, base_cost, cost_per_kg)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (code) DO NOTHING`,
      [carrierId, `METHOD-${String(i+1).padStart(3,'0')}`, `${type} Shipping ${i+1}`,
       type === 'OVERNIGHT' ? 1 : type === 'EXPRESS' ? 2 : type === 'SAME_DAY' ? 0 : rand(3,10),
       type === 'OVERNIGHT' ? 1 : type === 'EXPRESS' ? 3 : type === 'SAME_DAY' ? 0 : rand(5,14),
       randFloat(0, 30), randFloat(0.5, 5)]
    );
  }

  console.log('  Seeding shipments...');
  const smRes = await query('SELECT id FROM shipping_methods');
  const smIds = smRes.rows.map(r => r.id);
  const whRes = await query('SELECT id FROM warehouses');
  const whIds = whRes.rows.map(r => r.id);

  const SHIP_STATUSES = ['DELIVERED','DELIVERED','DELIVERED','DISPATCHED','IN_TRANSIT','OUT_FOR_DELIVERY','FAILED'];

  const PAGE = 30000;
  let offset = 0;
  let shipCount = 0;
  let shipNum = 1;

  while (true) {
    const ordersPage = await query(
      `SELECT id, warehouse_id, ordered_at, status FROM sales_orders
       WHERE status NOT IN ('PENDING','CANCELLED') ORDER BY id LIMIT $1 OFFSET $2`,
      [PAGE, offset]
    );
    if (ordersPage.rows.length === 0) break;

    const shipRows = [];
    for (const ord of ordersPage.rows) {
      const shipStatus = ord.status === 'DELIVERED' ? 'DELIVERED' : ord.status === 'SHIPPED' ? 'DISPATCHED' : pick(SHIP_STATUSES);
      const ordDate = new Date(ord.ordered_at);
      const dispatchDate = new Date(ordDate.getTime() + rand(1, 3) * 86400000);
      const delivDate = shipStatus === 'DELIVERED' ? new Date(dispatchDate.getTime() + rand(1, 7) * 86400000) : null;

      shipRows.push({
        shipment_number: `SHP-${String(shipNum++).padStart(10,'0')}`,
        order_id: ord.id,
        warehouse_id: ord.warehouse_id || pick(whIds),
        carrier_id: pick(carrierIds),
        shipping_method_id: pick(smIds),
        tracking_number: faker.string.alphanumeric(16).toUpperCase(),
        status: shipStatus,
        weight_kg: randFloat(0.1, 20),
        shipping_cost: randFloat(0, 30),
        estimated_delivery: new Date(dispatchDate.getTime() + rand(2, 10) * 86400000).toISOString().split('T')[0],
        actual_delivery: delivDate ? delivDate.toISOString() : null,
        created_at: dispatchDate.toISOString(),
      });
    }

    await batchInsert('shipments',
      ['shipment_number','order_id','warehouse_id','carrier_id','shipping_method_id','tracking_number','status','weight_kg','shipping_cost','estimated_delivery','actual_delivery','created_at'],
      shipRows, shipRows.length
    );
    shipCount += shipRows.length;
    if (shipCount % 200000 === 0) console.log(`    Shipments: ${shipCount}`);
    offset += PAGE;
  }

  console.log(`  ${shipCount} shipments done. Seeding tracking events...`);
  const TRACKING_EVENTS = [
    'Order picked up','In transit','Arrived at sorting facility','Departed sorting facility',
    'Out for delivery','Delivery attempted','Delivered','Exception - address not found',
    'Customs clearance','Package damaged - reshipping',
  ];

  let trackOffset = 0;
  let trackCount = 0;
  while (true) {
    const shipsPage = await query(
      `SELECT id, status, created_at FROM shipments ORDER BY id LIMIT 20000 OFFSET $1`,
      [trackOffset]
    );
    if (shipsPage.rows.length === 0) break;

    const trackRows = [];
    for (const ship of shipsPage.rows) {
      const numEvents = ship.status === 'DELIVERED' ? rand(4, 8) : rand(1, 4);
      let eventTime = new Date(ship.created_at);
      for (let e = 0; e < numEvents; e++) {
        eventTime = new Date(eventTime.getTime() + rand(2, 24) * 3600000);
        trackRows.push({
          shipment_id: ship.id,
          status: TRACKING_EVENTS[Math.min(e, TRACKING_EVENTS.length - 1)],
          location: faker.location.city() + ', ' + faker.location.state({ abbreviated: true }),
          description: faker.helpers.arrayElement(TRACKING_EVENTS),
          recorded_at: eventTime.toISOString(),
        });
      }
    }
    await batchInsert('shipment_tracking', ['shipment_id','status','location','description','recorded_at'], trackRows, 10000);
    trackCount += trackRows.length;
    if (trackCount % 1000000 === 0) console.log(`    Tracking events: ${trackCount}`);
    trackOffset += 20000;
  }
  console.log(`  ${trackCount} tracking events done.`);
}

// One invoice line per sales_order_item (mirrors the order). Pages to stay memory-safe.
async function seedInvoiceItems() {
  console.log('  Seeding invoice_items (mirrors order lines)...');
  const PAGE = 20000;
  let offset = 0, total = 0;
  const itemRows = [];
  while (true) {
    const invPage = await query(
      `SELECT id, order_id FROM invoices ORDER BY id LIMIT $1 OFFSET $2`,
      [PAGE, offset]
    );
    if (invPage.rows.length === 0) break;

    const orderIds = invPage.rows.map(r => r.order_id);
    const soiRes = await query(
      `SELECT order_id, id, variant_id, qty, unit_price, tax_amount, line_total
       FROM sales_order_items WHERE order_id = ANY($1)`,
      [orderIds]
    );
    const byOrder = {};
    for (const it of soiRes.rows) (byOrder[it.order_id] ||= []).push(it);

    for (const inv of invPage.rows) {
      for (const it of (byOrder[inv.order_id] || [])) {
        const gross = parseFloat(it.unit_price) * it.qty;
        itemRows.push({
          invoice_id: inv.id,
          order_item_id: it.id,
          variant_id: it.variant_id,
          description: `SKU variant #${it.variant_id} — qty ${it.qty}`,
          qty: it.qty,
          unit_price: it.unit_price,
          tax_rate: 0.0850,
          tax_amount: it.tax_amount,
          line_total: it.line_total,
        });
        if (itemRows.length >= 10000) {
          await batchInsert('invoice_items',
            ['invoice_id','order_item_id','variant_id','description','qty','unit_price','tax_rate','tax_amount','line_total'],
            itemRows.splice(0, 10000), 10000
          );
          total += 10000;
          if (total % 1000000 === 0) console.log(`    Invoice items: ${total}`);
        }
      }
    }
    offset += PAGE;
  }
  if (itemRows.length > 0) {
    await batchInsert('invoice_items',
      ['invoice_id','order_item_id','variant_id','description','qty','unit_price','tax_rate','tax_amount','line_total'],
      itemRows, itemRows.length
    );
    total += itemRows.length;
  }
  console.log(`  ${total} invoice items done.`);
}

// One shipment_item per order line for each shipment. Pages over shipments.
async function seedShipmentItems() {
  console.log('  Seeding shipment_items (mirrors shipped order lines)...');
  const PAGE = 20000;
  let offset = 0, total = 0;
  const itemRows = [];
  while (true) {
    const shipPage = await query(
      `SELECT id, order_id FROM shipments ORDER BY id LIMIT $1 OFFSET $2`,
      [PAGE, offset]
    );
    if (shipPage.rows.length === 0) break;

    const orderIds = shipPage.rows.map(r => r.order_id);
    const soiRes = await query(
      `SELECT order_id, id, variant_id, qty FROM sales_order_items WHERE order_id = ANY($1)`,
      [orderIds]
    );
    const byOrder = {};
    for (const it of soiRes.rows) (byOrder[it.order_id] ||= []).push(it);

    for (const ship of shipPage.rows) {
      for (const it of (byOrder[ship.order_id] || [])) {
        itemRows.push({
          shipment_id: ship.id,
          order_item_id: it.id,
          variant_id: it.variant_id,
          qty: it.qty,
        });
        if (itemRows.length >= 10000) {
          await batchInsert('shipment_items',
            ['shipment_id','order_item_id','variant_id','qty'],
            itemRows.splice(0, 10000), 10000
          );
          total += 10000;
          if (total % 1000000 === 0) console.log(`    Shipment items: ${total}`);
        }
      }
    }
    offset += PAGE;
  }
  if (itemRows.length > 0) {
    await batchInsert('shipment_items',
      ['shipment_id','order_item_id','variant_id','qty'],
      itemRows, itemRows.length
    );
    total += itemRows.length;
  }
  console.log(`  ${total} shipment items done.`);
}

module.exports = { seedFinance, seedLogistics, seedInvoiceItems, seedShipmentItems };
