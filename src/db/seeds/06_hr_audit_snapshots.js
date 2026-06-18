const { faker } = require('@faker-js/faker');
const { query, batchInsert } = require('../connection');

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randFloat(min, max) { return parseFloat((Math.random() * (max - min) + min).toFixed(2)); }

async function seedHR() {
  console.log('  Seeding departments + positions...');
  const departments = [
    { name: 'Executive', code: 'EXEC', parent: null },
    { name: 'Sales', code: 'SALES', parent: 'EXEC' },
    { name: 'Operations', code: 'OPS', parent: 'EXEC' },
    { name: 'Warehouse', code: 'WH', parent: 'OPS' },
    { name: 'Logistics', code: 'LOG', parent: 'OPS' },
    { name: 'Finance', code: 'FIN', parent: 'EXEC' },
    { name: 'Accounting', code: 'ACCT', parent: 'FIN' },
    { name: 'IT', code: 'IT', parent: 'EXEC' },
    { name: 'HR', code: 'HR', parent: 'EXEC' },
    { name: 'Marketing', code: 'MKT', parent: 'EXEC' },
    { name: 'Customer Service', code: 'CS', parent: 'SALES' },
    { name: 'Procurement', code: 'PROC', parent: 'OPS' },
    { name: 'Quality Control', code: 'QC', parent: 'OPS' },
    { name: 'Security', code: 'SEC', parent: 'OPS' },
    { name: 'Maintenance', code: 'MAINT', parent: 'OPS' },
  ];
  const deptCodeToId = {};
  for (const dept of departments) {
    const parentId = dept.parent ? deptCodeToId[dept.parent] : null;
    const r = await query(
      `INSERT INTO departments (name, code, parent_id) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING RETURNING id`,
      [dept.name, dept.code, parentId]
    );
    deptCodeToId[dept.code] = r.rows[0]?.id ?? (await query('SELECT id FROM departments WHERE code=$1', [dept.code])).rows[0].id;
  }
  const deptIds = Object.values(deptCodeToId);

  const POSITIONS = [
    'CEO','CTO','CFO','COO','VP Sales','VP Operations','Regional Manager','Department Head',
    'Team Lead','Senior Analyst','Analyst','Associate','Coordinator','Specialist',
    'Warehouse Manager','Warehouse Supervisor','Picker','Packer','Forklift Operator',
    'Logistics Coordinator','Shipping Clerk','Receiving Clerk','Inventory Manager',
    'Sales Manager','Sales Executive','Account Manager','Customer Service Rep',
    'IT Manager','System Administrator','Software Developer','Network Engineer',
    'Finance Manager','Accountant','Bookkeeper','Payroll Specialist',
    'HR Manager','Recruiter','Training Specialist','HR Coordinator',
    'Marketing Manager','Digital Marketer','Content Creator','SEO Specialist',
    'Quality Inspector','QA Manager','Security Guard','Maintenance Tech',
    'Procurement Manager','Buyer','Purchasing Agent','Category Manager',
  ];

  const posRes = [];
  for (let i = 0; i < POSITIONS.length; i++) {
    const r = await query(
      `INSERT INTO positions (department_id, title, level) VALUES ($1,$2,$3) RETURNING id`,
      [pick(deptIds), POSITIONS[i], rand(1, 5)]
    );
    posRes.push(r.rows[0].id);
  }

  console.log('  Seeding 2,000 employees...');
  const whRes = await query('SELECT id FROM warehouses');
  const whIds = whRes.rows.map(r => r.id);
  const empRows = [];
  for (let i = 0; i < 2000; i++) {
    const hireDate = faker.date.between({ from: '2015-01-01', to: '2024-12-31' });
    const isTerminated = Math.random() < 0.12;
    empRows.push({
      position_id: pick(posRes),
      warehouse_id: Math.random() < 0.7 ? pick(whIds) : null,
      employee_code: `EMP-${String(i+1).padStart(6,'0')}`,
      first_name: faker.person.firstName(),
      last_name: faker.person.lastName(),
      email: `emp${i+1}@computerstore.com`,
      phone: faker.phone.number(),
      hire_date: hireDate.toISOString().split('T')[0],
      termination_date: isTerminated ? faker.date.between({ from: hireDate, to: new Date() }).toISOString().split('T')[0] : null,
      salary: randFloat(30000, 150000),
    });
  }
  await batchInsert('employees',
    ['position_id','warehouse_id','employee_code','first_name','last_name','email','phone','hire_date','termination_date','salary'],
    empRows
  );

  console.log('  Seeding employee shifts (1.46M rows)...');
  const empIdRes = await query('SELECT id, hire_date, termination_date FROM employees');
  const employees = empIdRes.rows;
  const startDate = new Date('2024-01-01');
  const endDate = new Date('2025-12-31');
  const SHIFT_TYPES = ['REGULAR','REGULAR','REGULAR','OVERTIME','HOLIDAY'];
  const SHIFTS = [
    { start: '08:00', end: '16:00' },
    { start: '09:00', end: '17:00' },
    { start: '10:00', end: '18:00' },
    { start: '14:00', end: '22:00' },
    { start: '22:00', end: '06:00' },
  ];

  const shiftRows = [];
  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const dateStr = currentDate.toISOString().split('T')[0];
    const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;

    for (const emp of employees) {
      const hDate = new Date(emp.hire_date);
      const tDate = emp.termination_date ? new Date(emp.termination_date) : null;
      if (currentDate < hDate || (tDate && currentDate > tDate)) continue;
      if (isWeekend && Math.random() < 0.65) continue;

      const shiftTemplate = pick(SHIFTS);
      shiftRows.push({
        employee_id: emp.id,
        warehouse_id: pick(whIds),
        shift_date: dateStr,
        shift_type: pick(SHIFT_TYPES),
        start_time: shiftTemplate.start,
        end_time: shiftTemplate.end,
      });

      if (shiftRows.length >= 10000) {
        await batchInsert('employee_shifts',
          ['employee_id','warehouse_id','shift_date','shift_type','start_time','end_time'],
          shiftRows.splice(0, 10000), 10000
        );
      }
    }
  }
  if (shiftRows.length > 0) {
    await batchInsert('employee_shifts',
      ['employee_id','warehouse_id','shift_date','shift_type','start_time','end_time'],
      shiftRows, shiftRows.length
    );
  }
  console.log('  HR done.');
}

