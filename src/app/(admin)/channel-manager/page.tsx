"use client";

import React, { useState } from "react";
import {
  BentoGrid,
  Tile,
  TileHeader,
  PageHeader,
  ActionChip,
  EmptyState,
  CardList,
  ListCard,
  ListCardHeader,
} from "@/components/ui/bento";
import { PlugInIcon, TimeIcon } from "@/icons";

interface OTAChannel {
  id: string;
  name: string;
  logo: string;
  status: "Connected" | "Disconnected";
  lastSynced: string;
}

interface SyncLog {
  id: string;
  time: string;
  channel: string;
  message: string;
  type: "success" | "warning" | "error" | "info";
}

const initialChannels: OTAChannel[] = [
  {
    id: "traveloka",
    name: "Traveloka",
    logo: "🔵",
    status: "Connected",
    lastSynced: new Date().toLocaleString(),
  },
  { id: "agoda", name: "Agoda", logo: "🔴", status: "Disconnected", lastSynced: "-" },
  {
    id: "booking",
    name: "Booking.com",
    logo: "🟦",
    status: "Connected",
    lastSynced: new Date(Date.now() - 3600000).toLocaleString(),
  },
  { id: "airbnb", name: "Airbnb", logo: "🏩", status: "Disconnected", lastSynced: "-" },
];

const initialLogs: SyncLog[] = [
  {
    id: "1",
    time: new Date().toLocaleTimeString(),
    channel: "Traveloka",
    message: "Successfully synced 12 rooms availability.",
    type: "success",
  },
  {
    id: "2",
    time: new Date(Date.now() - 3600000).toLocaleTimeString(),
    channel: "Booking.com",
    message: "Received new reservation for Double Room AC.",
    type: "info",
  },
];

export default function ChannelManagerPage() {
  const [channels, setChannels] = useState<OTAChannel[]>(initialChannels);
  const [logs, setLogs] = useState<SyncLog[]>(initialLogs);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);

  const handleConnectToggle = (id: string) => {
    setChannels(
      channels.map((ch) => {
        if (ch.id === id) {
          const newStatus = ch.status === "Connected" ? "Disconnected" : "Connected";
          const newLog: SyncLog = {
            id: Date.now().toString(),
            time: new Date().toLocaleTimeString(),
            channel: ch.name,
            message:
              newStatus === "Connected"
                ? `Channel connected successfully.`
                : `Channel disconnected.`,
            type: newStatus === "Connected" ? "success" : "warning",
          };
          setLogs((prev) => [newLog, ...prev].slice(0, 50));

          return {
            ...ch,
            status: newStatus,
            lastSynced: newStatus === "Connected" ? new Date().toLocaleString() : "-",
          };
        }
        return ch;
      })
    );
  };

  const handleManualSync = async (id: string, name: string) => {
    setIsSyncing(id);
    setTimeout(() => {
      setChannels(
        channels.map((ch) =>
          ch.id === id ? { ...ch, lastSynced: new Date().toLocaleString() } : ch
        )
      );

      const newLog: SyncLog = {
        id: Date.now().toString(),
        time: new Date().toLocaleTimeString(),
        channel: name,
        message: "Manual sync triggered. Availability updated.",
        type: "success",
      };
      setLogs((prev) => [newLog, ...prev].slice(0, 50));
      setIsSyncing(null);
    }, 1500);
  };

  const getLogTypeColor = (type: string) => {
    switch (type) {
      case "success":
        return "text-papua-green-dark";
      case "warning":
        return "text-papua-accent-dark";
      case "error":
        return "text-papua-red-dark";
      case "info":
        return "text-blue-700";
      default:
        return "text-papua-primary/70";
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={PlugInIcon}
        title="Channel Manager (OTA Sync)"
        subtitle="Kelola koneksi sinkronisasi kamar dengan berbagai platform OTA."
      />

      <BentoGrid>
        <Tile size="lg">
          <TileHeader
            icon={PlugInIcon}
            title="Integrasi Saluran OTA"
            subtitle="Aktifkan koneksi atau lakukan sinkronisasi manual ketersediaan kamar."
          />

          <CardList columns={1}>
            {channels.map((channel) => (
              <ListCard
                key={channel.id}
                tone={channel.status === "Connected" ? "greenSoft" : "soft"}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <ListCardHeader
                  avatar={<span className="text-xl">{channel.logo}</span>}
                  title={channel.name}
                  subtitle={`Terakhir sinkron: ${channel.lastSynced}`}
                  badge={
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                        channel.status === "Connected"
                          ? "bg-papua-green/10 text-papua-green-dark border-papua-green/25"
                          : "bg-papua-primary/5 text-papua-primary/65 border-papua-primary/15"
                      }`}
                    >
                      {channel.status}
                    </span>
                  }
                />

                <div className="flex items-center gap-2 shrink-0">
                  {channel.status === "Connected" && (
                    <ActionChip
                      variant="primary"
                      onClick={() => handleManualSync(channel.id, channel.name)}
                      disabled={isSyncing === channel.id}
                      className="!py-1.5 !px-3.5 !text-xs"
                    >
                      {isSyncing === channel.id ? "Syncing..." : "Sync Now"}
                    </ActionChip>
                  )}

                  <ActionChip
                    variant={channel.status === "Connected" ? "red" : "ghost"}
                    onClick={() => handleConnectToggle(channel.id)}
                    className="!py-1.5 !px-3.5 !text-xs"
                  >
                    {channel.status === "Connected" ? "Disconnect" : "Connect"}
                  </ActionChip>
                </div>
              </ListCard>
            ))}
          </CardList>
        </Tile>

        <Tile size="side" tone="soft">
          <TileHeader
            icon={TimeIcon}
            title="Sync History"
            subtitle="Catatan aktivitas sinkronisasi terbaru"
          />

          {logs.length === 0 ? (
            <EmptyState icon={TimeIcon} title="Belum ada aktivitas sinkronisasi." />
          ) : (
            <CardList columns={1} className="max-h-[500px] overflow-y-auto scrollbar-hide">
              {logs.map((log) => (
                <ListCard key={log.id} tone="default" as="div">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-xs font-bold text-papua-primary">{log.channel}</span>
                    <span className="text-[10px] text-papua-primary/50">{log.time}</span>
                  </div>
                  <p className={`text-xs font-medium ${getLogTypeColor(log.type)}`}>
                    {log.message}
                  </p>
                </ListCard>
              ))}
            </CardList>
          )}
        </Tile>
      </BentoGrid>
    </div>
  );
}
