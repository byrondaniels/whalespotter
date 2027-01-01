// NOAA Sanctuary Ocean Count, Oahu: adult whales seen per day, as [total, 15-minute periods].
// Read by eye from the PDFs at hawaiihumpbackwhale.noaa.gov/involved/ocean-count.html. Positions are approximate.
export const DAYS = ['2016-02-27', '2016-03-26', '2017-01-28', '2017-02-25', '2018-01-27', '2018-02-24', '2019-01-26', '2019-02-23']
const _ = null, n = t => [t, 9]
export const SITES = [
  ['Ewa Beach', 21.311, -158.01, [n(0), n(0), n(0), n(2), n(0), n(0), _, _]],
  ['Ko Olina', 21.328, -158.124, [n(2), n(0), n(19), n(9), n(4), n(1), n(2), n(9)]],
  ['Kahe Point', 21.352, -158.131, [n(0), [0, 3], [8, 8], n(3), n(40), n(0), n(16), n(14)]],
  ['Maili Point', 21.405, -158.18, [n(3), n(4), _, n(11), n(20), n(1), n(9), n(0)]],
  ['Makua Cave', 21.531, -158.232, [n(2), n(1), _, _, _, _, n(13), n(30)]],
  ['Kaena Point West', 21.556, -158.25, [n(4), [0, 2], n(16), n(8), n(31), n(27), n(10), n(24)]],
  ['Kaena Point North', 21.578, -158.25, [[8, 6], [13, 5], _, _, _, _, _, _]],
  ['Mokuleia', 21.582, -158.17, [n(5), n(2), n(23), n(31), n(17), [3, 4], n(5), n(55)]],
  ['Puaena Point', 21.602, -158.106, [_, n(3), n(6), n(4), n(23), n(6), _, _]],
  ["Shark's Cove", 21.651, -158.063, [n(34), n(22), n(37), n(39), n(74), n(29), n(12), n(92)]],
  ['Turtle Bay', 21.706, -157.999, [n(44), n(31), n(56), n(4), n(49), n(13), n(4), n(83)]],
  ['Laie Point', 21.648, -157.913, [n(28), n(14), n(9), n(22), n(42), n(36), n(24), n(40)]],
  ['Kualoa', 21.53, -157.835, [n(46), n(23), n(28), n(7), n(28), [21, 7], n(22), n(51)]],
  ['Pyramid Rock', 21.463, -157.764, [[20, 8], n(33), n(26), n(7), n(22), _, n(5), n(105)]],
  ['Mokapu Point', 21.455, -157.722, [n(54), n(67), n(20), n(33), _, [20, 6], n(13), n(57)]],
  ['Lanikai', 21.387, -157.71, [n(28), n(36), n(11), n(24), n(5), n(6), n(4), n(34)]],
  ['Makapuu Point', 21.311, -157.649, [n(26), n(15), n(64), n(48), n(28), [23, 8], n(6), n(48)]],
  ['Halona Blowhole', 21.282, -157.677, [n(30), n(8), n(14), n(44), _, _, _, _]],
  ['Lanai Lookout', 21.276, -157.686, [n(40), n(17), n(9), n(50), n(41), n(66), n(17), n(48)]],
  ['Spitting Caves', 21.258, -157.708, [n(36), n(0), n(0), n(11), n(46), n(117), n(16), n(55)]],
  ['Diamond Head', 21.256, -157.809, [n(42), n(7), n(9), n(19), n(12), n(15), n(14), n(44)]],
  ['Magic Island', 21.283, -157.848, [n(5), n(0), n(0), n(0), n(0), n(6), _, n(2)]],
].map(([name, lat, lon, days]) => ({ name, lat, lon, days }))
export const inOahu = (lat, lon) => lat > 21.1 && lat < 21.85 && lon > -158.45 && lon < -157.5
