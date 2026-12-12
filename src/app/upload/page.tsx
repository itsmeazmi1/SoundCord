"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { UploadRecapForm } from "@/components/UploadModal";

export default function UploadPage() {
  const router = useRouter();

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Server Feed
          </Link>
        </div>

        <section className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="mb-6 flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-spotify/15 text-spotify ring-1 ring-spotify/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-headline text-2xl uppercase text-white">
                Smart Recap Uploader
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Archive your weekly or monthly Tunesimo or stats.fm wrap with screenshot graphics, JSON import, and taste tags.
              </p>
            </div>
          </div>

          <UploadRecapForm
            onSuccess={() => {
              router.push("/");
            }}
          />
        </section>
      </div>
    </AppShell>
  );
}
