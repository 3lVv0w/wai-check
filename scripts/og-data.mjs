// Prints the data the social-image generator needs, as JSON on stdout.
import { PROVINCES } from '@thai-check/core/provinces';

const data = PROVINCES.map((p) => ({
  id: p.id,
  name: p.name,
  region: p.region,
  item: p.mascot.item,
  mascot: p.mascot.name,
  color: p.mascot.color,
}));
process.stdout.write(JSON.stringify(data));
