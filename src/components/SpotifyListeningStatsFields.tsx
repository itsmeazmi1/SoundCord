"use client";

import React, { useState } from "react";
import { Disc3, Loader2, Music2, Search, UserCheck, X } from "lucide-react";

export interface SpotifyArtistSlot {
  name: string;
  imageUrl?: string;
}

export interface SpotifyTrackSlot {
  title: string;
  artist: string;
  artworkUrl?: string;
}

interface ArtistLookupCandidate {
  name: string;
  genre?: string;
  imageUrl?: string;
}

interface SongLookupCandidate {
  title: string;
  artist: string;
  artworkUrl?: string;
  genre?: string;
}

export function SpotifyListeningStatsFields({
  totalMinutes,
  onChangeMinutes,
  topGenre,
  onChangeTopGenre,
  genresCsv,
  onChangeGenresCsv,
  artists,
  onChangeArtists,
  tracks,
  onChangeTracks,
}: {
  totalMinutes: string;
  onChangeMinutes: (v: string) => void;
  topGenre: string;
  onChangeTopGenre: (v: string) => void;
  genresCsv: string;
  onChangeGenresCsv: (v: string) => void;
  artists: SpotifyArtistSlot[];
  onChangeArtists: (next: SpotifyArtistSlot[]) => void;
  tracks: SpotifyTrackSlot[];
  onChangeTracks: (next: SpotifyTrackSlot[]) => void;
}) {
  const [artistLookupIdx, setArtistLookupIdx] = useState<number | null>(null);
  const [artistResults, setArtistResults] = useState<ArtistLookupCandidate[]>([]);
  const [searchingArtist, setSearchingArtist] = useState(false);

  const [trackLookupIdx, setTrackLookupIdx] = useState<number | null>(null);
  const [trackResults, setTrackResults] = useState<SongLookupCandidate[]>([]);
  const [searchingTrack, setSearchingTrack] = useState(false);

  const searchArtistForSlot = async (idx: number, rawTerm: string) => {
    const q = rawTerm.trim();
    if (q.length < 2) return;
    setTrackLookupIdx(null);
    setArtistLookupIdx(idx);
    setSearchingArtist(true);
    try {
      const res = await fetch(
        `/api/catalog-search?entity=musicArtist&limit=6&term=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: ArtistLookupCandidate[] };
        setArtistResults(data.results ?? []);
      } else {
        setArtistResults([]);
      }
    } catch {
      setArtistResults([]);
    } finally {
      setSearchingArtist(false);
    }
  };

  const searchTrackForSlot = async (idx: number, rawTitle: string, rawArtist: string) => {
    const q = `${rawTitle} ${rawArtist}`.trim();
    if (q.length < 2) return;
    setArtistLookupIdx(null);
    setTrackLookupIdx(idx);
    setSearchingTrack(true);
    try {
      const res = await fetch(
        `/api/catalog-search?entity=song&limit=6&term=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: SongLookupCandidate[] };
        setTrackResults(data.results ?? []);
      } else {
        setTrackResults([]);
      }
    } catch {
      setTrackResults([]);
    } finally {
      setSearchingTrack(false);
    }
  };

  const updateArtist = (idx: number, patch: Partial<SpotifyArtistSlot>) => {
    const next = artists.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    onChangeArtists(next);
  };

  const updateTrack = (idx: number, patch: Partial<SpotifyTrackSlot>) => {
    const next = tracks.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    onChangeTracks(next);
  };

  return (
    <div className="space-y-4">
      {/* Minutes + Genre (no play/stream count fields) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Total Minutes *
          </label>
          <input
            type="number"
            min={1}
            required
            value={totalMinutes}
            onChange={(e) => onChangeMinutes(e.target.value)}
            placeholder="e.g. 1480"
            className="w-full rounded-xl border border-violet-500/25 bg-[#090914] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Top Genre *
          </label>
          <input
            type="text"
            required
            value={topGenre}
            onChange={(e) => onChangeTopGenre(e.target.value)}
            placeholder="e.g. K-Pop"
            className="w-full rounded-xl border border-violet-500/25 bg-[#090914] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Other Genres (optional)
          </label>
          <input
            type="text"
            value={genresCsv}
            onChange={(e) => onChangeGenresCsv(e.target.value)}
            placeholder="Indie Pop, R&B"
            className="w-full rounded-xl border border-white/10 bg-[#090914] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#3B82F6]"
          />
        </div>
      </div>

      {/* Top 5 Ranked Artists & Top 5 Ranked Tracks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Top 5 Artists */}
        <div className="space-y-2.5 rounded-2xl border border-violet-500/20 bg-[#090914]/75 p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A78BFA]">
              <UserCheck className="h-3.5 w-3.5" />
              Top 5 Artists (1–5)
            </span>
            <span className="text-[10px] font-medium text-zinc-400">
              No play counts needed
            </span>
          </div>

          <div className="space-y-2">
            {artists.map((slot, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-telemetry w-5 shrink-0 text-center text-xs font-bold text-[#A5B4FC]">
                    #{idx + 1}
                  </span>
                  {slot.imageUrl ? (
                    <img
                      src={slot.imageUrl}
                      alt={slot.name}
                      className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-violet-400/40"
                    />
                  ) : null}
                  <input
                    type="text"
                    required={idx === 0}
                    value={slot.name}
                    onChange={(e) =>
                      updateArtist(idx, { name: e.target.value, imageUrl: undefined })
                    }
                    placeholder={idx === 0 ? "Top #1 Artist *" : `Artist #${idx + 1} (optional)`}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#111226] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#8B5CF6]"
                  />
                  <button
                    type="button"
                    disabled={slot.name.trim().length < 2}
                    onClick={() => searchArtistForSlot(idx, slot.name)}
                    title="Search artwork on iTunes"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-[#A5B4FC] transition hover:bg-violet-500/20 disabled:opacity-35"
                  >
                    {searchingArtist && artistLookupIdx === idx ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {artistLookupIdx === idx && (
                  <div className="ml-7 rounded-xl border border-violet-500/30 bg-[#111226] p-1.5 shadow-xl">
                    <div className="mb-1 flex items-center justify-between px-1.5 text-[10px] font-semibold text-zinc-400">
                      <span>Pick artist match</span>
                      <button
                        type="button"
                        onClick={() => setArtistLookupIdx(null)}
                        className="text-zinc-400 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    {searchingArtist ? (
                      <p className="px-2 py-2 text-[11px] text-zinc-400">Searching iTunes...</p>
                    ) : artistResults.length === 0 ? (
                      <p className="px-2 py-2 text-[11px] text-zinc-500">No matches found.</p>
                    ) : (
                      <div className="max-h-36 space-y-1 overflow-y-auto">
                        {artistResults.map((cand, cIdx) => (
                          <button
                            key={`${cand.name}-${cIdx}`}
                            type="button"
                            onClick={() => {
                              updateArtist(idx, {
                                name: cand.name,
                                imageUrl: cand.imageUrl,
                              });
                              if (idx === 0 && cand.genre && !topGenre.trim()) {
                                onChangeTopGenre(cand.genre);
                              }
                              setArtistLookupIdx(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-white/[0.08]"
                          >
                            {cand.imageUrl ? (
                              <img
                                src={cand.imageUrl}
                                alt={cand.name}
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            ) : (
                              <Disc3 className="h-5 w-5 text-zinc-500" />
                            )}
                            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                              {cand.name}
                            </span>
                            {cand.genre && (
                              <span className="shrink-0 text-[10px] text-[#38BDF8]">
                                {cand.genre}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Top 5 Tracks */}
        <div className="space-y-2.5 rounded-2xl border border-blue-500/20 bg-[#090914]/75 p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              <Music2 className="h-3.5 w-3.5" />
              Top 5 Tracks (1–5)
            </span>
            <span className="text-[10px] font-medium text-zinc-400">
              No play counts needed
            </span>
          </div>

          <div className="space-y-2">
            {tracks.map((slot, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-telemetry w-5 shrink-0 text-center text-xs font-bold text-[#38BDF8]">
                    #{idx + 1}
                  </span>
                  {slot.artworkUrl ? (
                    <img
                      src={slot.artworkUrl}
                      alt={slot.title}
                      className="h-7 w-7 shrink-0 rounded object-cover ring-1 ring-blue-400/40"
                    />
                  ) : null}
                  <input
                    type="text"
                    required={idx === 0}
                    value={slot.title}
                    onChange={(e) =>
                      updateTrack(idx, { title: e.target.value, artworkUrl: undefined })
                    }
                    placeholder={idx === 0 ? "Top #1 Track *" : `Track #${idx + 1}`}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#111226] px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#3B82F6]"
                  />
                  <input
                    type="text"
                    value={slot.artist}
                    onChange={(e) =>
                      updateTrack(idx, { artist: e.target.value, artworkUrl: undefined })
                    }
                    placeholder="Artist (optional)"
                    className="w-24 shrink-0 rounded-xl border border-white/10 bg-[#111226] px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#3B82F6] sm:w-32"
                  />
                  <button
                    type="button"
                    disabled={`${slot.title} ${slot.artist}`.trim().length < 2}
                    onClick={() => searchTrackForSlot(idx, slot.title, slot.artist)}
                    title="Search song & artwork on iTunes"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-500/25 bg-blue-500/10 text-[#38BDF8] transition hover:bg-blue-500/20 disabled:opacity-35"
                  >
                    {searchingTrack && trackLookupIdx === idx ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {trackLookupIdx === idx && (
                  <div className="ml-7 rounded-xl border border-blue-500/30 bg-[#111226] p-1.5 shadow-xl">
                    <div className="mb-1 flex items-center justify-between px-1.5 text-[10px] font-semibold text-zinc-400">
                      <span>Pick song match</span>
                      <button
                        type="button"
                        onClick={() => setTrackLookupIdx(null)}
                        className="text-zinc-400 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    {searchingTrack ? (
                      <p className="px-2 py-2 text-[11px] text-zinc-400">Searching iTunes...</p>
                    ) : trackResults.length === 0 ? (
                      <p className="px-2 py-2 text-[11px] text-zinc-500">No matches found.</p>
                    ) : (
                      <div className="max-h-36 space-y-1 overflow-y-auto">
                        {trackResults.map((cand, cIdx) => (
                          <button
                            key={`${cand.title}-${cand.artist}-${cIdx}`}
                            type="button"
                            onClick={() => {
                              updateTrack(idx, {
                                title: cand.title,
                                artist: cand.artist,
                                artworkUrl: cand.artworkUrl,
                              });
                              if (idx === 0 && cand.genre && !topGenre.trim()) {
                                onChangeTopGenre(cand.genre);
                              }
                              setTrackLookupIdx(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-white/[0.08]"
                          >
                            {cand.artworkUrl ? (
                              <img
                                src={cand.artworkUrl}
                                alt={cand.title}
                                className="h-7 w-7 rounded object-cover"
                              />
                            ) : (
                              <Music2 className="h-5 w-5 text-zinc-500" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-white">
                                {cand.title}
                              </p>
                              <p className="truncate text-[10px] text-zinc-400">
                                {cand.artist}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
