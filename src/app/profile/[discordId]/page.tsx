"use client";

import React, { use } from "react";
import { MemberProfileView } from "@/components/MemberProfileView";

export default function PublicDiscordProfilePage({
  params,
}: {
  params: Promise<{ discordId: string }>;
}) {
  const { discordId } = use(params);
  return <MemberProfileView idOrDiscordId={discordId} />;
}
