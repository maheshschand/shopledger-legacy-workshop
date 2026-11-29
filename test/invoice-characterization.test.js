var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function riceOrder() {
  var items = [{
    id: 1,
    name: 'Rice',
    sku: 'RICE-1KG',
    hsn: '1006',
    price: 1000,
    qty: 1
  }];
  var totals = pricing.computeTotals(items, 'SAVE10');

  return {
    id: 1,
    date: '2021-11-01',
    customer: 'Test Customer',
    coupon: 'SAVE10',
    items: items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('pricing records a 5% HSN tax and discounts before tax for a SAVE10 order', function () {
  var totals = pricing.computeTotals(riceOrder().items, 'SAVE10');

  assert.deepEqual(totals, {
    subtotal: 1000,
    discount: 100,
    taxable: 900,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    lines: [{
      id: 1,
      name: 'Rice',
      hsn: '1006',
      gstPercent: 5,
      gross: 1000,
      discount: 100,
      taxable: 900,
      tax: 45,
      net: 945
    }]
  });
});

test('invoice uses the order HSN slab and discounts the taxable amount', function () {
  var figures = invoice.computeInvoiceFigures(riceOrder());

  assert.deepEqual(figures, {
    subtotal: 1000,
    discount: 100,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    rows: [{
      name: 'Rice',
      sku: 'RICE-1KG',
      hsn: '1006',
      qty: 1,
      price: 1000,
      gstPercent: 5,
      line: 1000,
      lineTax: 45
    }]
  });
});

test('GST reconciliation matches invoice and recorded order figures', function () {
  var db = {
    orders: [riceOrder()],
    products: [],
    customers: []
  };

  assert.deepEqual(reports.getGstReconciliation(db), {
    totalChecked: 1,
    mismatchCount: 0,
    totalDelta: 0,
    rows: [{
      orderId: 1,
      date: '2021-11-01',
      customer: 'Test Customer',
      coupon: 'SAVE10',
      ledgerSubtotal: 1000,
      ledgerDiscount: 100,
      ledgerTax: 45,
      ledgerTotal: 945,
      invoiceDiscount: 100,
      invoiceTax: 45,
      invoiceTotal: 945,
      delta: 0,
      matched: true
    }]
  });
});
