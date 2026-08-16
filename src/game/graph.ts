export function emptyAdj(n: number): number[][] {
  return Array.from({ length: n }, () => []);
}

export function addEdge(adj: number[][], a: number, b: number): boolean {
  if (a === b || adj[a]!.includes(b)) return false;
  adj[a]!.push(b);
  adj[b]!.push(a);
  return true;
}

export function edgeCount(adj: number[][]): number {
  return adj.reduce((sum, row) => sum + row.length, 0) / 2;
}

export function averageDegree(adj: number[][]): number {
  return (2 * edgeCount(adj)) / adj.length;
}

export function bfsDist(adj: number[][], start: number): number[] {
  const dist = Array.from({ length: adj.length }, () => Infinity);
  dist[start] = 0;
  const q = [start];
  for (let i = 0; i < q.length; i++) {
    const v = q[i]!;
    for (const w of adj[v]!) {
      if (dist[w] === Infinity) {
        dist[w] = dist[v]! + 1;
        q.push(w);
      }
    }
  }
  return dist;
}

export function shortestPath(adj: number[][], start: number, goal: number): number[] | null {
  if (start === goal) return [start];
  const prev = Array.from({ length: adj.length }, () => -1);
  const seen = new Array(adj.length).fill(false);
  const q = [start];
  seen[start] = true;
  for (let i = 0; i < q.length; i++) {
    const v = q[i]!;
    for (const w of [...adj[v]!].sort((a, b) => a - b)) {
      if (seen[w]) continue;
      seen[w] = true;
      prev[w] = v;
      if (w === goal) {
        const path = [goal];
        let cur = goal;
        while (cur !== start) {
          cur = prev[cur]!;
          path.push(cur);
        }
        path.reverse();
        return path;
      }
      q.push(w);
    }
  }
  return null;
}

export function mstEdges(n: number, dist: (a: number, b: number) => number): [number, number][] {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]!]!;
      x = parent[x]!;
    }
    return x;
  };
  const pairs: { a: number; b: number; d: number }[] = [];
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) pairs.push({ a, b, d: dist(a, b) });
  }
  pairs.sort((p, q) => p.d - q.d);
  const edges: [number, number][] = [];
  for (const p of pairs) {
    const ra = find(p.a);
    const rb = find(p.b);
    if (ra === rb) continue;
    parent[ra] = rb;
    edges.push([p.a, p.b]);
    if (edges.length === n - 1) break;
  }
  return edges;
}
