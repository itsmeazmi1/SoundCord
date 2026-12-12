"use client";

import React, { use } from "react";
import { MemberProfileView } from "@/components/MemberProfileView";

export default function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <MemberProfileView idOrDiscordId={id} />;
}
