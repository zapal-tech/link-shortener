import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { WorldMapTopoJSON } from '@unovis/ts/maps.js'
import { geoContains } from 'd3-geo'
import { feature } from 'topojson-client'

const publicDir = join(import.meta.dirname, '../public')

/**
 * Crimea is Ukraine. The upstream world map draws it inside Russia's polygon,
 * so move that polygon from Russia's geometry into Ukraine's.
 */
function assignCrimeaToUkraine(topology) {
  const geometries = topology.objects.countries.geometries
  const ru = geometries.find(g => g.id === 'RU')
  const ua = geometries.find(g => g.id === 'UA')
  if (!ru || !ua || ru.type !== 'MultiPolygon')
    throw new Error('build-map: RU/UA geometries not found in WorldMapTopoJSON')

  const simferopol = [34.10, 44.95]
  const index = ru.arcs.findIndex(arcs =>
    geoContains(feature(topology, { type: 'Polygon', arcs }), simferopol))
  if (index === -1)
    return topology

  const [crimea] = ru.arcs.splice(index, 1)
  ua.arcs = ua.type === 'Polygon' ? [ua.arcs, crimea] : [...ua.arcs, crimea]
  ua.type = 'MultiPolygon'
  return topology
}

assignCrimeaToUkraine(WorldMapTopoJSON)

// Dashboard Locations map (TopoJSON). world-simple includes small states like Singapore.
writeFileSync(join(publicDir, 'world.json'), JSON.stringify(WorldMapTopoJSON), 'utf8')

// Globe country polygons (GeoJSON). Keep only fields used by texture coloring.
const countries = feature(WorldMapTopoJSON, WorldMapTopoJSON.objects.countries)
const geojson = {
  type: 'FeatureCollection',
  features: countries.features.map(f => ({
    type: 'Feature',
    properties: {
      ISO_A2: String(f.id ?? ''),
      NAME: f.properties?.name ?? '',
    },
    geometry: f.geometry,
  })),
}

writeFileSync(join(publicDir, 'countries.geojson'), JSON.stringify(geojson), 'utf8')
