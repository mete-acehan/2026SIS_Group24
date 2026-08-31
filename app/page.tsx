"use client";

import { useState } from "react";

interface RouteResponse {
  trip?: {
    summary?: {
      length?: number;
      time?: number;
    };
    legs?: Array<{
      shape?: string;
    }>;
  };
  error?: string;
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RouteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function calculateRoute() {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          origin: {
            lat: -33.8688,
            lon: 151.2093,
          },
          destination: {
            lat: -33.8830,
            lon: 151.2000,
          },
          mode: "auto",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Routing failed");
      }

      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        maxWidth: 900,
        margin: "40px auto",
        padding: "0 20px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <h1>Valhalla + Next.js Test</h1>

      <p>
        Sydney → destination using a local Valhalla
        routing server.
      </p>

      <button
        onClick={calculateRoute}
        disabled={loading}
        style={{
          padding: "12px 20px",
          fontSize: 16,
          cursor: loading ? "default" : "pointer",
        }}
      >
        {loading ? "Calculating..." : "Calculate Route"}
      </button>

      {error && (
        <div
          style={{
            marginTop: 20,
            padding: 15,
            background: "#fee",
            border: "1px solid #f88",
          }}
        >
          <strong>Error:</strong>
          <pre>{error}</pre>
        </div>
      )}

      {result?.trip?.summary && (
        <section style={{ marginTop: 30 }}>
          <h2>Route Summary</h2>

          <p>
            Distance:{" "}
            <strong>
              {result.trip.summary.length?.toFixed(2)} km
            </strong>
          </p>

          <p>
            Time:{" "}
            <strong>
              {formatDuration(
                result.trip.summary.time ?? 0
              )}
            </strong>
          </p>

          <p>
            Legs:{" "}
            <strong>
              {result.trip.legs?.length ?? 0}
            </strong>
          </p>
        </section>
      )}

      {result && (
        <section style={{ marginTop: 30 }}>
          <h2>Raw Valhalla Response</h2>

          <pre
            style={{
              padding: 20,
              background: "#f5f5f5",
              overflow: "auto",
              maxHeight: 600,
              fontSize: 12,
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        </section>
      )}
    </main>
  );
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes} min`;
}