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
  "actor_player_twin_cross", "actor_player_thrust_lunge", "actor_player_slash_draw",
  "actor_player_spin_wheel", "actor_player_heavy_cleave", "actor_player_spirit_cast",
  "actor_player_spirit_recast", "actor_player_parry_guard",
  "actor_player_gather_wrist", "actor_player_charge_coil", "actor_player_recover_elbow",
  "actor_player_settle_poise", "actor_player_slash_follow", "actor_player_step_stride"
];
const payload = JSON.stringify({ schemaVersion: 1, protectedRgbaKeys, assets }, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (fs.readFileSync(inventory,"utf8").replaceAll("\r\n","\n") !== payload) throw Error("Rebuild the V3 art index.");
} else fs.writeFileSync(inventory,payload);
