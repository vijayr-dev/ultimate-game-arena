export function rectanglesOverlap(a, b) {
  return a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
}

export function separateFighters(first, second) {
  if (rectanglesOverlap(first.bodyBox, second.bodyBox)) {
    const overlap = (first.bodyBox.width + second.bodyBox.width) / 2 -
      Math.abs((first.x + first.width / 2) - (second.x + second.width / 2));
    if (overlap > 0) {
      const direction = first.x < second.x ? -1 : 1;
      first.x += direction * overlap / 2;
      second.x -= direction * overlap / 2;
    }
  }
  first.x = Math.max(30, Math.min(1250 - first.width, first.x));
  second.x = Math.max(30, Math.min(1250 - second.width, second.x));
}
