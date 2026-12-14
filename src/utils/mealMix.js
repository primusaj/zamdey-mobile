const getVendorKey = (meal) => String(meal?.restaurant_id ?? meal?.restaurantId ?? '');

const interleaveVendorCategories = (vendorMeals) => {
  if (vendorMeals.length <= 1) return vendorMeals;

  const byCategory = new Map();
  for (const meal of vendorMeals) {
    const catKey = String(meal.category || 'General').trim().toLowerCase();
    if (!byCategory.has(catKey)) byCategory.set(catKey, []);
    byCategory.get(catKey).push(meal);
  }

  const buckets = Array.from(byCategory.values());
  const result = [];
  let index = 0;
  let remaining = true;

  while (remaining) {
    remaining = false;
    for (const bucket of buckets) {
      if (index < bucket.length) {
        result.push(bucket[index]);
        remaining = true;
      }
    }
    index += 1;
  }

  return result;
};

/**
 * Mixes meals across different approved vendors using round-robin interleaving
 * so no single vendor dominates adjacent slots on Home or SeeAll.
 *
 * Ordering criteria:
 * 1. Available meals before unavailable ones.
 * 2. Local-zone vendors prioritized ahead of extended-zone vendors when userZoneId is set.
 * 3. Higher-rated vendors and higher-rated dishes first, with category variety per vendor.
 * 4. Strict 1-per-vendor round-robin rotation across all vendor buckets.
 */
export function mixMealsAcrossVendors(meals, { userZoneId = null, restaurantById = null } = {}) {
  if (!Array.isArray(meals) || meals.length === 0) return [];

  const vendorBuckets = new Map();
  for (const meal of meals) {
    if (!meal) continue;
    const vendorId = getVendorKey(meal);
    if (!vendorId) continue;
    if (!vendorBuckets.has(vendorId)) {
      vendorBuckets.set(vendorId, []);
    }
    vendorBuckets.get(vendorId).push(meal);
  }

  if (vendorBuckets.size === 0) return [];

  const preparedVendors = Array.from(vendorBuckets.entries()).map(([vendorId, items]) => {
    const sorted = [...items].sort((a, b) => {
      const aAvail = a.isAvailable !== false && a.is_available !== false && a.is_available !== 0 ? 1 : 0;
      const bAvail = b.isAvailable !== false && b.is_available !== false && b.is_available !== 0 ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;

      const aRating = Number(a.rating ?? 4.5);
      const bRating = Number(b.rating ?? 4.5);
      if (bRating !== aRating) return bRating - aRating;

      return String(a.name || '').localeCompare(String(b.name || ''));
    });

    const diversified = interleaveVendorCategories(sorted);
    const restaurant = restaurantById?.get?.(vendorId);
    const zoneId =
      items[0]?.restaurant_zone_id ??
      items[0]?.zone_id ??
      restaurant?.zone_id ??
      null;
    const isLocal = Boolean(userZoneId && zoneId && String(zoneId) === String(userZoneId));
    const vendorRating = Number(restaurant?.rating ?? items[0]?.restaurant_rating ?? 4.5);

    return {
      vendorId,
      isLocal,
      vendorRating,
      items: diversified,
    };
  });

  preparedVendors.sort((a, b) => {
    if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
    if (b.vendorRating !== a.vendorRating) return b.vendorRating - a.vendorRating;
    return a.vendorId.localeCompare(b.vendorId);
  });

  const mixed = [];
  let round = 0;
  let hasMore = true;

  while (hasMore) {
    hasMore = false;
    for (const vendor of preparedVendors) {
      if (round < vendor.items.length) {
        mixed.push(vendor.items[round]);
        hasMore = true;
      }
    }
    round += 1;
  }

  return mixed;
}
