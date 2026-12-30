export function toISTDateKey(isoOrDate = new Date()) {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Computes the IST day UTC window [startIso, endIso) for querying orders by paid_at / created_at.
 */
export function getISTDayUtcWindow(dateKey) {
  const start = new Date(`${dateKey}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

/**
 * Pure report builder from paid orders and current product stock map.
 * Used both by Admin live reports and unit tests.
 */
export function buildDailySalesReportData({
  reportDate,
  paidOrders = [],
  productStockMap = new Map(),
}) {
  const dayOrders = (paidOrders || []).filter(
    (o) => o.payment_status === 'paid' && toISTDateKey(o.paid_at || o.created_at) === reportDate
  );

  const activeOrders = dayOrders.filter((o) => o.status !== 'cancelled');
  const cancelledOrders = dayOrders.filter((o) => o.status === 'cancelled');
  const dispatchedOrders = activeOrders.filter((o) => o.status === 'dispatched');
  const pendingOrders = activeOrders.filter((o) => o.status !== 'dispatched');

  let totalPiecesSold = 0;
  let grossFrameSales = 0;
  let lensSales = 0;
  let coatingSales = 0;
  let discountTotal = 0;
  let netSales = 0;

  const paymentBreakdown = {};
  const deliveryBreakdown = {
    store_pickup: { count: 0, amount: 0 },
    home_delivery: { count: 0, amount: 0 },
  };
  const productMap = new Map();
  const lensMap = new Map();

  for (const order of activeOrders) {
    const orderTotal = Number(order.estimated_total || 0);
    grossFrameSales += Number(order.frame_subtotal || 0);
    lensSales += Number(order.lens_subtotal || 0);
    coatingSales += Number(order.coating_subtotal || 0);
    discountTotal += Number(order.discount_total || 0);
    netSales += orderTotal;

    const method = (order.payment_method || 'razorpay').toLowerCase();
    if (!paymentBreakdown[method]) {
      paymentBreakdown[method] = { count: 0, amount: 0 };
    }
    paymentBreakdown[method].count += 1;
    paymentBreakdown[method].amount += orderTotal;

    const deliveryKey =
      order.delivery_method === 'home_delivery' ? 'home_delivery' : 'store_pickup';
    deliveryBreakdown[deliveryKey].count += 1;
    deliveryBreakdown[deliveryKey].amount += orderTotal;

    const seenProductsInOrder = new Set();
    for (const item of order.order_enquiry_items || []) {
      const qty = Math.max(1, Number(item.quantity || 1));
      totalPiecesSold += qty;

      const prodKey = item.product_id || `${item.sku || 'item'}:${item.product_name}`;
      if (!productMap.has(prodKey)) {
        const currentStock = item.product_id ? productStockMap.get(item.product_id) ?? null : null;
        productMap.set(prodKey, {
          productId: item.product_id || null,
          productName: item.product_name || 'Optical Frame',
          brandName: item.brand_name || 'Nandini Opticals',
          sku: item.sku || '-',
          frameColor: item.frame_color || '-',
          piecesSold: 0,
          orderCount: 0,
          frameRevenue: 0,
          lensRevenue: 0,
          coatingRevenue: 0,
          totalSales: 0,
          remainingStock: currentStock,
        });
      }

      const prodAgg = productMap.get(prodKey);
      prodAgg.piecesSold += qty;
      if (!seenProductsInOrder.has(prodKey)) {
        prodAgg.orderCount += 1;
        seenProductsInOrder.add(prodKey);
      }
      prodAgg.frameRevenue += Number(item.unit_discounted_price || 0) * qty;
      prodAgg.lensRevenue += Number(item.lens_price || 0) * qty;
      prodAgg.coatingRevenue += Number(item.coatings_price || 0) * qty;
      prodAgg.totalSales += Number(item.line_total || 0);

      const lensName = item.lens_type_name || 'Standard / Frame Only';
      if (!lensMap.has(lensName)) {
        lensMap.set(lensName, {
          lensName,
          usage: item.lens_usage || '',
          pieces: 0,
          revenue: 0,
        });
      }
      const lensAgg = lensMap.get(lensName);
      lensAgg.pieces += qty;
      lensAgg.revenue += Number(item.lens_price || 0) * qty;
    }
  }

  const productBreakdown = Array.from(productMap.values()).sort(
    (a, b) => b.piecesSold - a.piecesSold || b.totalSales - a.totalSales
  );
  const lensBreakdown = Array.from(lensMap.values()).sort(
    (a, b) => b.pieces - a.pieces || b.revenue - a.revenue
  );

  return {
    reportDate,
    totalOrders: activeOrders.length,
    pendingOrders: pendingOrders.length,
    dispatchedOrders: dispatchedOrders.length,
    cancelledOrders: cancelledOrders.length,
    totalPiecesSold,
    grossFrameSales,
    lensSales,
    coatingSales,
    discountTotal,
    netSales,
    paymentBreakdown,
    deliveryBreakdown,
    productBreakdown,
    lensBreakdown,
  };
}

/**
 * Adjusts product stock atomically using the DB RPC if available, falling back to direct update.
 */
export async function adjustProductStockBatch(supabase, items, direction = -1) {
  const qtyByProduct = new Map();
  for (const item of items || []) {
    if (!item.product_id || !item.quantity) continue;
    qtyByProduct.set(
      item.product_id,
      (qtyByProduct.get(item.product_id) || 0) + Number(item.quantity)
    );
  }

  for (const [productId, totalQty] of qtyByProduct.entries()) {
    const delta = direction * totalQty;
    try {
      const { error: rpcError } = await supabase.rpc('adjust_product_stock', {
        p_product_id: productId,
        p_delta: delta,
      });
      if (!rpcError) continue;
    } catch {
      // Fallback if RPC not yet applied
    }

    try {
      const { data: prod } = await supabase
        .from('products')
        .select('id, stock_quantity')
        .eq('id', productId)
        .maybeSingle();
      if (prod && typeof prod.stock_quantity === 'number') {
        const nextStock = Math.max(0, prod.stock_quantity + delta);
        await supabase
          .from('products')
          .update({ stock_quantity: nextStock })
          .eq('id', prod.id);
      }
    } catch {
      // Best-effort fallback
    }
  }
}
