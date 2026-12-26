export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));

// Случайный ключ словаря с весами (поле weight)
export function pickWeighted(map) {
  let total = 0;
  for (const k in map) total += map[k].weight;
  let r = Math.random() * total;
  for (const k in map) {
    r -= map[k].weight;
    if (r <= 0) return k;
  }
  return Object.keys(map)[0];
}
