import bcrypt from "bcryptjs";
import { query, pool } from "../config/db";

async function seed() {
  console.log("Starting database seeding...");

  try {
    // 1. Clean existing data using CASCADE to handle foreign key dependencies
    console.log("Cleaning existing database tables...");
    await query('TRUNCATE TABLE "OrderItem", "Order", "Customer", "Product", "Category", "OfferBanner", "Admin" CASCADE');
    console.log("Database tables cleaned.");

    // 2. Create Admin user
    const hashedPassword = await bcrypt.hash("admin123", 10);
    const adminId = "admin_default";
    const insertAdminSql = `
      INSERT INTO "Admin" (id, email, password, role)
      VALUES ($1, $2, $3, $4)
      RETURNING email
    `;
    const adminRes = await query(insertAdminSql, [adminId, "admin@royalfurniture.com", hashedPassword, "ADMIN"]);
    console.log(`Created admin account: ${adminRes.rows[0].email}`);

    // 3. Create Categories
    console.log("Seeding categories...");
    const categories = [
      {
        id: "cat_living_room",
        name: "Living Room Furniture",
        slug: "living-room",
        image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=400&auto=format&fit=crop",
        status: "ACTIVE"
      },
      {
        id: "cat_bedroom",
        name: "Bedroom Furniture",
        slug: "bedroom",
        image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=400&auto=format&fit=crop",
        status: "ACTIVE"
      },
      {
        id: "cat_dining",
        name: "Dining Room & Kitchen",
        slug: "dining-room",
        image: "https://images.unsplash.com/photo-1617806118233-18e1db207f62?q=80&w=400&auto=format&fit=crop",
        status: "ACTIVE"
      },
      {
        id: "cat_office",
        name: "Office & Study Furniture",
        slug: "office-study",
        image: "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?q=80&w=400&auto=format&fit=crop",
        status: "ACTIVE"
      },
      {
        id: "cat_outdoor",
        name: "Outdoor & Balcony",
        slug: "outdoor-balcony",
        image: "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?q=80&w=400&auto=format&fit=crop",
        status: "ACTIVE"
      }
    ];

    const insertCategorySql = `
      INSERT INTO "Category" (id, name, slug, image, status, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    `;

    for (const cat of categories) {
      await query(insertCategorySql, [cat.id, cat.name, cat.slug, cat.image, cat.status]);
    }
    console.log(`Successfully seeded ${categories.length} categories.`);

    // 4. Create Products
    console.log("Seeding products...");
    const products = [
      {
        id: "prod_sofa",
        name: "Royal Velvet 3-Seater Sofa",
        slug: "royal-velvet-3-seater-sofa",
        description: "Experience luxury and comfort with our premium velvet 3-seater sofa. Built with robust teak wood and high-density foam cushioning for long-lasting durability.",
        categoryId: "cat_living_room",
        unit: "1 pc",
        price: 28999,
        discountPrice: 24999,
        quantity: 15,
        sku: "FUR-LIV-SOF-01",
        images: JSON.stringify(["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_coffee_table",
        name: "Solid Sheesham Wood Coffee Table",
        slug: "solid-sheesham-wood-coffee-table",
        description: "Elegant coffee table hand-crafted from premium Sheesham wood. Features a spacious drawer and storage shelf, perfect for your living room essentials.",
        categoryId: "cat_living_room",
        unit: "1 pc",
        price: 8500,
        discountPrice: 6999,
        quantity: 25,
        sku: "FUR-LIV-TAB-02",
        images: JSON.stringify(["https://images.unsplash.com/photo-1533090161767-e6ffed986c88?q=80&w=400&auto=format&fit=crop"]),
        featured: false,
        active: true
      },
      {
        id: "prod_recliner",
        name: "Leatherette Rocking Recliner",
        slug: "leatherette-rocking-recliner",
        description: "Ergonomically designed rocking recliner chair wrapped in plush leatherette upholstery. Multi-angle reclining positions offer ultimate relaxation.",
        categoryId: "cat_living_room",
        unit: "1 pc",
        price: 19999,
        discountPrice: 15999,
        quantity: 8,
        sku: "FUR-LIV-REC-03",
        images: JSON.stringify(["https://images.unsplash.com/photo-1586023492125-27b2c045efd7?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_teak_bed",
        name: "King-Size Teak Wood Bed (with storage)",
        slug: "king-size-teak-wood-bed-with-storage",
        description: "Luxurious king-size bed crafted from premium teak wood. Includes spacious hydraulic storage compartments underneath for extra blankets and linens.",
        categoryId: "cat_bedroom",
        unit: "1 pc",
        price: 45000,
        discountPrice: 38999,
        quantity: 5,
        sku: "FUR-BED-KIN-01",
        images: JSON.stringify(["https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_mattress",
        name: "Orthopedic Memory Foam Mattress",
        slug: "orthopedic-memory-foam-mattress",
        description: "Premium double-layer orthopedic memory foam mattress. Adapts to body shape, providing spinal alignment and pressure relief for deep sleep.",
        categoryId: "cat_bedroom",
        unit: "1 pc",
        price: 15000,
        discountPrice: 12499,
        quantity: 30,
        sku: "FUR-BED-MAT-02",
        images: JSON.stringify(["https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=400&auto=format&fit=crop"]),
        featured: false,
        active: true
      },
      {
        id: "prod_wardrobe",
        name: "3-Door Engineered Wood Wardrobe",
        slug: "3-door-engineered-wood-wardrobe",
        description: "Sleek and spacious 3-door wardrobe with built-in mirrors, multiple hanging rods, drawers, and locker compartment. Elegant wenge finish.",
        categoryId: "cat_bedroom",
        unit: "1 pc",
        price: 22000,
        discountPrice: 18499,
        quantity: 3, // Low stock warning item
        sku: "FUR-BED-WRD-03",
        images: JSON.stringify(["https://images.unsplash.com/photo-1595428774223-ef52624120d2?q=80&w=400&auto=format&fit=crop"]),
        featured: false,
        active: true
      },
      {
        id: "prod_dining_set",
        name: "6-Seater Marble Top Dining Set",
        slug: "6-seater-marble-top-dining-set",
        description: "Stunning 6-seater dining table with a rich white marble top, complemented by six comfortable solid wood chairs upholstered in premium fabric.",
        categoryId: "cat_dining",
        unit: "1 set",
        price: 65000,
        discountPrice: 54999,
        quantity: 4,
        sku: "FUR-DIN-SET-01",
        images: JSON.stringify(["https://images.unsplash.com/photo-1617806118233-18e1db207f62?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_office_chair",
        name: "Ergonomic Mesh Office Chair",
        slug: "ergonomic-mesh-office-chair",
        description: "High-back ergonomic office chair with breathable mesh, 3D adjustable armrests, lumbar support, and heavy-duty metal wheelbase for daily comfort.",
        categoryId: "cat_office",
        unit: "1 pc",
        price: 9500,
        discountPrice: 7999,
        quantity: 40,
        sku: "FUR-OFF-CHR-01",
        images: JSON.stringify(["https://images.unsplash.com/photo-1505797149-43b0069ec26b?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_study_desk",
        name: "Modern Oak Wood Study Desk",
        slug: "modern-oak-wood-study-desk",
        description: "Minimalist study desk crafted from light oak wood and sturdy iron frame. Comes with a keyboard tray and cable management slots.",
        categoryId: "cat_office",
        unit: "1 pc",
        price: 12000,
        discountPrice: 9999,
        quantity: 12,
        sku: "FUR-OFF-DSK-02",
        images: JSON.stringify(["https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      },
      {
        id: "prod_swing",
        name: "Handwoven Balcony Swing Chair",
        slug: "handwoven-balcony-swing-chair",
        description: "Relax in style with our weather-resistant handwoven rattan swing chair. Includes soft waterproof cushions and heavy-duty steel stand.",
        categoryId: "cat_outdoor",
        unit: "1 pc",
        price: 14000,
        discountPrice: 11499,
        quantity: 10,
        sku: "FUR-OUT-SWG-01",
        images: JSON.stringify(["https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?q=80&w=400&auto=format&fit=crop"]),
        featured: true,
        active: true
      }
    ];

    const insertProductSql = `
      INSERT INTO "Product" (
        id, name, slug, description, "categoryId", unit, price,
        "discountPrice", quantity, sku, images, featured, active, "createdAt", "updatedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
    `;

    for (const prod of products) {
      await query(insertProductSql, [
        prod.id,
        prod.name,
        prod.slug,
        prod.description,
        prod.categoryId,
        prod.unit,
        prod.price,
        prod.discountPrice,
        prod.quantity,
        prod.sku,
        prod.images,
        prod.featured,
        prod.active
      ]);
    }
    console.log(`Successfully seeded ${products.length} products.`);

    // 5. Create Banners
    console.log("Seeding offer banners...");
    const banners = [
      {
        id: "ban_sale",
        title: "Grand Festive Furniture Sale - Up to 40% Off",
        image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=800&auto=format&fit=crop",
        link: "/products?category=living-room",
        active: true
      },
      {
        id: "ban_delivery",
        title: "Luxury Sofas & Living Room Sets - Delivered & Installed Free",
        image: "https://images.unsplash.com/photo-1618219908412-a29a1bb7b86e?q=80&w=800&auto=format&fit=crop",
        link: "/products?category=living-room",
        active: true
      }
    ];

    const insertBannerSql = `
      INSERT INTO "OfferBanner" (id, title, image, link, active, "createdAt")
      VALUES ($1, $2, $3, $4, $5, NOW())
    `;

    for (const ban of banners) {
      await query(insertBannerSql, [ban.id, ban.title, ban.image, ban.link, ban.active]);
    }
    console.log(`Successfully seeded ${banners.length} offer banners.`);

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Failed to seed database:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
