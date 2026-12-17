import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const inventory = path.join(root, "src/assets/art-index.json");
const oldHashes = new Set(fs.readFileSync(path.join(root,"tests/v2-art-hashes.txt"),"utf8").trim().split(/\s+/));
const seen = new Set(), assets = [];
for (const group of ["actors", "interface", "world"]) {
  const dir = "src/assets/" + group;
  for (const filename of fs.readdirSync(path.join(root,dir)).sort()) {
    const key = filename.slice(0, -5);
    if (!/^[a-z0-9_]+\.webp$/.test(filename) || seen.has(key)) throw Error("Invalid or duplicate artwork " + filename);
    seen.add(key);
    const file = dir + "/" + filename;
    const data = fs.readFileSync(path.join(root,file));
    const sha256 = crypto.createHash("sha256").update(data).digest("hex");
    if (oldHashes.has(sha256)) throw Error("Legacy V2 artwork " + filename);
    assets.push({ key, file, mime:"image/webp", bytes:data.length, sha256 });
  }
}
const protectedRgbaKeys = [
  "item_rough_jade", "pet_fox", "pet_roc", "pet_sword", "pet_turtle",
  "spirit_crane", "spirit_carp", "spirit_dragon",
  "spirit_crane_glow", "spirit_carp_glow", "spirit_dragon_glow",
  "v7_hero_idle", "v7_hero_run", "v7_hero_combo_a", "v7_hero_combo_b",
  "v7_hero_thrust_parry", "v7_hero_spirit_cast", "v7_hero_react_air",
  "v7_wolf_run", "v7_wolf_attack", "v7_wolf_react",
  "v7_warden_anim", "v7_serpent_anim", "v7_puppet_anim",
  "v7_shadow_anim", "v7_sentinel_anim",
  "v7_boss_roc_anim", "v7_boss_zhulong_anim",
  "v7_shen_anim", "v7_pei_anim",
  "v7_crane_flight", "v7_carp_swim",
  "ui_jade_boulders_sheet", "ui_forge_blades_sheet",
  "world_prop_vanguard_banner", "world_prop_treasure_spirit",
  "v8_weapons_sheet", "v8_fg_canopy_sheet",
  "v9_lu_anim", "v9_yan_anim",
  "v9_pet_fox_anim", "v9_pet_turtle_anim", "v9_pet_roc_anim", "v9_pet_sword_anim",
  "v9_mounts_sheet"
];
const payload = JSON.stringify({ schemaVersion: 1, protectedRgbaKeys, assets }, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (fs.readFileSync(inventory,"utf8").replaceAll("\r\n","\n") !== payload) throw Error("Rebuild the V3 art index.");
} else fs.writeFileSync(inventory,payload);
