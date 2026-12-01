import dotenv from "dotenv";
import { getDB, closeDB } from "../config/db.js";

dotenv.config();

const SEED_STUDIOS = [
  {
    seedKey: "seed-industrial-daylight-loft",
    title: "The Industrial Daylight Loft",
    category: "Photo Studios",
    location: "SoHo, New York, NY",
    hourlyRate: 85,
    securityDeposit: 150,
    capacity: 15,
    imageUrl: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1520607162513-77705c0f0d4a?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Expansive south-facing industrial loft featuring 14-foot ceilings, a built-in white cyclorama wall, blackout curtains, and freight elevator access for commercial editorial and fashion shoots.",
    features: ["Natural Daylight", "Cyclorama Wall", "Freight Elevator", "Dressing & Makeup Room", "High-Speed Wi-Fi"],
    badge: "Superhost",
    rating: 4.9,
    reviewsCount: 42
  },
  {
    seedKey: "seed-apex-soundstage",
    title: "Apex Soundstage & Film Studio",
    category: "Sound Stages",
    location: "Greenpoint, Brooklyn, NY",
    hourlyRate: 140,
    securityDeposit: 300,
    capacity: 25,
    imageUrl: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Acoustically isolated commercial film stage with a pre-lit overhead grid, green screen wall, vehicle drive-in bay, and dedicated client video village lounge.",
    features: ["Soundproofed", "Grip & Lighting Gear", "Air Conditioning", "Free On-site Parking", "Restroom / Green Room"],
    badge: "Verified Space",
    rating: 4.8,
    reviewsCount: 31
  },
  {
    seedKey: "seed-velvet-podcast-lounge",
    title: "Velvet Frequency Podcast Lounge",
    category: "Podcast Rooms",
    location: "Downtown, Austin, TX",
    hourlyRate: 65,
    securityDeposit: 100,
    capacity: 6,
    imageUrl: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1478737270239-2f02b77fc618?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Turnkey 4-person broadcast podcast studio outfitted with Shure SM7B microphones, 4K multi-camera switching, acoustic wall panels, and fiber livestream connectivity.",
    features: ["Soundproofed", "High-Speed Wi-Fi", "Air Conditioning", "Wheelchair Accessible"],
    badge: "Popular",
    rating: 5.0,
    reviewsCount: 58
  },
  {
    seedKey: "seed-resonance-music-suite",
    title: "Resonance Analog & Digital Music Suite",
    category: "Music Suites",
    location: "Silver Lake, Los Angeles, CA",
    hourlyRate: 95,
    securityDeposit: 200,
    capacity: 8,
    imageUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1598653222000-6b7b7a552625?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Treated tracking and mixing room featuring Genelec studio monitors, a floating vocal isolation booth, analog outboard preamps, and a curated collection of vintage synths.",
    features: ["Vocal Isolation Booth", "Soundproofed", "Air Conditioning", "High-Speed Wi-Fi"],
    badge: "Superhost",
    rating: 4.9,
    reviewsCount: 47
  },
  {
    seedKey: "seed-artisan-ceramic-atelier",
    title: "Artisan Ceramic & Fine Art Atelier",
    category: "Art Workshops",
    location: "Fremont, Seattle, WA",
    hourlyRate: 55,
    securityDeposit: 75,
    capacity: 12,
    imageUrl: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1513364776144-60967b0f800f?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Sunlit maker workshop equipped with pottery wheels, heavy-duty timber workbenches, utility wash sinks, and high-ceiling ventilation ideal for workshops and editorial shoots.",
    features: ["Natural Daylight", "Free On-site Parking", "Wheelchair Accessible", "High-Speed Wi-Fi"],
    badge: "Community Choice",
    rating: 4.8,
    reviewsCount: 24
  },
  {
    seedKey: "seed-monochrome-cyclorama-space",
    title: "Monochrome Minimalist Cyclorama Space",
    category: "Photo Studios",
    location: "West Loop, Chicago, IL",
    hourlyRate: 75,
    securityDeposit: 120,
    capacity: 10,
    imageUrl: "https://images.unsplash.com/photo-1520607162513-77705c0f0d4a?q=80&w=1200&auto=format&fit=crop",
    galleryImages: [
      "https://images.unsplash.com/photo-1520607162513-77705c0f0d4a?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1200&auto=format&fit=crop"
    ],
    overview:
      "Clean minimalist photography studio offering seamless paper backdrops, Profoto strobe kits, a dedicated hair and makeup styling station, and easy freight elevator load-in.",
    features: ["Cyclorama Wall", "Dressing & Makeup Room", "Grip & Lighting Gear", "Freight Elevator"],
    badge: "Top Rated",
    rating: 4.9,
    reviewsCount: 39
  }
];

async function seedStudios() {
  const db = await getDB();
  const collection = db.collection("studios");
  const now = new Date();

  let insertedCount = 0;
  let existingCount = 0;

  for (const studio of SEED_STUDIOS) {
    const doc = {
      ...studio,
      hostId: "seed-studiospace-curator",
      hostName: "StudioSpace Curated Host",
      hostEmail: "",
      createdAt: now,
      updatedAt: now
    };

    const result = await collection.updateOne(
      { seedKey: studio.seedKey },
      { $setOnInsert: doc },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      insertedCount += 1;
    } else {
      existingCount += 1;
    }
  }

  console.log(`Seed complete: ${insertedCount} inserted, ${existingCount} already present.`);
}

seedStudios()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDB();
  });
