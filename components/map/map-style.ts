import type {
  ExpressionSpecification,
  FilterSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

const MINOR_ROAD_CLASSES = [
  "residential",
  "living_street",
  "unclassified",
  "service",
  "track",
];


export function createMartinMapStyle(): StyleSpecification {
  const martinUrl = (
    process.env.NEXT_PUBLIC_MARTIN_TILE_URL ?? "http://localhost:3500"
  ).replace(/\/+$/, "");
  const attribution =
    process.env.NEXT_PUBLIC_MARTIN_ATTRIBUTION ?? "© OpenStreetMap contributors";
  const sources = {
    planet_osm_point: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_point`,
      attribution,
    },
    planet_osm_line: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_line`,
      attribution,
    },
    planet_osm_roads: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_roads`,
      attribution,
    },
    planet_osm_polygon: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_polygon`,
      attribution,
    },
    "member-routes": {
      type: "geojson" as const,
      data: { type: "FeatureCollection" as const, features: [] },
    },
  };

  const layers: StyleSpecification["layers"] = [
      {
        id: "map-background",
        type: "background",
        paint: { "background-color": "#edf1e9" },
      },
      {
        id: "osm-parks",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        filter: [
          "any",
          ["==", ["get", "leisure"], "park"],
          ["==", ["get", "leisure"], "garden"],
          ["==", ["get", "landuse"], "grass"],
          ["==", ["get", "landuse"], "forest"],
          ["==", ["get", "landuse"], "meadow"],
          ["==", ["get", "landuse"], "recreation_ground"],
        ],
        paint: { "fill-color": "#c9ddbd", "fill-opacity": 0.78 },
      },
      {
        id: "osm-water",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        filter: [
          "any",
          ["==", ["get", "natural"], "water"],
          ["has", "water"],
          ["==", ["get", "landuse"], "reservoir"],
        ],
        paint: { "fill-color": "#b9d8e1", "fill-opacity": 0.9 },
      },
      {
        id: "osm-buildings",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        minzoom: 13,
        filter: ["all", ["has", "building"], ["!=", ["get", "building"], "no"]],
        paint: {
          "fill-color": "#dedbd1",
          "fill-outline-color": "#d0cdc3",
          "fill-opacity": 0.72,
        },
      },
      {
        id: "osm-waterways",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 10,
        filter: ["has", "waterway"],
        paint: {
          "line-color": "#a8ccd8",
          "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.6, 15, 2.2],
        },
      },
      {
        id: "osm-railways",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 11,
        filter: ["has", "railway"],
        paint: {
          "line-color": "#a49d94",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.7, 16, 2],
          "line-dasharray": [2, 1.5],
        },
      },
      {
        id: "osm-road-casing",
        type: "line",
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: 10,
        filter: [
          "all",
          ["has", "highway"],
          ["match", ["get", "highway"], MINOR_ROAD_CLASSES, false, true],
        ],
        paint: {
          "line-color": "#fffdf8",
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            5,
            ["match", ["get", "highway"], ["motorway", "trunk"], 1.5, 0.7],
            14,
            ["match", ["get", "highway"], ["motorway", "trunk"], 8, ["primary", "secondary"], 5, 2.5],
          ],
        },
      },
      {
        id: "osm-roads",
        type: "line",
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: 10,
        filter: [
          "all",
          ["has", "highway"],
          ["match", ["get", "highway"], MINOR_ROAD_CLASSES, false, true],
        ],
        paint: {
          "line-color": [
            "match",
            ["get", "highway"],
            ["motorway", "motorway_link", "trunk", "trunk_link"],
            "#e6ad78",
            ["primary", "primary_link"],
            "#edc990",
            ["secondary", "secondary_link", "tertiary", "tertiary_link"],
            "#f7e5bd",
            "#fffdf8",
          ],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            5,
            ["match", ["get", "highway"], ["motorway", "trunk"], 1, 0.4],
            14,
            ["match", ["get", "highway"], ["motorway", "trunk"], 5.5, ["primary", "secondary"], 3.5, 1.5],
          ],
        },
      },
      {
        id: "osm-minor-road-casing",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 13,
        filter: [
          "match",
          ["get", "highway"],
          MINOR_ROAD_CLASSES,
          true,
          false,
        ],
        paint: {
          "line-color": "#fffdf8",
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3, 16, 5],
        },
      },
      {
        id: "osm-minor-roads",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 13,
        filter: [
          "match",
          ["get", "highway"],
          MINOR_ROAD_CLASSES,
          true,
          false,
        ],
        paint: {
          "line-color": [
            "match",
            ["get", "highway"],
            "residential",
            "#d0c8b9",
            "living_street",
            "#c8bead",
            "service",
            "#c0b6a5",
            "#d4cdbc",
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 16, 2.5],
        },
      },
      {
        id: "member-route-outline",
        type: "line",
        source: "member-routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#fffdf8",
          "line-width": 7,
          "line-opacity": 0.9,
        },
      },
      {
        id: "member-routes",
        type: "line",
        source: "member-routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": 4,
          "line-opacity": 0.9,
        },
      },
      ...(["planet_osm_point", "planet_osm_polygon"] as const).flatMap(
        (source) => {
          const places = [
            { id: "city-town", minzoom: 5, values: ["city", "town"] },
            {
              id: "suburb-village",
              minzoom: 8,
              values: ["suburb", "borough", "village"],
            },
            {
              id: "neighbourhood-locality",
              minzoom: 11,
              values: ["neighbourhood", "locality", "hamlet"],
            },
          ];

          return places.map((place): SymbolLayerSpecification => ({
            id: `osm-place-${source}-${place.id}`,
            type: "symbol" as const,
            source,
            "source-layer": source,
            minzoom: place.minzoom,
            filter: [
              "all",
              ["has", "name"],
              ["match", ["get", "place"], place.values, true, false],
            ] as FilterSpecification,
            layout: {
              "text-field": ["get", "name"] as ExpressionSpecification,
              "text-font": ["Arial"],
              "text-size": [
                "interpolate",
                ["linear"],
                ["zoom"],
                place.minzoom,
                place.minzoom <= 5 ? 12 : 10,
                place.minzoom + 4,
                place.minzoom <= 5 ? 15 : 12,
              ] as ExpressionSpecification,
              "text-max-width": 9,
              "text-padding": 3,
              "text-letter-spacing": 0.04,
              "text-allow-overlap": false,
            },
            paint: {
              "text-color": "#526455",
              "text-halo-color": "#f7f7ef",
              "text-halo-width": 1.5,
              "text-halo-blur": 0.4,
            },
          }));
        },
      ),
      ...[
        { id: "major", minzoom: 10, classes: ["motorway", "trunk"] },
        { id: "primary", minzoom: 11, classes: ["primary"] },
        { id: "secondary", minzoom: 12, classes: ["secondary"] },
        {
          id: "tertiary",
          minzoom: 11,
          classes: ["tertiary", "unclassified"],
        },
        {
          id: "local",
          minzoom: 13,
          classes: ["residential", "living_street"],
        },
        { id: "service", minzoom: 15, classes: ["service"] },
      ].map((road): SymbolLayerSpecification => ({
        id: `osm-road-label-${road.id}`,
        type: "symbol" as const,
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: road.minzoom,
        filter: [
          "all",
          ["match", ["get", "highway"], road.classes, true, false],
          [
            "any",
            ["has", "name"],
            ["has", "ref"],
          ],
        ] as FilterSpecification,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name"], ["get", "ref"]] as ExpressionSpecification,
          "text-font": ["Arial"],
          "text-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            road.minzoom,
            road.minzoom <= 7 ? 10 : 9,
            road.minzoom + 4,
            road.minzoom <= 7 ? 12 : 11,
          ] as ExpressionSpecification,
          "text-max-angle": 30,
          "text-padding": 2,
          "text-keep-upright": true,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#666052",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.5,
        },
      })),
      {
        id: "osm-place-amenity-labels",
        type: "symbol",
        source: "planet_osm_point",
        "source-layer": "planet_osm_point",
        minzoom: 14,
        filter: [
          "all",
          ["has", "name"],
          ["any", ["has", "amenity"], ["has", "shop"], ["has", "tourism"]],
        ],
        layout: {
          "text-field": ["get", "name"] as ExpressionSpecification,
          "text-font": ["Arial"],
          "text-size": 10,
          "text-offset": [0, 0.8],
          "text-anchor": "top",
          "text-max-width": 8,
          "text-padding": 2,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#69756a",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.4,
        },
      },
    ];

  return {
    version: 8,
    sources,
    layers,
  };
}


