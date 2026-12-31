/** Keep the original short shifts. The next four customers (or five
 * collections) can earn another pay packet on the same outing. */
export function progress(n: number, size: number) {
  const completed = n && Math.floor((n - 1) / size)
  return (completed ? 'Round ' + (completed + 1) + ' · ' : '') + (n - completed * size) + '/' + size
}
