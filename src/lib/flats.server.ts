const PROJECTS: { name: string; locality: string; base: number }[] = [
  { name: "Nestora Skyline", locality: "Kokapet", base: 9800 },
  { name: "Nestora Lakeview", locality: "Gachibowli", base: 10500 },
  { name: "Nestora Greens", locality: "Tellapur", base: 7200 },
  { name: "Nestora Meridian", locality: "Financial District", base: 11200 },
  { name: "Nestora Orchard", locality: "Kondapur", base: 9400 },
];
const AMENITIES = ["Gym", "Swimming pool", "Clubhouse", "Kids play area", "Jogging track", "EV charging", "24x7 security", "Power backup", "Co-working lounge", "Tennis court", "Yoga deck", "Pet park"];
const FACINGS = ["East", "West", "North", "South", "North-East"];
const STATUSES = ["Ready to move", "Under construction", "Possession Dec 2027"];

// Deterministic PRNG so every seed run produces the same 50 flats.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function buildFlats() {
  const r = rng(42);
  const flats = [];
  for (let i = 0; i < 50; i++) {
    const p = PROJECTS[i % PROJECTS.length]!;
    const bhk = [2, 3, 3, 4, 2][Math.floor(r() * 5)] ?? 3;
    const sqft = Math.round((bhk * 520 + 300 + r() * 450) / 5) * 5;
    const floor = 1 + Math.floor(r() * 32);
    const facing = FACINGS[Math.floor(r() * FACINGS.length)] ?? "East";
    const status = STATUSES[Math.floor(r() * STATUSES.length)] ?? "Ready to move";
    const amenities = AMENITIES.filter(() => r() < 0.45);
    if (amenities.length < 3) amenities.push("24x7 security", "Power backup");
    const price = Math.round((sqft * p.base * (1 + floor * 0.004)) / 100000) * 100000;
    const content = `${bhk} BHK flat in ${p.name}, ${p.locality}, Hyderabad. ${sqft} sqft on floor ${floor}, ${facing} facing. Status: ${status}. Price ₹${(price / 1e7).toFixed(2)} crore. Amenities: ${amenities.join(", ")}.`;
    flats.push({ project: p.name, locality: p.locality, status, sqft, bhk, floor, facing, price, amenities, content });
  }
  return flats;
}
