require('dotenv').config();
const { pool } = require('../src/db/connection');

const { seedReference } = require('../src/db/seeds/01_reference');
const { seedProducts } = require('../src/db/seeds/02_products');
const { seedWarehouses, seedSuppliers, seedPurchaseOrders } = require('../src/db/seeds/03_warehouse_suppliers');
const { seedCustomers, seedSalesSetup, seedSalesOrders } = require('../src/db/seeds/04_customers_sales');
const { seedFinance, seedLogistics, seedInvoiceItems, seedShipmentItems } = require('../src/db/seeds/05_finance_logistics');
const { seedHR, seedInventoryData, seedAuditAndNotifications, seedSnapshots, seedReviews } = require('../src/db/seeds/06_hr_audit_snapshots');

function elapsed(start) {
  const s = Math.floor((Date.now() - start) / 1000);
  return `${Math.floor(s/60)}m ${s%60}s`;
}

async function run() {
  const total = Date.now();
  console.log('=== COMPUTER STORE DATABASE SEEDER ===\n');

  const steps = [
    ['Domain 1: Reference data', seedReference],
    ['Domain 2: Products + variants + attributes + images', seedProducts],
    ['Domain 3a: Warehouses + zones + locations', seedWarehouses],
    ['Domain 3b: HR employees + shifts', seedHR],
    ['Domain 4a: Suppliers + contacts + supplier_products', seedSuppliers],
    ['Domain 4b: Purchase orders + receipts', seedPurchaseOrders],
    ['Domain 5a: Customers + addresses', seedCustomers],
    ['Domain 5b: Sales channels + price lists + discounts', seedSalesSetup],
    ['Domain 5c: Sales orders + items + returns', seedSalesOrders],
    ['Domain 6: Finance (payments + invoices + ledger)', seedFinance],
    ['Domain 6b: Invoice line items', seedInvoiceItems],
    ['Domain 7: Logistics (shipments + tracking)', seedLogistics],
    ['Domain 7b: Shipment line items', seedShipmentItems],
    ['Domain 3c: Inventory stock + movements (~11.7M)', seedInventoryData],
    ['Domain 8: Audit logs + notifications + events', seedAuditAndNotifications],
    ['Product reviews (~900k)', seedReviews],
    ['Domain 9: Snapshots (daily/monthly/LTV)', seedSnapshots],
  ];

  for (const [label, fn] of steps) {
    const t = Date.now();
    console.log(`\n[${label}]`);
    try {
      await fn();
      console.log(`  Done in ${elapsed(t)}`);
    } catch (err) {
      console.error(`  FAILED: ${err.message}`);
      console.error(err.stack);
      await pool.end();
      process.exit(1);
    }
  }

  console.log(`\n=== ALL SEEDING COMPLETE in ${elapsed(total)} ===`);
  await pool.end();
}

run();
