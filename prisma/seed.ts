import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { writeAvatarSvg, writeRecapGraphicSvg } from "./assets";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding SoundCord database and generating recap graphics...");

  // Ensure uploads folder exists
  fs.mkdirSync(path.join(process.cwd(), "public", "uploads"), { recursive: true });

  // Clean existing seed data in dependency order
  await prisma.comment.deleteMany();
  await prisma.reaction.deleteMany();
  await prisma.recap.deleteMany();
  await prisma.member.deleteMany();

  const kaiAvatar = writeAvatarSvg("kai.svg", "KV", "#5865F2", "#312e81", "#1DB954");
  const mayaAvatar = writeAvatarSvg("maya.svg", "MY", "#ec4899", "#4c1d95", "#f472b6");
  const devonAvatar = writeAvatarSvg("devon.svg", "DV", "#1DB954", "#064e3b", "#34d399");
  const soraAvatar = writeAvatarSvg("sora.svg", "SR", "#0ea5e9", "#1e1b4b", "#38bdf8");
  const leoAvatar = writeAvatarSvg("leo.svg", "LX", "#f59e0b", "#451a03", "#fbbf24");
  const ninaAvatar = writeAvatarSvg("nina.svg", "NN", "#8b5cf6", "#18181b", "#c084fc");

  const kai = await prisma.member.create({
    data: {
      discordId: "9012837465011",
      username: "kai.wav",
      displayName: "Kai",
      avatarUrl: kaiAvatar,
      bannerColor: "#5865F2",
      roleLabel: "Server DJ",
      favoritePlatform: "stats.fm",
      bio: "Late-night synthwave, indie electronic & way too many Fred again.. loops.",
      joinedAt: new Date("2026-09-14T18:20:00Z"),
    },
  });

  const maya = await prisma.member.create({
    data: {
      discordId: "9012837465022",
      username: "mayapop",
      displayName: "Maya",
      avatarUrl: mayaAvatar,
      bannerColor: "#EC4899",
      roleLabel: "Aux Curator",
      favoritePlatform: "tunesimo",
      bio: "Alt R&B, neo-soul, and hyperpop apologist. Tunesimo card collector.",
      joinedAt: new Date("2026-09-18T11:05:00Z"),
    },
  });

  const devon = await prisma.member.create({
    data: {
      discordId: "9012837465033",
      username: "devon_bass",
      displayName: "Devon",
      avatarUrl: devonAvatar,
      bannerColor: "#1DB954",
      roleLabel: "Crate Digger",
      favoritePlatform: "stats.fm",
      bio: "90s boom bap, UK garage, and melodic hip-hop on repeat 24/7.",
      joinedAt: new Date("2026-10-02T20:40:00Z"),
    },
  });

  const sora = await prisma.member.create({
    data: {
      discordId: "9012837465044",
      username: "sora.fm",
      displayName: "Sora",
      avatarUrl: soraAvatar,
      bannerColor: "#0EA5E9",
      roleLabel: "Night Owl",
      favoritePlatform: "tunesimo",
      bio: "Shoegaze, city pop, and Tokyo midnight drives.",
      joinedAt: new Date("2026-10-19T03:15:00Z"),
    },
  });

  const leo = await prisma.member.create({
    data: {
      discordId: "9012837465055",
      username: "leothekid",
      displayName: "Leo",
      avatarUrl: leoAvatar,
      bannerColor: "#F59E0B",
      roleLabel: "Mod",
      favoritePlatform: "stats.fm",
      bio: "Indie rock, post-punk, and festival headliners.",
      joinedAt: new Date("2026-11-01T16:00:00Z"),
    },
  });

  const nina = await prisma.member.create({
    data: {
      discordId: "9012837465066",
      username: "nina_synth",
      displayName: "Nina",
      avatarUrl: ninaAvatar,
      bannerColor: "#8B5CF6",
      roleLabel: "Member",
      favoritePlatform: "tunesimo",
      bio: "Dream pop, electronic, and ambient study playlists.",
      joinedAt: new Date("2026-11-28T09:30:00Z"),
    },
  });

  const recapDefs = [
    {
      member: kai,
      platform: "stats.fm" as const,
      timeframe: "weekly" as const,
      periodLabel: "Dec 2 – Dec 8, 2026",
      monthYear: "2026-12",
      topArtist: "Fred again..",
      topTrack: "places to be",
      topGenre: "UK Garage",
      totalMinutes: 2480,
      totalStreams: 694,
      topArtists: [
        { name: "Fred again..", minutes: 840 },
        { name: "Disclosure", minutes: 510 },
        { name: "Jamie xx", minutes: 430 },
        { name: "Kaytranada", minutes: 390 },
        { name: "Four Tet", minutes: 310 },
      ],
      topTracks: [
        { title: "places to be", artist: "Fred again.." },
        { title: "Breathe", artist: "Jamie xx" },
        { title: "Latch", artist: "Disclosure" },
      ],
      genres: ["UK Garage", "House", "Electronic", "Indie Dance"],
      caption: "Honestly could not turn off the Fred again.. USB sessions all week.",
      createdAt: new Date("2026-12-09T19:12:00Z"),
      filename: "kai-dec-w1-statsfm.svg",
    },
    {
      member: maya,
      platform: "tunesimo" as const,
      timeframe: "weekly" as const,
      periodLabel: "Dec 2 – Dec 8, 2026",
      monthYear: "2026-12",
      topArtist: "Charli xcx",
      topTrack: "Sympathy is a knife",
      topGenre: "Hyperpop",
      totalMinutes: 2190,
      totalStreams: 618,
      topArtists: [
        { name: "Charli xcx", minutes: 760 },
        { name: "PinkPantheress", minutes: 490 },
        { name: "SZA", minutes: 380 },
        { name: "Fred again..", minutes: 310 },
        { name: "Magdalena Bay", minutes: 250 },
      ],
      topTracks: [
        { title: "Sympathy is a knife", artist: "Charli xcx" },
        { title: "Illegal", artist: "PinkPantheress" },
        { title: "places to be", artist: "Fred again.." },
      ],
      genres: ["Hyperpop", "Alt R&B", "UK Garage", "Synthpop"],
      caption: "Tunesimo called my week 'chaotic cardio energy' and honestly fair.",
      createdAt: new Date("2026-12-09T17:45:00Z"),
      filename: "maya-dec-w1-tunesimo.svg",
    },
    {
      member: devon,
      platform: "stats.fm" as const,
      timeframe: "weekly" as const,
      periodLabel: "Dec 2 – Dec 8, 2026",
      monthYear: "2026-12",
      topArtist: "Kaytranada",
      topTrack: "10%",
      topGenre: "Hip-Hop",
      totalMinutes: 2740,
      totalStreams: 735,
      topArtists: [
        { name: "Kaytranada", minutes: 910 },
        { name: "Kendrick Lamar", minutes: 680 },
        { name: "Sampha", minutes: 440 },
        { name: "Fred again..", minutes: 370 },
        { name: "J Dilla", minutes: 340 },
      ],
      topTracks: [
        { title: "10%", artist: "Kaytranada" },
        { title: "luther", artist: "Kendrick Lamar" },
        { title: "Spirit 2.0", artist: "Sampha" },
      ],
      genres: ["Hip-Hop", "Alt R&B", "UK Garage", "Neo-Soul"],
      caption: "Leading the server minutes chart this week, try and catch up lol",
      createdAt: new Date("2026-12-09T15:10:00Z"),
      filename: "devon-dec-w1-statsfm.svg",
    },
    {
      member: sora,
      platform: "tunesimo" as const,
      timeframe: "weekly" as const,
      periodLabel: "Dec 2 – Dec 8, 2026",
      monthYear: "2026-12",
      topArtist: "Magdalena Bay",
      topTrack: "Image",
      topGenre: "Synthpop",
      totalMinutes: 1840,
      totalStreams: 504,
      topArtists: [
        { name: "Magdalena Bay", minutes: 690 },
        { name: "Men I Trust", minutes: 420 },
        { name: "Charli xcx", minutes: 310 },
        { name: "Beach House", minutes: 240 },
        { name: "Jamie xx", minutes: 180 },
      ],
      topTracks: [
        { title: "Image", artist: "Magdalena Bay" },
        { title: "Show Me How", artist: "Men I Trust" },
        { title: "Breathe", artist: "Jamie xx" },
      ],
      genres: ["Synthpop", "Dream Pop", "Indie Dance", "Shoegaze"],
      caption: "Imaginal Disk still has me in a chokehold in December.",
      createdAt: new Date("2026-12-08T23:20:00Z"),
      filename: "sora-dec-w1-tunesimo.svg",
    },
    {
      member: kai,
      platform: "stats.fm" as const,
      timeframe: "monthly" as const,
      periodLabel: "November 2026",
      monthYear: "2026-11",
      topArtist: "Fred again..",
      topTrack: "Delilah (pull me out of this)",
      topGenre: "Electronic",
      totalMinutes: 9840,
      totalStreams: 2680,
      topArtists: [
        { name: "Fred again..", minutes: 3120 },
        { name: "Jamie xx", minutes: 2150 },
        { name: "Kaytranada", minutes: 1640 },
        { name: "Disclosure", minutes: 1520 },
        { name: "RÜFÜS DU SOL", minutes: 1410 },
      ],
      topTracks: [
        { title: "Delilah (pull me out of this)", artist: "Fred again.." },
        { title: "Breathe", artist: "Jamie xx" },
        { title: "10%", artist: "Kaytranada" },
      ],
      genres: ["Electronic", "UK Garage", "House", "Indie Dance"],
      caption: "November monthly wrap — nearly 10k minutes while coding.",
      createdAt: new Date("2026-12-01T14:00:00Z"),
      filename: "kai-nov-statsfm.svg",
    },
    {
      member: maya,
      platform: "tunesimo" as const,
      timeframe: "monthly" as const,
      periodLabel: "November 2026",
      monthYear: "2026-11",
      topArtist: "SZA",
      topTrack: "Snooze",
      topGenre: "Alt R&B",
      totalMinutes: 8920,
      totalStreams: 2490,
      topArtists: [
        { name: "SZA", minutes: 2840 },
        { name: "Charli xcx", minutes: 2110 },
        { name: "Frank Ocean", minutes: 1580 },
        { name: "PinkPantheress", minutes: 1310 },
        { name: "Kaytranada", minutes: 1080 },
      ],
      topTracks: [
        { title: "Snooze", artist: "SZA" },
        { title: "Sympathy is a knife", artist: "Charli xcx" },
        { title: "Pink + White", artist: "Frank Ocean" },
      ],
      genres: ["Alt R&B", "Hyperpop", "Neo-Soul", "Pop"],
      caption: "November was 60% SZA crying sessions and 40% Charli.",
      createdAt: new Date("2026-12-01T12:10:00Z"),
      filename: "maya-nov-tunesimo.svg",
    },
    {
      member: devon,
      platform: "stats.fm" as const,
      timeframe: "monthly" as const,
      periodLabel: "November 2026",
      monthYear: "2026-11",
      topArtist: "Kendrick Lamar",
      topTrack: "luther",
      topGenre: "Hip-Hop",
      totalMinutes: 11250,
      totalStreams: 3040,
      topArtists: [
        { name: "Kendrick Lamar", minutes: 3980 },
        { name: "Kaytranada", minutes: 2640 },
        { name: "Tyler, The Creator", minutes: 1920 },
        { name: "Sampha", minutes: 1460 },
        { name: "Fred again..", minutes: 1250 },
      ],
      topTracks: [
        { title: "luther", artist: "Kendrick Lamar" },
        { title: "10%", artist: "Kaytranada" },
        { title: "Sticky", artist: "Tyler, The Creator" },
      ],
      genres: ["Hip-Hop", "Alt R&B", "Neo-Soul", "Electronic"],
      caption: "GNX + Kaytranada carried my entire November commute.",
      createdAt: new Date("2026-12-01T10:30:00Z"),
      filename: "devon-nov-statsfm.svg",
    },
    {
      member: leo,
      platform: "stats.fm" as const,
      timeframe: "monthly" as const,
      periodLabel: "November 2026",
      monthYear: "2026-11",
      topArtist: "Fontaines D.C.",
      topTrack: "Starburster",
      topGenre: "Indie Rock",
      totalMinutes: 7430,
      totalStreams: 1890,
      topArtists: [
        { name: "Fontaines D.C.", minutes: 2540 },
        { name: "Tame Impala", minutes: 1620 },
        { name: "Jamie xx", minutes: 1280 },
        { name: "The Strokes", minutes: 1090 },
        { name: "Arctic Monkeys", minutes: 900 },
      ],
      topTracks: [
        { title: "Starburster", artist: "Fontaines D.C." },
        { title: "Let It Happen", artist: "Tame Impala" },
        { title: "Breathe", artist: "Jamie xx" },
      ],
      genres: ["Indie Rock", "Post-Punk", "Psychedelic", "Electronic"],
      caption: "Throwing a guitar curveball into this mostly electronic server.",
      createdAt: new Date("2026-11-30T21:40:00Z"),
      filename: "leo-nov-statsfm.svg",
    },
    {
      member: nina,
      platform: "tunesimo" as const,
      timeframe: "weekly" as const,
      periodLabel: "Nov 25 – Dec 1, 2026",
      monthYear: "2026-11",
      topArtist: "Men I Trust",
      topTrack: "Show Me How",
      topGenre: "Dream Pop",
      totalMinutes: 1620,
      totalStreams: 432,
      topArtists: [
        { name: "Men I Trust", minutes: 580 },
        { name: "Magdalena Bay", minutes: 390 },
        { name: "Beach House", minutes: 280 },
        { name: "Clairo", minutes: 210 },
        { name: "Tame Impala", minutes: 160 },
      ],
      topTracks: [
        { title: "Show Me How", artist: "Men I Trust" },
        { title: "Image", artist: "Magdalena Bay" },
        { title: "Sexy to Someone", artist: "Clairo" },
      ],
      genres: ["Dream Pop", "Synthpop", "Indie Pop", "Shoegaze"],
      caption: "First week uploading here! Cozy winter exam prep rotation.",
      createdAt: new Date("2026-12-01T08:15:00Z"),
      filename: "nina-nov-w4-tunesimo.svg",
    },
    {
      member: kai,
      platform: "tunesimo" as const,
      timeframe: "monthly" as const,
      periodLabel: "October 2026",
      monthYear: "2026-10",
      topArtist: "Jamie xx",
      topTrack: "Breathe",
      topGenre: "Indie Dance",
      totalMinutes: 8650,
      totalStreams: 2310,
      topArtists: [
        { name: "Jamie xx", minutes: 2940 },
        { name: "Fred again..", minutes: 2380 },
        { name: "Four Tet", minutes: 1410 },
        { name: "Magdalena Bay", minutes: 1090 },
        { name: "Disclosure", minutes: 830 },
      ],
      topTracks: [
        { title: "Breathe", artist: "Jamie xx" },
        { title: "places to be", artist: "Fred again.." },
        { title: "Image", artist: "Magdalena Bay" },
      ],
      genres: ["Indie Dance", "UK Garage", "Electronic", "Synthpop"],
      caption: "Tried Tunesimo for October and the dark card layout is so clean.",
      createdAt: new Date("2026-11-01T19:00:00Z"),
      filename: "kai-oct-tunesimo.svg",
    },
  ];

  const createdRecaps = [];

  for (const def of recapDefs) {
    const imageUrl = writeRecapGraphicSvg({
      filename: def.filename,
      platform: def.platform,
      timeframe: def.timeframe,
      periodLabel: def.periodLabel,
      username: def.member.username,
      topArtist: def.topArtist,
      topTrack: def.topTrack,
      topGenre: def.topGenre,
      totalMinutes: def.totalMinutes,
      totalStreams: def.totalStreams,
      topArtists: def.topArtists,
      topTracks: def.topTracks,
    });

    const recap = await prisma.recap.create({
      data: {
        memberId: def.member.id,
        platform: def.platform,
        timeframe: def.timeframe,
        periodLabel: def.periodLabel,
        monthYear: def.monthYear,
        imageUrl,
        topArtist: def.topArtist,
        topTrack: def.topTrack,
        topGenre: def.topGenre,
        totalMinutes: def.totalMinutes,
        totalStreams: def.totalStreams,
        topArtistsJson: JSON.stringify(def.topArtists),
        topTracksJson: JSON.stringify(def.topTracks),
        genresJson: JSON.stringify(def.genres),
        caption: def.caption,
        createdAt: def.createdAt,
      },
    });
    createdRecaps.push(recap);
  }

  // Reactions
  const reactionSeeds = [
    { recapIdx: 0, member: maya, emoji: "🔥" },
    { recapIdx: 0, member: devon, emoji: "🎧" },
    { recapIdx: 0, member: sora, emoji: "💯" },
    { recapIdx: 0, member: leo, emoji: "🔥" },
    { recapIdx: 1, member: kai, emoji: "🔥" },
    { recapIdx: 1, member: sora, emoji: "💯" },
    { recapIdx: 1, member: devon, emoji: "💀" },
    { recapIdx: 2, member: kai, emoji: "💯" },
    { recapIdx: 2, member: maya, emoji: "🎧" },
    { recapIdx: 2, member: leo, emoji: "🔥" },
    { recapIdx: 3, member: nina, emoji: "🎧" },
    { recapIdx: 3, member: kai, emoji: "🔥" },
    { recapIdx: 4, member: devon, emoji: "💯" },
    { recapIdx: 4, member: maya, emoji: "🔥" },
    { recapIdx: 5, member: sora, emoji: "🎧" },
    { recapIdx: 6, member: kai, emoji: "🔥" },
    { recapIdx: 7, member: sora, emoji: "💯" },
    { recapIdx: 8, member: sora, emoji: "🎧" },
  ];

  for (const r of reactionSeeds) {
    await prisma.reaction.create({
      data: {
        recapId: createdRecaps[r.recapIdx].id,
        memberId: r.member.id,
        emoji: r.emoji,
      },
    });
  }

  // Comments
  const commentSeeds = [
    {
      recapIdx: 0,
      member: maya,
      content: "places to be on repeat is objectively valid aux behavior",
      createdAt: new Date("2026-12-09T19:20:00Z"),
    },
    {
      recapIdx: 0,
      member: devon,
      content: "840 mins of just Fred in 7 days is crazy work bro",
      createdAt: new Date("2026-12-09T19:34:00Z"),
    },
    {
      recapIdx: 1,
      member: devon,
      content: "Tunesimo really exposed your cardio playlist 💀",
      createdAt: new Date("2026-12-09T18:02:00Z"),
    },
    {
      recapIdx: 1,
      member: sora,
      content: "PinkPantheress + Mag Bay = elite taste",
      createdAt: new Date("2026-12-09T18:15:00Z"),
    },
    {
      recapIdx: 2,
      member: kai,
      content: "2,740 minutes in a single week?? Do you ever pause Spotify?",
      createdAt: new Date("2026-12-09T15:30:00Z"),
    },
    {
      recapIdx: 3,
      member: nina,
      content: "Our Music Twin score has to be 85%+ with Men I Trust + Mag Bay",
      createdAt: new Date("2026-12-09T09:12:00Z"),
    },
    {
      recapIdx: 7,
      member: kai,
      content: "Starburster is a heater, respect the indie rock agenda",
      createdAt: new Date("2026-12-01T08:40:00Z"),
    },
  ];

  for (const c of commentSeeds) {
    await prisma.comment.create({
      data: {
        recapId: createdRecaps[c.recapIdx].id,
        memberId: c.member.id,
        content: c.content,
        createdAt: c.createdAt,
      },
    });
  }

  console.log(`Seeded ${6} members, ${createdRecaps.length} recaps, ${reactionSeeds.length} reactions, ${commentSeeds.length} comments.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
