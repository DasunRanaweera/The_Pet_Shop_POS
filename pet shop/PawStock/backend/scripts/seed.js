require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Location = require('../models/Location');
const BusinessSetting = require('../models/BusinessSetting');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBatch = require('../models/InventoryBatch');
const StockMovement = require('../models/StockMovement');
const Customer = require('../models/Customer');
const { ROLES, toMinorUnits } = require('../utils/constants');

async function seedDatabase() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seed script must not run in production environment');
  }

  const devPassword = process.env.SEED_DEV_PASSWORD || 'PawStock@Dev2026!';

  // 1. Business Settings
  let settings = await BusinessSetting.findOne();
  if (!settings) {
    settings = await BusinessSetting.create({
      shopName: 'PawStock Pet Shop',
      tagline: 'Premium Pet Nutrition & Care - Colombo',
      country: 'Sri Lanka',
      currency: 'LKR',
      currencySymbol: 'LKR',
      timezone: 'Asia/Colombo',
      phone: '+94 11 268 4410',
      email: 'hello@pawstock.lk',
      address: 'No. 42, Galle Road, Colombo 03, Sri Lanka',
      taxRatePercent: 0,
      expiryWarningDays: [30, 60, 90],
      loyaltyEarnRateLkr: 100,
    });
  }

  // 2. Default Shop Location
  let mainLocation = await Location.findOne({ code: 'CMB-01' });
  if (!mainLocation) {
    mainLocation = await Location.create({
      name: 'PawStock Colombo Flagship',
      code: 'CMB-01',
      type: 'shop',
      address: 'No. 42, Galle Road, Colombo 03',
      phone: '+94 11 268 4410',
      email: 'colombo@pawstock.lk',
      isDefault: true,
      isActive: true,
    });
  }

  // 3. Development Staff Accounts
  const staffAccounts = [
    {
      name: 'Nadeesha Perera (Owner)',
      email: 'owner@pawstock.lk',
      role: ROLES.SUPER_ADMIN,
      code: 'EMP-0001',
      phone: '+94 77 100 0001',
    },
    {
      name: 'Kasun Silva (Admin)',
      email: 'admin@pawstock.lk',
      role: ROLES.ADMIN,
      code: 'EMP-0002',
      phone: '+94 77 100 0002',
    },
    {
      name: 'Dilani Fernando (Cashier)',
      email: 'cashier@pawstock.lk',
      role: ROLES.CASHIER,
      code: 'EMP-0003',
      phone: '+94 77 100 0003',
    },
    {
      name: 'Tharindu Jayawardena (Stock)',
      email: 'stock@pawstock.lk',
      role: ROLES.STOCK_MANAGER,
      code: 'EMP-0004',
      phone: '+94 77 100 0004',
    },
  ];

  let ownerUser = null;
  for (const acc of staffAccounts) {
    let user = await User.findOne({ email: acc.email });
    if (!user) {
      user = await User.create({
        name: acc.name,
        email: acc.email,
        password: devPassword,
        role: acc.role,
        defaultLocationId: mainLocation._id,
        mustChangePassword: true,
        isActive: true,
      });

      const employee = await Employee.create({
        userId: user._id,
        employeeCode: acc.code,
        fullName: acc.name,
        phone: acc.phone,
        email: acc.email,
        role: acc.role,
        locationId: mainLocation._id,
        isActive: true,
      });
      user.employeeId = employee._id;
      await user.save();
    }
    if (acc.role === ROLES.SUPER_ADMIN) {
      ownerUser = user;
    }
  }

  // 4. Categories
  const categoryData = [
    { name: 'Pet Food', slug: 'pet-food', description: 'Dog, cat, bird & fish nutrition' },
    { name: 'Supplements', slug: 'supplements', description: 'Vitamins, calcium & health boosters' },
    { name: 'Treats', slug: 'treats', description: 'Training snacks & dental chews' },
    { name: 'Grooming', slug: 'grooming', description: 'Shampoos, brushes & coat care' },
    { name: 'Accessories', slug: 'accessories', description: 'Collars, leashes & harnesses' },
    { name: 'Toys', slug: 'toys', description: 'Interactive & chew toys' },
    { name: 'Feeding Equipment', slug: 'feeding-equipment', description: 'Bowls & automatic feeders' },
  ];

  const categories = {};
  for (const c of categoryData) {
    let cat = await Category.findOne({ slug: c.slug });
    if (!cat) cat = await Category.create(c);
    categories[c.slug] = cat;
  }

  // 5. Brands
  const brandData = [
    { name: 'Royal Canin', slug: 'royal-canin', manufacturer: 'Royal Canin SAS', country: 'France' },
    { name: 'Pedigree', slug: 'pedigree', manufacturer: 'Mars Petcare', country: 'Thailand' },
    { name: 'Whiskas', slug: 'whiskas', manufacturer: 'Mars Petcare', country: 'Thailand' },
    { name: 'PawCare Lanka', slug: 'pawcare-lanka', manufacturer: 'PawCare Industries', country: 'Sri Lanka' },
  ];

  const brands = {};
  for (const b of brandData) {
    let brand = await Brand.findOne({ slug: b.slug });
    if (!brand) brand = await Brand.create(b);
    brands[b.slug] = brand;
  }

  // 6. Suppliers
  let supplier = await Supplier.findOne({ code: 'SUP-001' });
  if (!supplier) {
    supplier = await Supplier.create({
      name: 'Ceylon Pet Distributors (Pvt) Ltd',
      code: 'SUP-001',
      contactPerson: 'Ruwan Bandara',
      phone: '+94 11 255 8900',
      email: 'orders@ceylonpetdist.lk',
      address: 'No. 118, Baseline Road, Colombo 09',
      paymentTermsDays: 30,
    });
  }

  // 7. Sample Products & Variants + Initial Batches
  const existingProducts = await Product.countDocuments();
  if (existingProducts === 0 && ownerUser) {
    const sampleCatalog = [
      {
        product: {
          name: 'Premium Dog Food',
          slug: 'premium-dog-food',
          description: 'Balanced adult dog kibble with chicken & brown rice',
          categoryId: categories['pet-food']._id,
          subcategory: 'Dog Food',
          brandId: brands['pedigree']._id,
          petType: 'Dog',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: '1 KG Pack',
            sizeOrWeight: '1 kg',
            sku: 'DOG-PREM-1KG',
            barcode: '8901000001011',
            barcodeType: 'EAN13',
            cost: 1450,
            sell: 1950,
            wholesale: 1750,
            reorder: 10,
            qty: 24,
            hasExpiry: true,
            daysToExpiry: 180,
          },
          {
            variantName: '3 KG Pack',
            sizeOrWeight: '3 kg',
            sku: 'DOG-PREM-3KG',
            barcode: '8901000001035',
            barcodeType: 'EAN13',
            cost: 4100,
            sell: 5350,
            wholesale: 4850,
            reorder: 6,
            qty: 12,
            hasExpiry: true,
            daysToExpiry: 45,
          },
        ],
      },
      {
        product: {
          name: 'Puppy Growth Formula',
          slug: 'puppy-growth-formula',
          description: 'High-protein DHA puppy dry food',
          categoryId: categories['pet-food']._id,
          subcategory: 'Dog Food',
          brandId: brands['royal-canin']._id,
          petType: 'Dog',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: '5 KG Bag',
            sizeOrWeight: '5 kg',
            sku: 'PUP-GROW-5KG',
            barcode: '8901000002056',
            barcodeType: 'EAN13',
            cost: 7900,
            sell: 9800,
            wholesale: 9100,
            reorder: 5,
            qty: 4, // intentionally low stock for alert visibility
            hasExpiry: true,
            daysToExpiry: 20, // near-expiry alert
          },
        ],
      },
      {
        product: {
          name: 'Ocean Fish Cat Food',
          slug: 'ocean-fish-cat-food',
          description: 'Taurine-enriched ocean fish dry cat food',
          categoryId: categories['pet-food']._id,
          subcategory: 'Cat Food',
          brandId: brands['whiskas']._id,
          petType: 'Cat',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: '1 KG Pack',
            sizeOrWeight: '1 kg',
            sku: 'CAT-FISH-1KG',
            barcode: '8901000003015',
            barcodeType: 'EAN13',
            cost: 1600,
            sell: 2150,
            wholesale: 1900,
            reorder: 10,
            qty: 18,
            hasExpiry: true,
            daysToExpiry: 220,
          },
        ],
      },
      {
        product: {
          name: 'Pet Calcium & Vitamin D3 Supplement',
          slug: 'pet-calcium-supplement',
          description: 'Chewable bone & joint health tablets (60 tabs)',
          categoryId: categories['supplements']._id,
          subcategory: 'Calcium Supplement',
          brandId: brands['pawcare-lanka']._id,
          petType: 'All Pets',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: '60 Tablets',
            sizeOrWeight: '60 tabs',
            sku: 'SUP-CALC-60T',
            barcode: 'PWK100000401',
            barcodeType: 'CODE128',
            cost: 1200,
            sell: 1750,
            wholesale: 1500,
            reorder: 8,
            qty: 15,
            hasExpiry: true,
            daysToExpiry: 365,
          },
        ],
      },
      {
        product: {
          name: 'Herbal Neem Dog Shampoo',
          slug: 'herbal-neem-dog-shampoo',
          description: 'Anti-tick soothing coat wash for dogs',
          categoryId: categories['grooming']._id,
          subcategory: 'Dog Shampoo',
          brandId: brands['pawcare-lanka']._id,
          petType: 'Dog',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: '500 ML Bottle',
            sizeOrWeight: '500 ml',
            sku: 'GRM-SHMP-500',
            barcode: 'PWK100000501',
            barcodeType: 'CODE128',
            cost: 850,
            sell: 1350,
            wholesale: 1150,
            reorder: 8,
            qty: 20,
            hasExpiry: true,
            daysToExpiry: 400,
          },
        ],
      },
      {
        product: {
          name: 'Stainless Steel Anti-Skid Feeding Bowl',
          slug: 'stainless-feeding-bowl',
          description: 'Durable non-slip pet feeding bowl',
          categoryId: categories['feeding-equipment']._id,
          subcategory: 'Pet Feeding Bowl',
          brandId: brands['pawcare-lanka']._id,
          petType: 'All Pets',
          defaultSupplierId: supplier._id,
        },
        variants: [
          {
            variantName: 'Medium 750ml',
            sizeOrWeight: '750 ml',
            sku: 'FED-BOWL-MED',
            barcode: 'PWK100000601',
            barcodeType: 'CODE128',
            cost: 650,
            sell: 1100,
            wholesale: 920,
            reorder: 6,
            qty: 14,
            hasExpiry: false,
            daysToExpiry: null,
          },
        ],
      },
    ];

    for (const entry of sampleCatalog) {
      const product = await Product.create(entry.product);
      for (const v of entry.variants) {
        const variant = await ProductVariant.create({
          productId: product._id,
          variantName: v.variantName,
          sizeOrWeight: v.sizeOrWeight,
          sku: v.sku,
          barcode: v.barcode,
          barcodeType: v.barcodeType,
          costPriceMinor: toMinorUnits(v.cost),
          sellingPriceMinor: toMinorUnits(v.sell),
          wholesalePriceMinor: toMinorUnits(v.wholesale),
          reorderLevel: v.reorder,
          cachedStockQty: v.qty,
          hasExpiry: v.hasExpiry,
          suppliers: [supplier._id],
        });

        const expiryDate = v.daysToExpiry
          ? new Date(Date.now() + v.daysToExpiry * 24 * 60 * 60 * 1000)
          : null;

        const batch = await InventoryBatch.create({
          variantId: variant._id,
          productId: product._id,
          locationId: mainLocation._id,
          batchNumber: `SEED-${v.sku}`,
          supplierId: supplier._id,
          receivedQty: v.qty,
          remainingQty: v.qty,
          costPriceMinor: toMinorUnits(v.cost),
          expiryDate,
          status: 'active',
        });

        await StockMovement.create({
          variantId: variant._id,
          productId: product._id,
          locationId: mainLocation._id,
          batchId: batch._id,
          movementType: 'grn_receive',
          quantity: v.qty,
          previousQty: 0,
          newQty: v.qty,
          unitCostMinor: toMinorUnits(v.cost),
          referenceType: 'Seed',
          reason: 'Initial development inventory seed',
          performedBy: ownerUser._id,
        });
      }
    }
  }

  // 8. Walk-in Customer & Sample Customer
  const walkIn = await Customer.findOne({ isWalkIn: true });
  if (!walkIn) {
    await Customer.create({
      name: 'Walk-in Customer',
      phone: '',
      isWalkIn: true,
      membershipTier: 'standard',
    });
  }
  const sampleCust = await Customer.findOne({ phone: '+94 77 456 7890' });
  if (!sampleCust) {
    await Customer.create({
      name: 'Amaya Wickramasinghe',
      phone: '+94 77 456 7890',
      email: 'amaya.w@example.lk',
      address: 'Dehiwala, Colombo',
      membershipTier: 'gold',
      loyaltyPoints: 150,
    });
  }

  return { seeded: true };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase();
      console.log('[Seed] Development database seeded successfully.');
    } catch (err) {
      console.error('[Seed] Failed:', err.message);
      process.exitCode = 1;
    } finally {
      await disconnectDB();
    }
  })();
}

module.exports = { seedDatabase };
