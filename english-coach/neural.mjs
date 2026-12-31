// Compact neural network with a learned projection of sparse English features.
export function forward(model, xs, scale = 1) {
  const h = model.hidden.slice(),
    z = model.bias.slice()
  for (const [key, x] of xs) {
    if (!Object.hasOwn(model.weights, key)) continue
    const w = model.weights[key]
    for (let j = 0; j < h.length; j++) h[j] += x * w[j] * scale
  }
  for (let j = 0; j < h.length; j++) {
    h[j] = Math.tanh(h[j])
    const row = model.output[j]
    for (let k = 0; k < z.length; k++) z[k] += h[j] * row[k]
  }
  const max = Math.max(...z),
    p = z.map((x) => Math.exp(x - max)),
    sum = p.reduce((x, y) => x + y)
  return { h, p: p.map((x) => x / sum) }
}
