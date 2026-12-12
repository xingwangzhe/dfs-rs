use napi::{Error, Result, Status, bindgen_prelude::Uint32Array};
use napi_derive::napi;
use std::sync::OnceLock;

fn invalid(msg: &str) -> Error {
    Error::new(Status::InvalidArg, msg.to_owned())
}
fn validate(o: &[u32], a: &[u32]) -> Result<usize> {
    if o.first() != Some(&0)
        || o.last().copied().map(|v| v as usize) != Some(a.len())
        || o.windows(2).any(|s| s[0] > s[1])
    {
        return Err(invalid(
            "CSR offsets must start at zero, be monotone and end at neighbors.length",
        ));
    }
    let n = o.len() - 1;
    if n > u32::MAX as usize || a.iter().any(|&v| v as usize >= n) {
        return Err(invalid("out-of-range CSR vertex"));
    }
    Ok(n)
}
// Advance the parent's cursor BEFORE descent. A push-all stack marked on push
// would visit cross edges in a different order from recursive DFS.
fn walk(o: &[u32], a: &[u32], s: f64) -> Result<Vec<u32>> {
    let n = o.len() - 1;
    if s.fract() != 0. || s < 0. || s >= n as f64 {
        return Err(invalid("start must be an integer in [0, n)"));
    }
    let mut flags = vec![0u64; n.div_ceil(64)];
    let mut order = Vec::with_capacity(n.min(32768));
    let mut stack = Vec::with_capacity(n.min(1024));
    let mut x = s as usize;
    loop {
        flags[x >> 6] |= 1 << (x & 63);
        order.push(x as u32);
        let mut row = &a[o[x] as usize..o[x + 1] as usize];
        loop {
            if let Some(pos) = row.iter().position(|&y| {
                let y = y as usize;
                flags[y >> 6] & (1 << (y & 63)) == 0
            }) {
                x = row[pos] as usize;
                // A row exhausted at descent needs no return frame.
                if pos + 1 < row.len() {
                    stack.push(&row[pos + 1..]);
                }
                break;
            } else if let Some(prev) = stack.pop() {
                row = prev;
            } else {
                return Ok(order);
            }
        }
    }
}

#[napi(object)]
pub struct Components {
    pub count: u32,
    pub labels: Uint32Array,
    pub sizes: Uint32Array,
}

fn root(p: &mut [u32], mut x: usize) -> usize {
    while p[x] as usize != x {
        p[x] = p[p[x] as usize];
        x = p[x] as usize
    }
    x
}
// Weak components: union endpoints without materializing a transpose.
#[derive(Clone)]
struct Partition {
    labels: Vec<u32>,
    sizes: Vec<u32>,
}

impl From<Partition> for Components {
    fn from(part: Partition) -> Self {
        Self {
            count: part.sizes.len() as u32,
            labels: part.labels.into(),
            sizes: part.sizes.into(),
        }
    }
}

fn groups(o: &[u32], a: &[u32]) -> Partition {
    let n = o.len() - 1;
    let mut p: Vec<_> = (0..n as u32).collect();
    let mut size = vec![1u32; n];
    for (x, w) in o.windows(2).enumerate() {
        let mut u = root(&mut p, x);
        for &y in &a[w[0] as usize..w[1] as usize] {
            // A direct child already belongs to this component.
            if p[y as usize] as usize == u {
                continue;
            }
            let mut v = root(&mut p, y as usize);
            if u == v {
                continue;
            }
            if size[u] < size[v] {
                std::mem::swap(&mut u, &mut v)
            }
            p[v] = u as u32;
            size[u] += size[v];
        }
    }
    let mut sizes = Vec::new();
    size.fill(u32::MAX);
    let labels: Vec<_> = (0..n)
        .map(|x| {
            let r = root(&mut p, x);
            if size[r] == u32::MAX {
                size[r] = sizes.len() as u32;
                sizes.push(0u32)
            }
            sizes[size[r] as usize] += 1;
            size[r]
        })
        .collect();
    Partition { labels, sizes }
}

#[napi]
pub struct DfsGraph {
    o: Vec<u32>,
    a: Vec<u32>,
    partition: OnceLock<Partition>,
}
#[napi]
impl DfsGraph {
    #[napi]
    pub fn traversal(&self, start: f64) -> Result<Uint32Array> {
        Ok(walk(&self.o, &self.a, start)?.into())
    }
    #[napi]
    pub fn connected_components(&self) -> Components {
        // Cache only Rust storage. JS may mutate any previously returned arrays.
        self.partition
            .get_or_init(|| groups(&self.o, &self.a))
            .clone()
            .into()
    }
}
#[napi]
pub fn create_dfs_graph(offsets: Uint32Array, neighbors: Uint32Array) -> Result<DfsGraph> {
    let o = offsets.to_vec();
    let a = neighbors.to_vec();
    validate(&o, &a)?;
    Ok(DfsGraph {
        o,
        a,
        partition: OnceLock::new(),
    })
}
#[napi]
pub fn dfs_traversal(
    offsets: Uint32Array,
    neighbors: Uint32Array,
    start: f64,
) -> Result<Uint32Array> {
    validate(&offsets, &neighbors)?;
    Ok(walk(&offsets, &neighbors, start)?.into())
}
#[napi]
pub fn connected_components(offsets: Uint32Array, neighbors: Uint32Array) -> Result<Components> {
    validate(&offsets, &neighbors)?;
    Ok(groups(&offsets, &neighbors).into())
}