async function seedInventoryData() {
  console.log('  Seeding inventory (current stock levels)...');
  const locRes = await query('SELECT id FROM warehouse_locations ORDER BY random() LIMIT 30000');
  const locIds = locRes.rows.map(r => r.id);
  const varRes = await query('SELECT id FROM product_variants ORDER BY random() LIMIT 30000');
  const variantIds = varRes.rows.map(r => r.id);

  const invRows = [];
  const seen = new Set();
  let attempts = 0;
  while (invRows.length < 200000 && attempts < 600000) {
    attempts++;
    const vid = pick(variantIds);
    const lid = pick(locIds);
    const key = `${vid}-${lid}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const onHand = rand(0, 500);
    const reserved = rand(0, Math.min(onHand, 50));
    invRows.push({ variant_id: vid, location_id: lid, qty_on_hand: onHand, qty_reserved: reserved });
    if (invRows.length >= 10000) {
      await batchInsert('inventory', ['variant_id','location_id','qty_on_hand','qty_reserved'], invRows.splice(0, 10000), 10000);
    }
  }
  if (invRows.length > 0) {
    await batchInsert('inventory', ['variant_id','location_id','qty_on_hand','qty_reserved'], invRows, invRows.length);
  }

  console.log('  Seeding inventory movements (~11.7M rows)...');
  const empRes = await query('SELECT id FROM employees');
  const empIds = empRes.rows.map(r => r.id);
  const locAll = await query('SELECT id FROM warehouse_locations LIMIT 10000');
  const allLocIds = locAll.rows.map(r => r.id);
  const varAll = await query('SELECT id FROM product_variants LIMIT 20000');
  const allVarIds = varAll.rows.map(r => r.id);
  const MOVE_TYPES = ['RECEIVE','PICK','SHIP','TRANSFER','ADJUST','RETURN','COUNT'];
  const REF_TYPES = ['purchase_order','sales_order','adjustment','return','count'];

  const startDate = new Date('2024-01-01');
  const mvRows = [];
  let mvCount = 0;

  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const progress = day / 730;
    const dailyMoves = Math.floor(12000 + progress * 8000 + rand(-500, 500));

    for (let i = 0; i < dailyMoves; i++) {
      const mvType = pick(MOVE_TYPES);
      const mvAt = new Date(currentDate);
      mvAt.setHours(rand(6, 23), rand(0, 59));
      mvRows.push({
        variant_id: pick(allVarIds),
        from_location_id: mvType !== 'RECEIVE' ? pick(allLocIds) : null,
        to_location_id: mvType !== 'SHIP' ? pick(allLocIds) : null,
        movement_type: mvType,
        qty: rand(1, 50),
        reference_type: pick(REF_TYPES),
        reference_id: rand(1, 500000),
        performed_by: pick(empIds),
        performed_at: mvAt.toISOString(),
      });

      if (mvRows.length >= 10000) {
        await batchInsert('inventory_movements',
          ['variant_id','from_location_id','to_location_id','movement_type','qty','reference_type','reference_id','performed_by','performed_at'],
          mvRows.splice(0, 10000), 10000
        );
        mvCount += 10000;
        if (mvCount % 1000000 === 0) console.log(`    Movements: ${mvCount}`);
      }
    }
  }
  if (mvRows.length > 0) {
    await batchInsert('inventory_movements',
      ['variant_id','from_location_id','to_location_id','movement_type','qty','reference_type','reference_id','performed_by','performed_at'],
      mvRows, mvRows.length
    );
    mvCount += mvRows.length;
  }
  console.log(`  ${mvCount} inventory movements done.`);
}

async function seedAuditAndNotifications() {
  console.log('  Seeding audit logs (~8M rows, sampled)...');
  const empRes = await query('SELECT id FROM employees');
  const empIds = empRes.rows.map(r => r.id);
  const TABLES = ['sales_orders','inventory','customers','payments','shipments','invoices','purchase_orders','products'];
  const ACTIONS = ['I','U','U','U','D'];

  const startDate = new Date('2024-01-01');
  const auditRows = [];
  let auditCount = 0;

  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const dailyAudits = rand(8000, 15000);
    for (let i = 0; i < dailyAudits; i++) {
      const logAt = new Date(currentDate);
      logAt.setHours(rand(0, 23), rand(0, 59));
      auditRows.push({
        table_name: pick(TABLES),
        record_id: rand(1, 2000000),
        action: pick(ACTIONS),
        performed_by: Math.random() < 0.8 ? pick(empIds) : null,
        performed_at: logAt.toISOString(),
        ip_address: faker.internet.ip(),
        session_id: faker.string.alphanumeric(32),
      });
      if (auditRows.length >= 10000) {
        await batchInsert('audit_logs',
          ['table_name','record_id','action','performed_by','performed_at','ip_address','session_id'],
          auditRows.splice(0, 10000), 10000
        );
        auditCount += 10000;
        if (auditCount % 1000000 === 0) console.log(`    Audit logs: ${auditCount}`);
      }
    }
  }
  if (auditRows.length > 0) {
    await batchInsert('audit_logs',
      ['table_name','record_id','action','performed_by','performed_at','ip_address','session_id'],
      auditRows, auditRows.length
    );
    auditCount += auditRows.length;
  }
  console.log(`  ${auditCount} audit logs done.`);

  console.log('  Seeding notifications (~3M rows)...');
  const custRes = await query('SELECT id FROM customers LIMIT 100000');
  const custIds = custRes.rows.map(r => r.id);
  const NOTIF_TYPES = ['ORDER_STATUS','LOW_STOCK','PAYMENT_DUE','SHIPMENT_UPDATE','PROMO','REVIEW_REQUEST'];

  const notifRows = [];
  let notifCount = 0;
  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const dailyNotifs = rand(3000, 5500);
    for (let i = 0; i < dailyNotifs; i++) {
      const sentAt = new Date(currentDate);
      sentAt.setHours(rand(0, 23), rand(0, 59));
      const isCustomer = Math.random() < 0.75;
      notifRows.push({
        customer_id: isCustomer ? pick(custIds) : null,
        employee_id: !isCustomer ? pick(empIds) : null,
        type: pick(NOTIF_TYPES),
        title: pick(['Your order has shipped', 'Payment received', 'Low stock alert', 'New promotion', 'Order delivered', 'Review your purchase']),
        body: faker.lorem.sentence(),
        is_read: Math.random() < 0.6,
        sent_at: sentAt.toISOString(),
      });
      if (notifRows.length >= 10000) {
        await batchInsert('notifications',
          ['customer_id','employee_id','type','title','body','is_read','sent_at'],
          notifRows.splice(0, 10000), 10000
        );
        notifCount += 10000;
        if (notifCount % 500000 === 0) console.log(`    Notifications: ${notifCount}`);
      }
    }
  }
  if (notifRows.length > 0) {
    await batchInsert('notifications',
      ['customer_id','employee_id','type','title','body','is_read','sent_at'],
      notifRows, notifRows.length
    );
  }

  console.log('  Seeding system events...');
  const EVENT_TYPES = ['ORDER_SYNC','INVENTORY_SYNC','EMAIL_SEND','PAYMENT_WEBHOOK','REPORT_GEN','BACKUP','PRICE_UPDATE','STOCK_ALERT'];
  const evtRows = [];
  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    for (let i = 0; i < rand(1500, 2500); i++) {
      const evAt = new Date(currentDate);
      evAt.setHours(rand(0, 23), rand(0, 59));
      evtRows.push({
        event_type: pick(EVENT_TYPES),
        status: pick(['SUCCESS','SUCCESS','SUCCESS','FAILURE','WARNING']),
        duration_ms: rand(10, 30000),
        triggered_at: evAt.toISOString(),
      });
      if (evtRows.length >= 10000) {
        await batchInsert('system_events', ['event_type','status','duration_ms','triggered_at'], evtRows.splice(0, 10000), 10000);
      }
    }
  }
  if (evtRows.length > 0) {
    await batchInsert('system_events', ['event_type','status','duration_ms','triggered_at'], evtRows, evtRows.length);
  }
  console.log('  Audit + notifications + events done.');
}

async function seedSnapshots() {
  console.log('  Seeding daily_sales_summaries...');
  const whRes = await query('SELECT id FROM warehouses');
  const chRes = await query('SELECT id FROM sales_channels');
  const whIds = whRes.rows.map(r => r.id);
  const chIds = chRes.rows.map(r => r.id);

  const dsRows = [];
  const startDate = new Date('2024-01-01');
  for (let day = 0; day < 730; day++) {
    const d = new Date(startDate.getTime() + day * 86400000);
    const dateStr = d.toISOString().split('T')[0];
    for (const whId of whIds) {
      for (const chId of chIds) {
        const orders = rand(10, 500);
        const gross = parseFloat((orders * (rand(50, 800))).toFixed(2));
        const disc = parseFloat((gross * Math.random() * 0.1).toFixed(2));
        const tax = parseFloat(((gross - disc) * 0.085).toFixed(2));
        dsRows.push({
          summary_date: dateStr,
          warehouse_id: whId,
          channel_id: chId,
          order_count: orders,
          item_count: orders * rand(2, 5),
          gross_revenue: gross,
          discount_total: disc,
          tax_total: tax,
          net_revenue: parseFloat((gross - disc - tax).toFixed(2)),
          return_count: rand(0, Math.floor(orders * 0.04)),
          return_amount: parseFloat((rand(0, 2000)).toFixed(2)),
          new_customers: rand(0, 50),
        });
        if (dsRows.length >= 5000) {
          await batchInsert('daily_sales_summaries',
            ['summary_date','warehouse_id','channel_id','order_count','item_count','gross_revenue','discount_total','tax_total','net_revenue','return_count','return_amount','new_customers'],
            dsRows.splice(0, 5000), 5000
          );
        }
      }
    }
  }
  if (dsRows.length > 0) {
    await batchInsert('daily_sales_summaries',
      ['summary_date','warehouse_id','channel_id','order_count','item_count','gross_revenue','discount_total','tax_total','net_revenue','return_count','return_amount','new_customers'],
      dsRows, dsRows.length
    );
  }

  console.log('  Seeding monthly_inventory_snapshots...');
  const varRes = await query('SELECT id FROM product_variants ORDER BY random() LIMIT 10000');
  const varIds = varRes.rows.map(r => r.id);
  const invSnapRows = [];
  for (let month = 0; month < 24; month++) {
    const snapDate = new Date(2024, month, 1).toISOString().split('T')[0];
    for (const varId of varIds) {
      for (const whId of whIds) {
        if (Math.random() < 0.6) continue;
        const qty = rand(0, 1000);
        invSnapRows.push({
          snapshot_month: snapDate,
          variant_id: varId,
          warehouse_id: whId,
          qty_on_hand: qty,
          qty_reserved: rand(0, Math.min(qty, 100)),
          total_cost_value: parseFloat((qty * rand(5, 500)).toFixed(2)),
        });
        if (invSnapRows.length >= 10000) {
          await batchInsert('monthly_inventory_snapshots',
            ['snapshot_month','variant_id','warehouse_id','qty_on_hand','qty_reserved','total_cost_value'],
            invSnapRows.splice(0, 10000), 10000
          );
        }
      }
    }
  }
  if (invSnapRows.length > 0) {
    await batchInsert('monthly_inventory_snapshots',
      ['snapshot_month','variant_id','warehouse_id','qty_on_hand','qty_reserved','total_cost_value'],
      invSnapRows, invSnapRows.length
    );
  }

  console.log('  Seeding customer_lifetime_value_log...');
  const custRes = await query('SELECT id FROM customers LIMIT 50000');
  const custIds = custRes.rows.map(r => r.id);
  const segRes = await query('SELECT id FROM customer_segments');
  const segIds = segRes.rows.map(r => r.id);
  const ltvRows = [];
  for (let month = 0; month < 24; month++) {
    const calcMonth = new Date(2024, month, 1).toISOString().split('T')[0];
    for (const custId of custIds) {
      if (Math.random() < 0.3) continue;
      const orders = rand(0, 20);
      const revenue = parseFloat((orders * rand(50, 800)).toFixed(2));
      ltvRows.push({
        customer_id: custId,
        calc_month: calcMonth,
        total_orders: orders,
        total_revenue: revenue,
        avg_order_value: orders > 0 ? parseFloat((revenue / orders).toFixed(2)) : 0,
        return_rate: parseFloat((Math.random() * 0.1).toFixed(4)),
        ltv_score: parseFloat((revenue * (1 - Math.random() * 0.1)).toFixed(2)),
        segment_id: pick(segIds),
      });
      if (ltvRows.length >= 10000) {
        await batchInsert('customer_lifetime_value_log',
          ['customer_id','calc_month','total_orders','total_revenue','avg_order_value','return_rate','ltv_score','segment_id'],
          ltvRows.splice(0, 10000), 10000
        );
      }
    }
  }
  if (ltvRows.length > 0) {
    await batchInsert('customer_lifetime_value_log',
      ['customer_id','calc_month','total_orders','total_revenue','avg_order_value','return_rate','ltv_score','segment_id'],
      ltvRows, ltvRows.length
    );
  }
  console.log('  Snapshots done.');
}

async function seedReviews() {
  console.log('  Seeding product reviews (~900k rows)...');
  const prodRes = await query('SELECT id FROM products');
  const custRes = await query('SELECT id FROM customers ORDER BY random() LIMIT 100000');
  const prodIds = prodRes.rows.map(r => r.id);
  const custIds = custRes.rows.map(r => r.id);

  const TITLES = [
    'Great product!','Excellent quality','Worth every penny','Disappointed','Just OK',
    'Highly recommend','Not what I expected','Perfect for my needs','Good value',
    'Outstanding performance','Five stars!','Would buy again','Terrible experience',
    'Exactly as described','Fast delivery, great product','Better than expected',
  ];

  const startDate = new Date('2024-01-01');
  const reviewRows = [];
  let revCount = 0;

  for (let day = 0; day < 730; day++) {
    const currentDate = new Date(startDate.getTime() + day * 86400000);
    const dailyReviews = rand(800, 1500);
    for (let i = 0; i < dailyReviews; i++) {
      const rating = Math.random() < 0.6 ? rand(4, 5) : Math.random() < 0.7 ? 3 : rand(1, 2);
      const createdAt = new Date(currentDate);
      createdAt.setHours(rand(0, 23), rand(0, 59));
      reviewRows.push({
        product_id: pick(prodIds),
        customer_id: pick(custIds),
        rating,
        title: pick(TITLES),
        body: faker.lorem.paragraph(),
        is_verified: Math.random() < 0.7,
        helpful_count: rand(0, 200),
        created_at: createdAt.toISOString(),
      });
      if (reviewRows.length >= 10000) {
        await batchInsert('product_reviews',
          ['product_id','customer_id','rating','title','body','is_verified','helpful_count','created_at'],
          reviewRows.splice(0, 10000), 10000
        );
        revCount += 10000;
        if (revCount % 100000 === 0) console.log(`    Reviews: ${revCount}`);
      }
    }
  }
  if (reviewRows.length > 0) {
    await batchInsert('product_reviews',
      ['product_id','customer_id','rating','title','body','is_verified','helpful_count','created_at'],
      reviewRows, reviewRows.length
    );
  }
  console.log(`  ${revCount} reviews done.`);
}

module.exports = { seedHR, seedInventoryData, seedAuditAndNotifications, seedSnapshots, seedReviews };
